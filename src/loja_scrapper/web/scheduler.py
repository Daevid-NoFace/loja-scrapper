"""In-process cron replacement for the nightly scrape.

On macOS the nightly scrape is triggered by launchd (see ``ajustes.py``'s
``put_schedule``, which rewrites the launchd plist). launchd doesn't exist
inside a container, so when running there (``LOJA_SCHEDULER=1``) this module
takes over: an APScheduler background job fires ``launch_scrape`` on the
configured hour/minute instead.
"""

from __future__ import annotations

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from loja_scrapper import config as cfg
from loja_scrapper.scrapers import SCRAPERS

from .scrape_ctl import launch_scrape

_JOB_ID = "nightly-scrape"
_scheduler = BackgroundScheduler(daemon=True)


def _run_scheduled_scrape() -> None:
    launch_scrape(list(SCRAPERS))


def start() -> None:
    if _scheduler.running:
        return
    schedule = cfg.load().get("schedule", {"hour": 4, "minute": 30})
    _scheduler.add_job(
        _run_scheduled_scrape,
        CronTrigger(hour=schedule["hour"], minute=schedule["minute"]),
        id=_JOB_ID,
        replace_existing=True,
    )
    _scheduler.start()


def reschedule(hour: int, minute: int) -> None:
    if not _scheduler.running:
        start()
        return
    _scheduler.reschedule_job(_JOB_ID, trigger=CronTrigger(hour=hour, minute=minute))
