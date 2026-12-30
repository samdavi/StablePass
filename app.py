"""StablePass entrypoint. Flask serves the React app from frontend/dist."""

from __future__ import annotations

import os

from stablepass import create_app

app = create_app()


def listen_port():
    raw = (os.environ.get("PORT") or "5000").strip() or "5000"
    return int(raw)


def production_mode():
    env = os.environ.get("STABLEPASS_ENV", "").strip().lower()
    return bool(os.environ.get("RENDER")) or env == "production"


def serve():
    host = "0.0.0.0"
    port = listen_port()
    if production_mode():
        from waitress import serve as waitress_serve

        waitress_serve(
            app,
            host=host,
            port=port,
            threads=8,
            channel_timeout=300,
            ident="StablePass",
        )
        return
    app.run(host=host, port=port, threaded=True)


if __name__ == "__main__":
    serve()
