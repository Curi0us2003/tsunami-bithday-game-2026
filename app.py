"""Tiny local server for the birthday mission game.

Run:  python app.py   -> opens http://localhost:8000
The game itself is fully static (everything lives in ./static), so you can
also host the static folder on GitHub Pages / Netlify to send her a link.
"""
import functools
import http.server
import os
import threading
import webbrowser

PORT = 8000
HOST = "127.0.0.1"  # change to "0.0.0.0" to open it from your phone on the same Wi-Fi
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=STATIC_DIR)
    with http.server.ThreadingHTTPServer((HOST, PORT), handler) as httpd:
        url = f"http://localhost:{PORT}"
        print(f"Birthday mission running at {url}  (Ctrl+C to stop)")
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nBye!")


if __name__ == "__main__":
    main()
