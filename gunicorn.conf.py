"""Gunicorn settings for Render and other Linux hosts.

One worker keeps the in-memory rate limiter and lookup-cancel registry
consistent. Threads keep live NDJSON lookups from blocking the site.
"""

import os

bind = f"0.0.0.0:{os.environ.get('PORT', '5000')}"
workers = 1
threads = 8
worker_class = "gthread"
timeout = 300
keepalive = 5
graceful_timeout = 30
accesslog = "-"
errorlog = "-"
capture_output = True
