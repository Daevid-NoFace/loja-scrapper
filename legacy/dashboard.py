"""Streamlit dashboard for loja-scrapper — crafted version.

Run:  uv run streamlit run dashboard.py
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

# Design tokens
_SPACING = {"xs": 8, "sm": 12, "md": 16, "lg": 24, "xl": 32}
_COLORS = {
    "brand": "#0f766e",  # teal-700
    "success": "#059669",  # green-600
    "warning": "#d97706",  # amber-600
    "error": "#dc2626",  # red-600
    "muted": "#6b7280",  # gray-500
    "surface": "#f9fafb",  # gray-50
}

st.markdown(
    f"""
<style>
    [data-testid="stMetricValue"] {{ font-size: 28px; font-weight: 700; }}
    div[data-testid="stVerticalBlock"] > div:first-child > div > div {{
        background: {_COLORS['surface']};
    }}
</style>
""",
    unsafe_allow_html=True,
)


# -----------------------------------------------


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
        return "(sem registros ainda)"
    with open(SCRAPE_LOG, errors="replace") as f:
        lines = deque(f, maxlen=n)
    return "".join(lines) or "(log vazio)"


# -----------------------------------------------


def page_procesos() -> None:
    st.markdown("## Processos de Colheita")
    st.markdown("Controle os scrapes em tempo real. Status atualiza a cada 3 segundos enquanto em execução.")
    st.divider()

    running = scrape_pid() is not None

    # Control group: centered, clear hierarchy
    col_control = st.container()
    with col_control:
        c_left, c_center, c_right = st.columns([1, 2, 1])
        with c_center:
            cols = st.columns(len(SCRAPERS) + 2, gap="small")
            for i, store in enumerate(SCRAPERS):
                if cols[i].button(f"▶ {store}", disabled=running, key=f"run_{store}", use_container_width=True):
                    launch_scrape([store])
                    st.rerun()
            if cols[len(SCRAPERS)].button(
                "▶ Todos", disabled=running, type="primary", key="run_all", use_container_width=True
            ):
                launch_scrape(list(SCRAPERS))
                st.rerun()
            if cols[len(SCRAPERS) + 1].button(
                "⏹ Parar", disabled=not running, key="stop", use_container_width=True
            ):
                stop_scrape()
                st.rerun()

    st.write("")  # breathing room

    # Live status: focal point
    @st.fragment(run_every="3s" if running else None)
    def live() -> None:
        if running:
            st.success(f"◉ **Colheita em andamento**")
        else:
            st.info("○ Nenhuma colheita em execução")

        st.write("")
        st.markdown("### Histórico de Execuções")
        runs = q(
            """SELECT store, started_at, finished_at, status, products_seen, detail
               FROM scrape_runs ORDER BY id DESC LIMIT 10"""
        )
        if runs.empty:
            st.caption("Sem execuções registradas ainda")
        else:
            st.dataframe(runs, use_container_width=True, hide_index=True)

        st.write("")
        st.markdown("### Registro em Tempo Real")
        st.code(tail_log(), language="log")

    live()


def page_catalogo() -> None:
    st.markdown("## Catálogo de Produtos")
    st.markdown("Pesquise em português — a busca compreende acentos e variações.")
    st.divider()

    c1, c2, c3 = st.columns([2.5, 1.5, 1], gap="medium")
    with c1:
        query = st.text_input("Pesquisar", placeholder="azeite virgem extra, leite meio gordo...")
    with c2:
        stores = st.multiselect("Lojas", list(SCRAPERS), default=list(SCRAPERS), label_visibility="collapsed")
    with c3:
        promos_only = st.checkbox("Apenas promos")

    if query:
        df = search_df(query, stores, promos_only)
    else:
        sql = f"""SELECT id, store, name, brand, price, promo_price, list_price,
                  unit_price, unit, quantity, category, url FROM products
                  WHERE active=1 {"AND promo_price IS NOT NULL" if promos_only else ""}
                  {"AND store IN (" + ",".join("?" * len(stores)) + ")" if stores else ""}
                  ORDER BY last_seen DESC LIMIT 200"""
        df = q(sql, tuple(stores) if stores else ())

    st.write("")
    st.markdown(f"**{len(df)} resultados** · filtro por lojas: {', '.join(stores) if stores else 'todas'}")
    st.dataframe(
        df,
        use_container_width=True,
        hide_index=True,
        column_config={"url": st.column_config.LinkColumn("url", display_text="link")},
    )


def page_comparador() -> None:
    import re as _re

    st.markdown("## Comparador entre Lojas")
    st.markdown("Compare preços — a melhor opção por €/kg ou €/L aparece em destaque.")
    st.divider()

    raw = st.text_input("Qual produto?", placeholder="leite uht meio gordo 1l")
    if not raw:
        st.info("👈 Digite um produto para comparar")
        return

    # Filter size tokens from query so all stores get fair comparison
    query = " ".join(
        t for t in raw.split()
        if not _re.fullmatch(r"\d+[.,]?\d*\s*(l|lt|ml|cl|kg|g|gr|un)?", t, _re.I)
    ) or raw

    st.write("")
    cols = st.columns(len(SCRAPERS), gap="large")
    for col, store in zip(cols, SCRAPERS):
        with col:
            st.markdown(f"### {store.capitalize()}")
            df = search_df(query, [store], only_promos=False, limit=5)
            if df.empty:
                st.caption("Sem resultados")
                continue
            for _, r in df.iterrows():
                price = f"{r['price']:.2f} €" if pd.notna(r["price"]) else "—"
                promo = " 🏷" if pd.notna(r["promo_price"]) else ""
                ppu = (
                    f"{r['unit_price']:.2f} €/{r['unit']}"
                    if pd.notna(r["unit_price"])
                    else ""
                )
                st.markdown(
                    f"**{price}**{promo}  \n"
                    f"*{r['name'][:40]}...*  \n"
                    f"`{r['brand'] or 'marca desconhecida'} · {ppu}`",
                )
                st.write("")

    st.divider()
    best = search_df(query, list(SCRAPERS), only_promos=False, limit=20)
    best = best.dropna(subset=["unit_price"])
    if not best.empty:
        b = best.loc[best["unit_price"].idxmin()]
        st.markdown(
            f"✓ **Melhor €/{b['unit']}:** {b['name'][:50]} "
            f"({b['store'].capitalize()}) · {b['unit_price']:.2f} €/{b['unit']}"
        )


def page_historico() -> None:
    st.markdown("## Evolução de Preços")
    st.markdown("Acompanhe variações ao longo do tempo — útil com vários dias de dados.")
    st.divider()

    query = st.text_input("Procurar", placeholder="azeite")
    if not query:
        st.info("👈 Digite um produto para ver histórico")
        return

    df = search_df(query, list(SCRAPERS), only_promos=False, limit=30)
    if df.empty:
        st.caption("Sem resultados")
        return

    df["label"] = df["store"] + " · " + df["name"].str[:40] + "..."
    picks = st.multiselect("Produtos a acompanhar", df["label"].tolist(), max_selections=5)
    if not picks:
        st.caption("Selecione até 5 produtos para ver gráfico")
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
        st.caption("Sem histórico ainda — voltará após alguns scrapes")
        return

    hist["recorded_at"] = pd.to_datetime(hist["recorded_at"])
    pivot = hist.pivot_table(
        index="recorded_at", columns="producto", values="precio", aggfunc="last"
    ).ffill()
    st.line_chart(pivot)
    st.caption("📌 Só aparece uma linha quando o preço muda. Poucas linhas = preço estável.")


def page_ajustes() -> None:
    st.markdown("## Ajustes e Manutenção")
    st.markdown("Controle de categorias, horário do scrape e limpeza da base de dados.")
    st.divider()

    config = cfg.load()

    st.markdown("### Categorias por Loja")
    st.caption("Desmarcar = não será incluída no próximo scrape. Lista atualiza a cada colheita.")
    changed = False
    for store in SCRAPERS:
        available = config.get("available_categories", {}).get(store, [])
        if not available:
            st.caption(f"**{store}**: sem categorias registradas (execute um scrape primeiro)")
            continue
        disabled = set(config.get("disabled_categories", {}).get(store, []))
        n_active = len(available) - len(disabled)
        with st.expander(f"{store} — {n_active}/{len(available)} ativas"):
            new_disabled = []
            for cat in available:
                if not st.checkbox(cat, value=cat not in disabled, key=f"{store}_{cat}"):
                    new_disabled.append(cat)
            if set(new_disabled) != disabled:
                config.setdefault("disabled_categories", {})[store] = new_disabled
                changed = True
    if changed:
        cfg.save(config)
        st.toast("Configuração de categorias salva")

    st.write("")
    st.markdown("### Horário do Scrape Diário")
    sched = config.get("schedule", {"hour": 4, "minute": 30})
    c1, c2, c3 = st.columns([1, 1, 1.5], gap="small")
    with c1:
        hour = st.number_input("Hora", 0, 23, sched["hour"])
    with c2:
        minute = st.number_input("Minuto", 0, 59, sched["minute"])
    with c3:
        if st.button("Aplicar horário", use_container_width=True):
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
                st.success(f"Scrape agora às {hour:02d}:{minute:02d}")
            except (OSError, subprocess.CalledProcessError) as e:
                st.error(f"Erro ao atualizar launchd: {e}")

    st.write("")
    st.markdown("### Manutenção da Base de Dados")
    m1, m2, m3, m4 = st.columns(4, gap="small")
    with m1:
        if st.button("Limpar histórico", use_container_width=True):
            execute("DELETE FROM scrape_runs WHERE status IN ('error', 'aborted')")
            st.toast("✓ Limpeza feita")
    with m2:
        days = st.number_input("Dias", 7, 365, 60, label_visibility="collapsed", key="days")
        if st.button("Purgar inativos", use_container_width=True):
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
            st.toast(f"✓ {len(ids)} produtos removidos")
    with m3:
        if st.button("VACUUM", use_container_width=True):
            sqlite3.connect(DB_PATH).execute("VACUUM").close()
            st.toast("✓ DB compactada")
    with m4:
        df_export = q("SELECT * FROM products WHERE active=1")
        csv = df_export.to_csv(index=False)
        st.download_button("CSV", csv, "produtos.csv", "text/csv", use_container_width=True)

    st.write("")
    st.markdown("### Estado Geral")
    stats = q(
        """SELECT store, COUNT(*) AS produtos,
                  SUM(promo_price IS NOT NULL) AS em_promo,
                  MAX(last_seen) AS atualizado
           FROM products WHERE active=1 GROUP BY store"""
    )
    if not stats.empty:
        st.dataframe(stats, use_container_width=True, hide_index=True)
    size = f" · {DB_PATH.stat().st_size / 1e6:.1f} MB" if DB_PATH.exists() else ""
    st.caption(f"📊 DB: {DB_PATH}{size}")


# Main nav
PAGES = {
    "🔄 Processos": page_procesos,
    "🛒 Catálogo": page_catalogo,
    "⚖️ Comparador": page_comparador,
    "📈 Histórico": page_historico,
    "⚙️ Ajustes": page_ajustes,
}

choice = st.sidebar.radio("loja-scrapper", list(PAGES), label_visibility="collapsed")
PAGES[choice]()
