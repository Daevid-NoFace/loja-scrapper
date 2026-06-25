"""Native macOS notifications (best-effort, never raises).

Used by the nightly scrape to flag anomalies and by the watchlist to announce
price hits. No-ops cleanly off macOS or when osascript is unavailable, so callers
can fire-and-forget without guarding.
"""

from __future__ import annotations

import platform
import shutil
import subprocess


def _escape(s: str) -> str:
    # AppleScript string literals: backslash and double-quote must be escaped.
    return s.replace("\\", "\\\\").replace('"', '\\"')


def notify(title: str, message: str) -> bool:
    """Show a desktop notification. Returns True if it was dispatched."""
    if platform.system() != "Darwin":
        return False
    osascript = shutil.which("osascript")
    if not osascript:
        return False
    script = f'display notification "{_escape(message)}" with title "{_escape(title)}"'
    try:
        subprocess.run(
            [osascript, "-e", script],
            check=False,
            timeout=10,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return True
    except Exception:  # noqa: BLE001 — notification failure must never break callers
        return False
