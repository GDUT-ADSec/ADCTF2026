from __future__ import annotations

import logging

import waitress

from .admin import start_admin
from .config import Settings
from .web import create_app


def main() -> None:
    settings = Settings.from_env()
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    log = logging.getLogger("artificial-idiot")
    log.info("data dir: %s", settings.data_dir)
    log.info("model: %s", settings.llm_model)

    app = create_app(settings)
    start_admin(settings, app.config["DB"])

    log.info("user frontend listening on %s:%s", settings.host, settings.port)
    waitress.serve(app, host=settings.host, port=settings.port, threads=8)


if __name__ == "__main__":
    main()
