"""Print one local challenge to the developer running this command."""

import sys
from pathlib import Path

from app.core.config import get_settings
from app.services.access import digest

if __name__ == "__main__":
    cfg = get_settings()
    if (
        cfg.app_env != "development"
        or len(sys.argv) != 3
        or sys.argv[1] not in {"verify", "reset"}
    ):
        raise SystemExit("Usage in development: python -m app.mailbox verify|reset email")
    print((Path(cfg.mail_dir) / (sys.argv[1] + "-" + digest(sys.argv[2].lower()))).read_text())
