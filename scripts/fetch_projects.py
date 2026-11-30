#!/usr/bin/env python3
"""Fetch GitHub repository statistics for Hugo build-time rendering.

Reads the repository manifest from data/projects.yml and writes aggregated
stats to data/projects_stats.json (gitignored, generated ephemerally in CI
or via `make fetch-projects`). Uses only the Python standard library.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import sys
import urllib.error
import urllib.request

GITHUB_API = "https://api.github.com"
LAST_PAGE_RE = re.compile(r'<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"')


def parse_manifest(path: Path) -> tuple[str, list[str]]:
    """Parse data/projects.yml without requiring third-party YAML libraries."""
    owner = "ClubCedille"
    repos: list[str] = []
    seen: set[str] = set()
    section: str | None = None

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.split("#", 1)[0].strip()
        if not line:
            continue

        if line.startswith("owner:"):
            owner = line.split(":", 1)[1].strip().strip("'\"")
            section = None
        elif line.endswith(":") and not line.startswith("-"):
            section = line[:-1].strip()
        elif line.startswith("-") and section in {"current", "archived"}:
            repo = line[1:].strip().strip("'\"")
            if repo and repo not in seen:
                seen.add(repo)
                repos.append(repo)

    if not repos:
        raise ValueError(f"No repositories found in {path}")
    return owner, repos


def github_get(
    url: str, token: str | None
) -> tuple[int, dict[str, str], object | None]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "cedille-etsmtl-ca-builder",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            status = resp.status
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            raw = resp.read()
            body = json.loads(raw.decode("utf-8")) if raw else None
            return status, resp_headers, body
    except urllib.error.HTTPError as err:
        if err.code in (204, 409):
            return err.code, {}, None
        detail = err.read().decode("utf-8", errors="replace").strip()
        raise RuntimeError(
            f"GitHub API request failed ({err.code}) for {url}: {detail}"
        ) from err


def count_paginated(url: str, token: str | None) -> int:
    """Count items on a paginated GitHub REST endpoint in a single request."""
    sep = "&" if "?" in url else "?"
    status, headers, body = github_get(f"{url}{sep}per_page=1", token)
    if status in (204, 409) or body is None:
        return 0

    link = headers.get("link", "")
    match = LAST_PAGE_RE.search(link)
    if match:
        return int(match.group(1))
    return len(body) if isinstance(body, list) else 0


def fetch_repo(owner: str, repo: str, token: str | None) -> tuple[str, dict]:
    base_url = f"{GITHUB_API}/repos/{owner}/{repo}"

    _, _, repo_data = github_get(base_url, token)
    if not isinstance(repo_data, dict):
        raise RuntimeError(f"Unexpected payload for {owner}/{repo}")

    _, _, lang_data = github_get(f"{base_url}/languages", token)
    languages: dict[str, float] = {}
    if isinstance(lang_data, dict) and lang_data:
        total_bytes = sum(lang_data.values())
        if total_bytes > 0:
            languages = {
                lang: round(count / total_bytes, 6)
                for lang, count in sorted(lang_data.items())
            }

    commits = count_paginated(f"{base_url}/commits", token)
    contributors_count = count_paginated(f"{base_url}/contributors", token)

    return repo, {
        "owner": repo_data.get("owner", {}).get("login", owner),
        "name": repo_data.get("name", repo),
        "description": repo_data.get("description") or "",
        "stargazers_count": repo_data.get("stargazers_count", 0),
        "commits": commits,
        "contributors_count": contributors_count,
        "languages": languages,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=Path("data/projects.yml"),
        help="Path to the projects manifest YAML file",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("data/projects_stats.json"),
        help="Path to write the generated stats JSON file",
    )
    parser.add_argument(
        "--token",
        default=os.environ.get("GITHUB_TOKEN") or os.environ.get("PAT_TOKEN"),
        help="GitHub token for higher API rate limits (defaults to GITHUB_TOKEN env var)",
    )
    args = parser.parse_args()

    owner, repos = parse_manifest(args.manifest)

    stats: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [
            pool.submit(fetch_repo, owner, repo, args.token) for repo in repos
        ]
        for future in futures:
            repo_name, repo_stats = future.result()
            stats[repo_name] = repo_stats

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(stats, indent=2, sort_keys=True, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote stats for {len(stats)} repositories to {args.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
