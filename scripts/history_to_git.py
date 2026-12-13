#!/usr/bin/env python3
"""Convert SQLite revision history into a git repository."""

import argparse
import os
import sqlite3
import subprocess
from datetime import datetime


def run_git(*args, cwd: str, env=None):
    merged_env = {**os.environ, **(env or {})}
    result = subprocess.run(
        ["git", *args],
        cwd=cwd,
        env=merged_env,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {result.stderr}")
    return result.stdout.strip()


def build_repo(db_path: str, repo_path: str, filename: str):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    page_title = conn.execute(
        "SELECT value FROM metadata WHERE key = 'page_title'"
    ).fetchone()
    page_title = page_title["value"] if page_title else "Unknown page"

    revisions = conn.execute(
        "SELECT * FROM revisions ORDER BY timestamp ASC, revid ASC"
    ).fetchall()
    conn.close()

    if not revisions:
        print("No revisions in database.")
        return

    os.makedirs(repo_path, exist_ok=True)
    run_git("init", cwd=repo_path)

    print(f"Replaying {len(revisions)} revisions into {repo_path}/")

    for i, rev in enumerate(revisions, 1):
        filepath = os.path.join(repo_path, filename)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(rev["content"] or "")

        run_git("add", filename, cwd=repo_path)

        comment = rev["comment"] or "(no edit summary)"
        user = rev["user"] or "anonymous"
        timestamp = rev["timestamp"]  # ISO 8601: 2005-01-15T12:34:56Z
        revid = rev["revid"]

        commit_msg = f"{comment}\n\nWikipedia revision: {revid}\nhttps://en.wikipedia.org/w/index.php?oldid={revid}"

        dt = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
        git_date = dt.strftime("%Y-%m-%dT%H:%M:%S+00:00")

        env = {
            "GIT_AUTHOR_NAME": user,
            "GIT_AUTHOR_EMAIL": f"{user}@users.noreply.wikipedia.invalid",
            "GIT_AUTHOR_DATE": git_date,
            "GIT_COMMITTER_NAME": user,
            "GIT_COMMITTER_EMAIL": f"{user}@users.noreply.wikipedia.invalid",
            "GIT_COMMITTER_DATE": git_date,
        }

        try:
            run_git("commit", "--allow-empty-message", "-m", commit_msg, cwd=repo_path, env=env)
        except RuntimeError:
            # nothing changed (duplicate content between revisions)
            run_git("commit", "--allow-empty", "--allow-empty-message", "-m", commit_msg, cwd=repo_path, env=env)

        if i % 50 == 0 or i == len(revisions):
            print(f"  {i}/{len(revisions)} commits created")

    print(f"Done. Git repo at: {repo_path}")
    log = run_git("log", "--oneline", "-10", cwd=repo_path)
    print(f"\nLatest 10 commits:\n{log}")


def main():
    parser = argparse.ArgumentParser(description="Convert Wikipedia revision SQLite DB to git repo")
    parser.add_argument("--db", default="revisions.db", help="SQLite database path")
    parser.add_argument("--repo", default="diff-js-repo", help="Output git repository path")
    parser.add_argument("--filename", default="diff.js", help="Filename in the git repo")
    args = parser.parse_args()

    build_repo(args.db, args.repo, args.filename)


if __name__ == "__main__":
    main()
