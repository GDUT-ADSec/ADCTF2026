from hack_in_celestia.app import create_app

app = create_app()

def main() -> None:
    import os

    import uvicorn

    uvicorn.run(
        app,
        host=os.environ.get("HOST", "0.0.0.0"),
        port=int(os.environ.get("PORT", "8000")),
        log_level=os.environ.get("LOG_LEVEL", "info"),
        access_log=False,
    )

if __name__ == "__main__":
    main()
