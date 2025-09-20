import uuid
import os
import requests
import feedparser
from newsplease import NewsPlease
from datetime import datetime
import time

# Embedding service endpoint
EMBEDDING_SERVICE = os.environ.get("EMBEDDING_SERVICE", "http://127.0.0.1:8000/upsert")
MAX_ARTICLES = 50
USER_AGENT = {"User-Agent": "Mozilla/5.0"}

# Preferred feeds
REUTERS_FEEDS = [
    "https://feeds.reuters.com/reuters/worldNews",
    "https://feeds.reuters.com/reuters/technologyNews",
    "https://feeds.reuters.com/reuters/businessNews"
]

# Backup feeds (more reliable globally)
FALLBACK_FEEDS = [
    "http://feeds.bbci.co.uk/news/world/rss.xml",
    "http://feeds.bbci.co.uk/news/technology/rss.xml",
    "http://rss.cnn.com/rss/edition_world.rss",
    "http://rss.cnn.com/rss/edition_technology.rss",
    "https://www.aljazeera.com/xml/rss/all.xml",
    "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en"
]


def log(msg):
    print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {msg}")


def collect_from_feeds(feeds):
    urls = []
    for feed in feeds:
        try:
            resp = requests.get(feed, headers=USER_AGENT, timeout=15)
            resp.raise_for_status()
            parsed = feedparser.parse(resp.text)
            for entry in parsed.entries:
                if entry.link:
                    urls.append({
                        "url": entry.link,
                        "title": entry.title,
                        "summary": entry.get("summary", "")
                    })
                if len(urls) >= MAX_ARTICLES:
                    return urls
            log(f"✅ Collected {len(parsed.entries)} from {feed}")
        except Exception as e:
            log(f"⚠️ Failed to fetch {feed}: {e}")
    return urls


def fetch_articles(urls):
    docs = []
    for item in urls:
        url, title, summary = item["url"], item["title"], item["summary"]
        try:
            article = NewsPlease.from_url(url)
            if article and article.maintext:
                docs.append({
                    "id": str(uuid.uuid4()),
                    "title": article.title or title,
                    "text": article.maintext,
                    "source": url
                })
            else:
                docs.append({
                    "id": str(uuid.uuid4()),
                    "title": title,
                    "text": summary or "No content available",
                    "source": url
                })
        except Exception as e:
            log(f"⚠️ Error scraping {url}: {e}")
            docs.append({
                "id": str(uuid.uuid4()),
                "title": title,
                "text": summary or "No content available",
                "source": url
            })
        if len(docs) >= MAX_ARTICLES:
            break
    return docs


def dummy_articles(n=MAX_ARTICLES):
    log("⚠️ Using dummy articles (no real feeds available).")
    return [
        {
            "id": str(uuid.uuid4()),
            "title": f"Dummy Article {i}",
            "text": "This is placeholder news content for testing FAISS ingestion.",
            "source": "dummy"
        }
        for i in range(n)
    ]


def upsert(docs):
    log(f"📤 Upserting {len(docs)} docs to {EMBEDDING_SERVICE}")
    try:
        r = requests.post(EMBEDDING_SERVICE, json=docs, timeout=60)
        r.raise_for_status()
        log(f"✅ Upsert result: {r.status_code} {r.text}")
    except Exception as e:
        log(f"❌ Failed to upsert: {e}")


if __name__ == "__main__":
    log("🚀 Starting news-please ingestion...")

    # 1. Try Reuters
    urls = collect_from_feeds(REUTERS_FEEDS)
    if not urls:
        log("⚠️ Reuters feeds failed, trying fallback feeds...")
        urls = collect_from_feeds(FALLBACK_FEEDS)

    # 2. If still empty, use dummy
    if not urls:
        log("❌ No RSS feeds available, generating dummy data")
        docs = dummy_articles()
    else:
        docs = fetch_articles(urls)

    # 3. Upsert
    upsert(docs)

    log("✅ Ingestion complete.")
