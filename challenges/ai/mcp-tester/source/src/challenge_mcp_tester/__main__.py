import logging
import os

import uvicorn

from challenge_mcp_tester.context import app
from challenge_mcp_tester.routes.api import api_router
from challenge_mcp_tester.routes.page import page_router
from challenge_mcp_tester.routes.probe import probe_router
from challenge_mcp_tester.utils import trace

app.include_router(api_router, prefix="/api")
app.include_router(probe_router)
app.include_router(page_router)

if __name__ == "__main__":
    # Configure logging ourselves and hand uvicorn `log_config=None`, so the
    # trace logger is in place before the first MCPTRACE line (the boot event).
    # Access-log noise folding belongs to the platform viewer; set
    # MCP_TRACE_QUIET=1 only if the app itself must stay silent.
    logging.config.dictConfig(trace.log_config())

    trace.emit(
        "boot",
        flag_in_env=bool(os.environ.get("FLAG")),
        pid=os.getpid(),
    )

    uvicorn.run(app, host="0.0.0.0", port=8080, log_config=None)
