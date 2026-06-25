"""Scrape entrypoint — run by launchd nightly or manually.

Usage:
    python -m loja_scrapper.run_scrape [--stores continente,auchan,pingo-doce]
                                       [--max-products N] [--db PATH]
"""

from __future__ import annotations

import argparse
import logging
import os
import sys
from pathlib import Path

from . import DB_PATH
from . import watchlist
from .db import connect, deactivate_missing, finish_run, start_run, upsert_product
from .notify import notify
from .scrapers import SCRAPERS

log = logging.getLogger("loja_scrapper")

# Below this, assume the scrape broke mid-way and skip delisting absent products.
MIN_PRODUCTS_FOR_DELIST = 500


def scrape_store(conn, store: str, max_products: int | None) -> dict:
    """Scrape one store. Returns {store, status, products_seen} for anomaly checks."""
    run_id = start_run(conn, store)
    scraper = SCRAPERS[store](max_products=max_products)
    seen: set[str] = set()
    status = "error"
    try:
        for i, product in enumerate(scraper.iter_products(), 1):
            upsert_product(conn, store, product)
            seen.add(product["store_product_id"])
            if i % 100 == 0:
                # Live progress for the dashboard.
                conn.execute(
                    "UPDATE scrape_runs SET products_seen=? WHERE id=?", (i, run_id)
                )
                conn.commit()
                log.info("[%s] %d products...", store, i)
        conn.commit()

        deactivated = 0
        if not max_products and len(seen) >= MIN_PRODUCTS_FOR_DELIST:
            deactivated = deactivate_missing(conn, store, seen)
            conn.commit()
        status = "ok"
        finish_run(conn, run_id, "ok", len(seen), f"deactivated={deactivated}")
        log.info("[%s] done: %d products, %d delisted", store, len(seen), deactivated)
    except Exception as e:
        conn.commit()  # keep whatever we got
        finish_run(conn, run_id, "error", len(seen), repr(e))
        log.exception("[%s] failed after %d products", store, len(seen))
    finally:
        scraper.close()
    return {"store": store, "status": status, "products_seen": len(seen)}


def scrape_anomalies(results: list[dict]) -> list[str]:
    """Flag store outcomes worth a heads-up: a failed run, or a suspiciously
    low full-run count (likely a scraper that broke mid-way)."""
    out: list[str] = []
    for r in results:
        if r["status"] != "ok":
            out.append(f"{r['store']}: falhou")
        elif r["products_seen"] < MIN_PRODUCTS_FOR_DELIST:
            out.append(f"{r['store']}: só {r['products_seen']} produtos")
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stores", default=",".join(SCRAPERS))
    parser.add_argument("--max-products", type=int, default=None,
                        help="cap per store (for testing)")
    parser.add_argument("--db", type=Path, default=DB_PATH)
    args = parser.parse_args()

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        stream=sys.stdout,
    )

    stores = [s.strip() for s in args.stores.split(",") if s.strip()]
    unknown = [s for s in stores if s not in SCRAPERS]
    if unknown:
        parser.error(f"unknown stores: {unknown}; available: {list(SCRAPERS)}")

    pid_file = args.db.parent / "scrape.pid"
    pid_file.parent.mkdir(parents=True, exist_ok=True)
    pid_file.write_text(str(os.getpid()))
    conn = connect(args.db)
    results: list[dict] = []
    alerts: list[dict] = []
    try:
        for store in stores:
            results.append(scrape_store(conn, store, args.max_products))
        # Watchlist hits — only for real (non-capped) runs, so test scrapes are quiet.
        if args.max_products is None:
            alerts = watchlist.evaluate_and_record(conn)
    finally:
        conn.close()
        pid_file.unlink(missing_ok=True)

    if args.max_products is None:
        problems = scrape_anomalies(results)
        if problems:
            notify("Scrape com problemas", "; ".join(problems))
        for a in alerts:
            p = a["product"]
            price = p["promo_price"] if p["promo_price"] is not None else p["price"]
            notify(
                f"Alerta de preço: {a['query']}",
                f"{p['name']} — {price:.2f}€ ({p['store']}). {', '.join(a['reasons'])}",
            )
    return 0


if __name__ == "__main__":
    sys.exit(main())
