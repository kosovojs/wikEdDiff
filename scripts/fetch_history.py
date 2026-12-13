#!/usr/bin/env python3
"""Download full revision history of a Wikipedia page into SQLite."""

import argparse
import os
import sqlite3
import time
import requests

API_URL = "https://en.wikipedia.org/w/api.php"
# Wikimedia UA policy wants contact info: set WIKI_USER_AGENT="Name/1.0 (you@example.com)"
USER_AGENT = os.environ.get("WIKI_USER_AGENT", "WikiHistoryFetcher/1.0")


def init_db(db_path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS revisions (
            revid INTEGER PRIMARY KEY,
            parentid INTEGER,
            user TEXT,
            timestamp TEXT,
            comment TEXT,
            content TEXT,
            size INTEGER
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS metadata (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    """)
    conn.commit()
    return conn


def fetch_revisions(page_title: str, conn: sqlite3.Connection):
    session = requests.Session()
    session.headers["User-Agent"] = USER_AGENT

    params = {
        "action": "query",
        "titles": page_title,
        "prop": "revisions",
        "rvprop": "ids|timestamp|user|comment|content|size",
        "rvslots": "main",
        "rvlimit": "50",
        "rvdir": "newer",
        "format": "json",
        "formatversion": "2",
    }

    total = 0
    while True:
        resp = session.get(API_URL, params=params)
        resp.raise_for_status()
        data = resp.json()

        pages = data["query"]["pages"]
        if not pages or "revisions" not in pages[0]:
            print("No revisions found. Check the page title.")
            break

        revisions = pages[0]["revisions"]
        for rev in revisions:
            content = rev.get("slots", {}).get("main", {}).get("content", "")
            conn.execute(
                "INSERT OR IGNORE INTO revisions (revid, parentid, user, timestamp, comment, content, size) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    rev["revid"],
                    rev.get("parentid", 0),
                    rev.get("user", ""),
                    rev["timestamp"],
                    rev.get("comment", ""),
                    content,
                    rev.get("size", 0),
                ),
            )
        conn.commit()
        total += len(revisions)
        last_ts = revisions[-1]["timestamp"]
        print(f"  fetched {total} revisions so far (latest: {last_ts})")

        if "continue" in data:
            params["rvcontinue"] = data["continue"]["rvcontinue"]
            time.sleep(0.5)
        else:
            break

    conn.execute(
        "INSERT OR REPLACE INTO metadata (key, value) VALUES (?, ?)",
        ("page_title", page_title),
    )
    conn.commit()
    print(f"Done. {total} revisions stored.")


def main():
    parser = argparse.ArgumentParser(description="Fetch Wikipedia page revision history into SQLite")
    parser.add_argument("--page", default="User:Cacycle/diff.js", help="Wikipedia page title")
    parser.add_argument("--db", default="revisions.db", help="SQLite database path")
    args = parser.parse_args()

    print(f"Fetching history for: {args.page}")
    conn = init_db(args.db)
    fetch_revisions(args.page, conn)
    conn.close()


if __name__ == "__main__":
    main()
