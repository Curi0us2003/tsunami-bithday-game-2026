"""Play ECHOES OF US locally.

    python app.py            -> serves the production build in ./dist at http://localhost:8000

The game is a static website. Build it once with `npm install` + `npm run build`
(see README.md). For development with live reload use `npm run dev` instead.
"""
import functools
import http.server
import os
import sys
import threading
import webbrowser

PORT = 8000
HOST = "127.0.0.1"  # use "0.0.0.0" to open it from a phone on the same Wi-Fi
ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "dist")


def main():
    if not os.path.exists(os.path.join(DIST, "index.html")):
        print("No build found. Run these once in this folder:\n\n    npm install\n    npm run build\n\nthen run python app.py again.")
        sys.exit(1)
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST)
    with http.server.ThreadingHTTPServer((HOST, PORT), handler) as httpd:
        url = f"http://localhost:{PORT}"
        print(f"ECHOES OF US is running at {url}  (Ctrl+C to stop)")
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nBye!")


if __name__ == "__main__":
    main()
