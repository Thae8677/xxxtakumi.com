"""Refresh stars.json from the public GitHub starred API.

Keeps the existing Chinese summary and category for repos already known.
New repos are classified by topic/description keywords; an unmatched
repo goes to a new category named after its first topic, or "其他".
Unstarred repos are removed. No login to the user's account is needed:
the endpoint is public; a token only raises the rate limit.
"""
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

USER = "Thae8677"
PATH = os.path.join(os.path.dirname(__file__), "..", "public", "stars.json")

KEYWORDS = [
    ("AI Agent 技能", ["skill", "skills", "agent skill"]),
    ("AI Agent 平台与应用", ["agent", "llm", "deepseek", "grok", "claude", "chatgpt", "mika", "operit"]),
    ("图像与视频处理", ["video", "image", "face", "deepfake", "drama", "pose"]),
    ("金融数据服务", ["stock", "a股", "financial", "quant", "trading"]),
    ("信息聚合与推送", ["news", "telegram", "search", "radar", "aggregator"]),
    ("账号搜索工具", ["sherlock", "username", "osint"]),
    ("应用与网络工具", ["android", "proxy", "v2ray", "vpn", "desktop", "app", "tool"]),
]


def classify(repo):
    text = " ".join(
        [repo.get("description") or "", repo.get("language") or ""]
        + list(repo.get("topics") or [])
    ).lower()
    for category, words in KEYWORDS:
        if any(w in text for w in words):
            return category
    topics = repo.get("topics") or []
    return topics[0] if topics else "其他"


def fetch_starred(token):
    repos, page = [], 1
    while True:
        req = urllib.request.Request(
            f"https://api.github.com/users/{USER}/starred?per_page=100&page={page}",
            headers={"Accept": "application/vnd.github+json",
                     "User-Agent": "xxxtakumi-site-refresh",
                     **({"Authorization": f"Bearer {token}"} if token else {})},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            batch = json.load(resp)
        if not batch:
            break
        repos.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    return repos


def main():
    with open(PATH, encoding="utf-8") as f:
        seed = json.load(f)
    known = {r["full_name"]: r for r in seed.get("repos", [])}
    starred = fetch_starred(os.environ.get("GITHUB_TOKEN"))
    out = []
    for repo in starred:
        name = repo["full_name"]
        if name in known:
            old = known[name]
            out.append({**old, "stars": repo.get("stargazers_count", old["stars"]),
                        "language": repo.get("language"), "description": repo.get("description")})
        else:
            out.append({
                "category": classify(repo),
                "description": repo.get("description"),
                "full_name": name,
                "html_url": repo["html_url"],
                "language": repo.get("language"),
                "stars": repo.get("stargazers_count", 0),
                "zh_summary": repo.get("description") or "（暂无中文介绍，新星标待人工确认分类）",
            })
    data = {"last_synced_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "repos": out, "total_count": len(out)}
    with open(PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"stars: {len(out)}")


if __name__ == "__main__":
    main()
