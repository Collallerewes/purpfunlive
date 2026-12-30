#!/usr/bin/env python3
"""Local preview (phase 1): bots 302 → pump.fun; humans get index.html on mint URLs."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8790"))
HOST = os.environ.get("HOST", "127.0.0.1")
PUMP_FUN = os.environ.get("PUMP_FUN_ORIGIN", "https://pump.fun").rstrip("/")
CA_PATH = re.compile(r"^/(?:coin/)?([1-9A-HJ-NP-Za-km-z]{32,44})/?$")
BOT_UA_RE = re.compile(
    r"Twitterbot|facebookexternalhit|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|Googlebot|bingbot|Applebot",
    re.I,
)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _mint_path(self):
        return self.path.split("?", 1)[0]

    def _is_bot(self):
        ua = self.headers.get("User-Agent", "")
        return bool(BOT_UA_RE.search(ua))

    def _bot_redirect(self):
        path = self._mint_path()
        m = CA_PATH.match(path)
        if not m or not self._is_bot():
            return False
        mint = m.group(1)
        target = "%s/coin/%s" % (PUMP_FUN, mint)
        self.send_response(302)
        self.send_header("Location", target)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Vary", "User-Agent")
        self.end_headers()
        return True

    def _human_rewrite(self):
        path = self._mint_path()
        if CA_PATH.match(path):
            qs = self.path.split("?", 1)[1] if "?" in self.path else ""
            self.path = "/index.html" + (("?" + qs) if qs else "")
            return True
        return False

    def do_GET(self):
        if self._bot_redirect():
            return
        self._human_rewrite()
        return SimpleHTTPRequestHandler.do_GET(self)

    def do_HEAD(self):
        if self._bot_redirect():
            return
        self._human_rewrite()
        return SimpleHTTPRequestHandler.do_HEAD(self)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.command, self.path.split("?", 1)[0]))


if __name__ == "__main__":
    os.chdir(ROOT)
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(
        "Phase 1  http://%s:%s/coin/<mint>  bots -> %s  humans -> site" % (HOST, PORT, PUMP_FUN),
        flush=True,
    )
    httpd.serve_forever()