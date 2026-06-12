"""Streamlit dashboard for loja-scrapper.

Run:  uv run streamlit run dashboard.py
Pages: Procesos (live scrape control), Catálogo, Comparador, Histórico, Ajustes.
"""

from __future__ import annotations

import os
import plistlib
import signal
import sqlite3
import subprocess
import sys
from collections import deque
from pathlib import Path

import pandas as pd
import streamlit as st

from loja_scrapper import DB_PATH, PROJECT_ROOT
from loja_scrapper import config as cfg
from loja_scrapper.db import connect, fts_query, now_iso
from loja_scrapper.scrapers import SCRAPERS

PID_FILE = DB_PATH.parent / "scrape.pid"
SCRAPE_LOG = DB_PATH.parent / "scrape.log"
PLIST_PATH = Path.home() / "Library/LaunchAgents/com.david.loja-scrapper.plist"

st.set_page_config(page_title="loja-scrapper", page_icon="🛒", layout="wide")


# --------------------------------------------------------------------- data


def q(sql: str, params: tuple = ()) -> pd.DataFrame:
    conn = sqlite3.connect(DB_PATH)
    try:
        return pd.read_sql_query(sql, conn, params=params)
    finally:
        conn.close()


def execute(sql: str, params: tuple = ()) -> None:
    conn = connect(DB_PATH)
    try:
        conn.execute(sql, params)
        conn.commit()
    finally:
        conn.close()


def search_df(
    query: str, stores: list[str], only_promos: bool, limit: int = 100
) -> pd.DataFrame:
    sql = """
        SELECT p.id, p.store, p.name, p.brand, p.price, p.promo_price,
               p.list_price, p.unit_price, p.unit, p.quantity, p.category, p.url
        FROM products_fts f JOIN products p ON p.id = f.rowid
        WHERE products_fts MATCH ? AND p.active = 1
    """
    params: list = [fts_query(query)]
    if stores:
        sql += f" AND p.store IN ({','.join('?' * len(stores))})"
        params += stores
    if only_promos:
        sql += " AND p.promo_price IS NOT NULL"
    sql += " ORDER BY rank LIMIT ?"
    params.append(limit)
    return q(sql, tuple(params))


# ----------------------------------------------------------- scrape control


def scrape_pid() -> int | None:
    if not PID_FILE.exists():
        return None
    try:
        pid = int(PID_FILE.read_text().strip())
        os.kill(pid, 0)
        return pid
    except (ValueError, ProcessLookupError, PermissionError):
        return None


def launch_scrape(stores: list[str]) -> None:
    log_handle = open(SCRAPE_LOG, "a")
    subprocess.Popen(
        [sys.executable, "-m", "loja_scrapper.run_scrape", "--stores", ",".join(stores)],
        cwd=PROJECT_ROOT,
        stdout=log_handle,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )


def stop_scrape() -> None:
    pid = scrape_pid()
    if pid:
        os.kill(pid, signal.SIGTERM)
    PID_FILE.unlink(missing_ok=True)
    execute("UPDATE scrape_runs SET status='aborted', finished_at=? WHERE status='running'", (now_iso(),))


def tail_log(n: int = 25) -> str:
    if not SCRAPE_LOG.exists():
        return "(sin log todavía)"
    with open(SCRAPE_LOG, errors="replace") as f:
        return "".join(deque(f, maxlen=n))


# ------------------------------------------------------------------- pages


def page_procesos() -> None:
    st.header("Procesos de scraping")

    cols = st.columns(len(SCRAPERS) + 2)
    running = scrape_pid() is not None
    for i, store in enumerate(SCRAPERS):
        if cols[i].button(f"▶ {store}", disabled=running, key=f"run_{store}"):
            launch_scrape([store])
            st.rerun()
    if cols[len(SCRAPERS)].button("▶ todas", disabled=running, type="primary"):
        launch_scrape(list(SCRAPERS))
        st.rerun()
    if cols[len(SCRAPERS) + 1].button("⏹ parar", disabled=not running):
        stop_scrape()
        st.rerun()

    @st.fragment(run_every="3s" if running else None)
    def live() -> None:
        pid = scrape_pid()
        if pid:
            st.success(f"Scrape en curso (pid {pid})")
        else:
            st.info("Ningún scrape en ejecución")

        runs = q(
            """SELECT store, started_at, finished_at, status, products_seen, detail
               FROM scrape_runs ORDER BY id DESC LIMIT 12"""
        )
        st.subheader("Últimos runs")
        st.dataframe(runs, width="stretch", hide_index=True)

        st.subheader("Log en vivo")
        st.code(tail_log(), language="log")

    live()


def page_catalogo() -> None:
    st.header("Catálogo")
    c1, c2, c3 = st.columns([3, 2, 1])
    query = c1.text_input("Buscar (en portugués)", placeholder="azeite virgem extra")
    stores = c2.multiselect("Tiendas", list(SCRAPERS), default=list(SCRAPERS))
    promos = c3.checkbox("Solo promos")

    if query:
        df = search_df(query, stores, promos)
    else:
        sql = f"""SELECT id, store, name, brand, price, promo_price, list_price,
                  unit_price, unit, quantity, category, url FROM products
                  WHERE active=1 {"AND promo_price IS NOT NULL" if promos else ""}
                  {"AND store IN (" + ",".join("?" * len(stores)) + ")" if stores else ""}
                  ORDER BY last_seen DESC LIMIT 200"""
        df = q(sql, tuple(stores))
    st.caption(f"{len(df)} resultados")
    st.dataframe(
        df,
        width="stretch",
        hide_index=True,
        column_config={"url": st.column_config.LinkColumn("url", display_text="ver")},
    )


def page_comparador() -> None:
    import re as _re

    st.header("Comparador entre tiendas")
    raw = st.text_input("Producto (en portugués)", placeholder="leite uht meio gordo")
    if not raw:
        return
    # Sizes live in the quantity column, not in every store's product name —
    # keep them out of the text match so stores aren't unfairly filtered.
    query = " ".join(
        t for t in raw.split()
        if not _re.fullmatch(r"\d+[.,]?\d*\s*(l|lt|ml|cl|kg|g|gr|un)?", t, _re.I)
    ) or raw
    cols = st.columns(len(SCRAPERS))
    for col, store in zip(cols, SCRAPERS):
        with col:
            st.subheader(store)
            df = search_df(query, [store], only_promos=False, limit=5)
            if df.empty:
                st.caption("sin resultados")
                continue
            for _, r in df.iterrows():
                price = f"{r['price']:.2f} €" if pd.notna(r["price"]) else "—"
                promo = " 🏷️" if pd.notna(r["promo_price"]) else ""
                ppu = (
                    f"{r['unit_price']:.2f} €/{r['unit']}"
                    if pd.notna(r["unit_price"])
                    else ""
                )
                st.markdown(
                    f"**{price}**{promo} — {r['name']}  \n"
                    f"<small>{r['brand'] or ''} · {ppu}</small>",
                    unsafe_allow_html=True,
                )
    best = search_df(query, list(SCRAPERS), only_promos=False, limit=15)
    best = best.dropna(subset=["unit_price"])
    if not best.empty:
        b = best.loc[best["unit_price"].idxmin()]
        st.success(
            f"Mejor €/{b['unit']}: **{b['name']}** ({b['store']}) — "
            f"{b['unit_price']:.2f} €/{b['unit']}"
        )


def page_historico() -> None:
    st.header("Evolución de precios")
    query = st.text_input("Buscar producto", placeholder="azeite")
    if not query:
        return
    df = search_df(query, list(SCRAPERS), only_promos=False, limit=30)
    if df.empty:
        st.caption("sin resultados")
        return
    df["label"] = df["store"] + " · " + df["name"] + " (" + df["id"].astype(str) + ")"
    picks = st.multiselect("Productos", df["label"].tolist(), max_selections=5)
    if not picks:
        return
    ids = [int(p.rsplit("(", 1)[1].rstrip(")")) for p in picks]
    hist = q(
        f"""SELECT h.product_id, h.recorded_at, COALESCE(h.promo_price, h.price) AS precio,
                   p.store || ' · ' || p.name AS producto
            FROM price_history h JOIN products p ON p.id = h.product_id
            WHERE h.product_id IN ({','.join('?' * len(ids))})
            ORDER BY h.recorded_at""",
        tuple(ids),
    )
    if hist.empty:
        st.caption("sin histórico todavía")
        return
    hist["recorded_at"] = pd.to_datetime(hist["recorded_at"])
    pivot = hist.pivot_table(
        index="recorded_at", columns="producto", values="precio", aggfunc="last"
    ).ffill()
    st.line_chart(pivot)
    st.caption("Solo se registra una fila cuando el precio cambia — pocas líneas = precios estables.")


def page_ajustes() -> None:
    st.header("Ajustes")
    config = cfg.load()

    st.subheader("Categorías por tienda")
    st.caption("Desmarcar = no se scrapea en el próximo run. La lista se refresca con cada scrape.")
    changed = False
    for store in SCRAPERS:
        available = config.get("available_categories", {}).get(store, [])
        if not available:
            st.caption(f"**{store}**: sin categorías registradas aún (lanza un scrape)")
            continue
        disabled = set(config.get("disabled_categories", {}).get(store, []))
        with st.expander(f"{store} ({len(available) - len(disabled)}/{len(available)} activas)"):
            new_disabled = []
            for cat in available:
                if not st.checkbox(cat, value=cat not in disabled, key=f"{store}_{cat}"):
                    new_disabled.append(cat)
            if set(new_disabled) != disabled:
                config.setdefault("disabled_categories", {})[store] = new_disabled
                changed = True
    if changed:
        cfg.save(config)
        st.toast("Configuración de categorías guardada")

    st.subheader("Horario del scrape diario")
    sched = config.get("schedule", {"hour": 4, "minute": 30})
    c1, c2, c3 = st.columns([1, 1, 2])
    hour = c1.number_input("Hora", 0, 23, sched["hour"])
    minute = c2.number_input("Minuto", 0, 59, sched["minute"])
    if c3.button("Aplicar horario"):
        config["schedule"] = {"hour": int(hour), "minute": int(minute)}
        cfg.save(config)
        try:
            with open(PLIST_PATH, "rb") as f:
                plist = plistlib.load(f)
            plist["StartCalendarInterval"] = {"Hour": int(hour), "Minute": int(minute)}
            with open(PLIST_PATH, "wb") as f:
                plistlib.dump(plist, f)
            subprocess.run(["launchctl", "unload", str(PLIST_PATH)], check=False)
            subprocess.run(["launchctl", "load", str(PLIST_PATH)], check=True)
            st.success(f"Scrape diario reprogramado a las {hour:02d}:{minute:02d}")
        except (OSError, subprocess.CalledProcessError) as e:
            st.error(f"No se pudo actualizar launchd: {e}")

    st.subheader("Mantenimiento de la base de datos")
    m1, m2, m3, m4 = st.columns(4)
    if m1.button("Borrar runs fallidos/abortados"):
        execute("DELETE FROM scrape_runs WHERE status IN ('error', 'aborted')")
        st.toast("Runs limpiados")
    days = m2.number_input("Inactivos > días", 7, 365, 60)
    if m2.button("Purgar productos inactivos"):
        conn = connect(DB_PATH)
        try:
            old = conn.execute(
                "SELECT id FROM products WHERE active=0 AND last_seen < datetime('now', ?)",
                (f"-{int(days)} days",),
            ).fetchall()
            ids = [(r["id"],) for r in old]
            conn.executemany("DELETE FROM price_history WHERE product_id=?", ids)
            conn.executemany("DELETE FROM products WHERE id=?", ids)
            conn.commit()
        finally:
            conn.close()
        st.toast(f"{len(ids)} productos purgados")
    if m3.button("VACUUM"):
        sqlite3.connect(DB_PATH).execute("VACUUM").close()
        st.toast("DB compactada")
    csv = q("SELECT * FROM products WHERE active=1").to_csv(index=False)
    m4.download_button("Exportar CSV", csv, "productos.csv", "text/csv")

    st.subheader("Estado general")
    st.dataframe(
        q(
            """SELECT store, COUNT(*) AS productos,
                      SUM(promo_price IS NOT NULL) AS en_promo,
                      MAX(last_seen) AS actualizado
               FROM products WHERE active=1 GROUP BY store"""
        ),
        width="stretch",
        hide_index=True,
    )
    st.caption(f"DB: {DB_PATH} · {DB_PATH.stat().st_size / 1e6:.1f} MB"
               if DB_PATH.exists() else "DB aún no creada")


PAGES = {
    "🔄 Procesos": page_procesos,
    "🛒 Catálogo": page_catalogo,
    "⚖️ Comparador": page_comparador,
    "📈 Histórico": page_historico,
    "⚙️ Ajustes": page_ajustes,
}

choice = st.sidebar.radio("loja-scrapper", list(PAGES))
PAGES[choice]()
