"""Serve the shared restaurant ranking with Python's standard library."""

import argparse
import hmac
import json
import os
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TIERS = {"divin", "tres-bon", "bien", "moyen", "bof"}
ASSETS = {
    "/": ("index.html", "text/html"),
    "/style.css": ("style.css", "text/css"),
    "/app.js": ("app.js", "text/javascript"),
}


class RankingHandler(BaseHTTPRequestHandler):
    def send_content(self, status, content_type, body):
        self.send_response(status)
        self.send_header("Content-Type", f"{content_type}; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, payload):
        self.send_content(status, "application/json", json.dumps(payload).encode())

    def do_GET(self):
        if self.path == "/api/restaurants":
            with closing(sqlite3.connect(self.server.database)) as db:
                rows = db.execute("SELECT name, tier FROM restaurants ORDER BY id").fetchall()
            self.send_json(200, [{"name": name, "tier": tier} for name, tier in rows])
            return
        asset = ASSETS.get(self.path)
        if asset is None:
            self.send_error(404)
            return
        filename, content_type = asset
        self.send_content(200, content_type, (ROOT / filename).read_bytes())

    def do_POST(self):
        if self.path != "/api/restaurants":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if not 0 < length <= 4096:
            self.send_json(400, {"error": "La taille de la requête est invalide."})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "Le format de la requête est invalide."})
            return
        try:
            data = json.loads(self.rfile.read(length))
        except (ValueError, UnicodeError):
            data = None
        if not isinstance(data, dict):
            self.send_json(400, {"error": "Le format de la requête est invalide."})
            return
        password = data.get("password")
        if not isinstance(password, str) or not hmac.compare_digest(
            password.encode("utf-8", errors="surrogatepass"), self.server.add_password
        ):
            self.send_json(403, {"error": "Le mot de passe est incorrect."})
            return
        name = data.get("name")
        if not isinstance(name, str):
            self.send_json(400, {"error": "Saisis un nom de 1 à 100 caractères."})
            return
        name = name.strip()
        if name.startswith("/supprimer"):
            command, separator, target = name.partition(" ")
            target = target.strip()
            if command != "/supprimer" or not separator or not 1 <= len(target) <= 100:
                self.send_json(400, {"error": "Utilise la commande /supprimer suivie du nom exact."})
                return
            try:
                target.encode("utf-8")
            except UnicodeError:
                self.send_json(400, {"error": "Le nom contient des caractères invalides."})
                return
            with closing(sqlite3.connect(self.server.database)) as db, db:
                db.execute("BEGIN IMMEDIATE")
                matches = db.execute(
                    "SELECT id FROM restaurants WHERE name = ?", (target,)
                ).fetchall()
                if not matches:
                    self.send_json(404, {"error": "Aucun restaurant ne porte exactement ce nom."})
                    return
                if len(matches) > 1:
                    self.send_json(409, {"error": "Plusieurs restaurants portent ce nom. Renomme les doublons avant de supprimer."})
                    return
                db.execute("DELETE FROM restaurants WHERE id = ?", (matches[0][0],))
            self.send_json(200, {"deleted": target})
            return
        if not 1 <= len(name) <= 100:
            self.send_json(400, {"error": "Saisis un nom de 1 à 100 caractères."})
            return
        tier = data.get("tier")
        if not isinstance(tier, str) or tier not in TIERS:
            self.send_json(400, {"error": "Choisis une catégorie du classement."})
            return
        try:
            name.encode("utf-8")
        except UnicodeError:
            self.send_json(400, {"error": "Le nom contient des caractères invalides."})
            return
        with closing(sqlite3.connect(self.server.database)) as db, db:
            db.execute("INSERT INTO restaurants (name, tier) VALUES (?, ?)", (name, tier))
        self.send_json(201, {"name": name, "tier": tier})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--database", type=Path, default=ROOT / "restaurants.sqlite3")
    args = parser.parse_args()
    with closing(sqlite3.connect(args.database)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS restaurants (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            tier TEXT NOT NULL
        )""")
    with ThreadingHTTPServer((args.host, args.port), RankingHandler) as server:
        server.database = args.database
        server.add_password = (os.environ.get("HOMERE_ADD_PASSWORD") or "HOMR").encode()
        print(f"Le Festin d’Homère · http://{args.host}:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
