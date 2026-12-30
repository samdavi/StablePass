"""Fetch and cache public RSS headlines about breaches and password leaks.

Failed feeds are skipped. Headlines are never invented: only titles and
links that appear in a feed are returned. Fetched items are also kept in
a local history so larger stories from the current year can be ranked
from real titles. Publicly available leaks come from the Have I Been
Pwned breach catalogue. Biggest news leak headlines come from the other
saved news sources.
"""

from __future__ import annotations

import html
import json
import os
import re
import threading
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

from .breach_stats import get_breach_catalogue
from .config import PROJECT_ROOT

USER_AGENT = "StablePass/2.0 (password education; +https://github.com/samdavi/StablePass)"
REQUEST_TIMEOUT = 10
CACHE_SECONDS = 10 * 60
MAX_HEADLINES = 48
HISTORY_DAYS = 365
MAX_HISTORY = 800
MAX_BIGGEST = 8
HISTORY_NAME = "news_history.json"
HIBP_BREACH_PAGE = "https://haveibeenpwned.com/Breach/{name}"
HIBP_SOURCE = "Have I Been Pwned"

FEEDS = (
    {
        "id": "hibp",
        "name": "Have I Been Pwned",
        "url": "https://feeds.feedburner.com/HaveIBeenPwnedLatestBreaches",
        "filter": False,
    },
    {
        "id": "databreaches",
        "name": "DataBreaches.net",
        "url": "https://databreaches.net/feed/",
        "filter": False,
    },
    {
        "id": "krebs",
        "name": "Krebs on Security",
        "url": "https://krebsonsecurity.com/category/data-breaches/feed/",
        "filter": False,
    },
    {
        "id": "pwnwatch",
        "name": "pwn.watch",
        "url": "https://pwn.watch/c/breach/feed.xml",
        "filter": False,
    },
    {
        "id": "troyhunt",
        "name": "Troy Hunt",
        "url": "https://www.troyhunt.com/rss/",
        "filter": True,
    },
    {
        "id": "bleepingcomputer",
        "name": "BleepingComputer",
        "url": "https://www.bleepingcomputer.com/feed/",
        "filter": True,
    },
)

TOPIC_WORDS = re.compile(
    r"\b(breach|breaches|breached|leak|leaks|leaked|password|passwords|"
    r"credential|credentials|stolen|pwned|dump|dumped|crack|cracking|"
    r"ransomware|exfiltrat)",
    re.IGNORECASE,
)
MAJOR_WORDS = re.compile(
    r"\b(breach|breaches|breached|leak|leaks|leaked|stolen|dump|dumped|"
    r"exposed|compromised|ransomware|exfiltrat)",
    re.IGNORECASE,
)
MONEY_WORDS = re.compile(
    r"\$\s*\d+(?:\.\d+)?\s*(?:billion|million|bn|m|k)?",
    re.IGNORECASE,
)
SCALE_WORDS = re.compile(
    r"(~?\d{1,3}(?:,\d{3})+|~?\d+(?:\.\d+)?)\s*(billion|million|thousand|bn)?",
    re.IGNORECASE,
)

_lock = threading.Lock()
_cache = {"expires": 0.0, "payload": None}


def _local_name(tag):
    if tag and "}" in tag:
        return tag.rsplit("}", 1)[-1]
    return tag or ""


def _child_text(element, names):
    wanted = {name.lower() for name in names}
    for child in list(element):
        if _local_name(child.tag).lower() in wanted:
            text = "".join(child.itertext()).strip()
            if text:
                return html.unescape(text)
            href = child.attrib.get("href")
            if href:
                return href.strip()
    return ""


def _item_link(element):
    link = _child_text(element, ("link", "guid", "id"))
    if link.startswith("http://") or link.startswith("https://"):
        return link
    for child in list(element):
        if _local_name(child.tag).lower() == "link":
            href = (child.attrib.get("href") or "").strip()
            if href.startswith("http://") or href.startswith("https://"):
                return href
    return ""


def _parse_date(value):
    if not value:
        return None
    try:
        parsed = parsedate_to_datetime(value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        pass
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    except ValueError:
        return None


def _matches_topic(title):
    return bool(TOPIC_WORDS.search(title or ""))


def _history_path():
    instance = os.path.join(PROJECT_ROOT, "instance")
    try:
        os.makedirs(instance, exist_ok=True)
    except OSError:
        return None
    return os.path.join(instance, HISTORY_NAME)


def _item_key(item):
    return (item.get("url") or "").rstrip("/").lower()


def _public_item(item):
    payload = {
        "title": item["title"],
        "url": item["url"],
        "source": item["source"],
        "publishedAt": item.get("publishedAt"),
        "kind": item.get("kind") or "news",
    }
    if item.get("pwnCount") is not None:
        payload["pwnCount"] = int(item["pwnCount"])
    if item.get("breachDate"):
        payload["breachDate"] = item["breachDate"]
    if item.get("addedDate"):
        payload["addedDate"] = item["addedDate"]
    return payload


def _parse_iso(value):
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    except ValueError:
        return None


def _item_time(item):
    return _parse_iso(item.get("publishedAt")) or _parse_iso(item.get("seenAt"))


def _load_history():
    path = _history_path()
    if not path or not os.path.isfile(path):
        return []
    try:
        with open(path, encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, ValueError):
        return []
    items = data.get("headlines") if isinstance(data, dict) else data
    if not isinstance(items, list):
        return []
    cleaned = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        url = str(item.get("url") or "").strip()
        source = str(item.get("source") or "").strip()
        if title and url and source:
            cleaned.append({
                "title": title,
                "url": url,
                "source": source,
                "publishedAt": item.get("publishedAt"),
                "seenAt": item.get("seenAt"),
            })
    return cleaned


def _save_history(items):
    path = _history_path()
    if not path:
        raise OSError("news history path is unavailable")
    payload = {
        "updatedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "headlines": items,
    }
    tmp_path = path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=True, indent=2)
    os.replace(tmp_path, path)


def _merge_history(existing, fresh):
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=HISTORY_DAYS)
    merged = {}
    for item in existing:
        key = _item_key(item)
        if key:
            merged[key] = dict(item)
    seen_at = now.replace(microsecond=0).isoformat()
    for item in fresh:
        key = _item_key(item)
        if not key:
            continue
        previous = merged.get(key, {})
        merged[key] = {
            "title": item["title"],
            "url": item["url"],
            "source": item["source"],
            "publishedAt": item.get("publishedAt") or previous.get("publishedAt"),
            "seenAt": previous.get("seenAt") or seen_at,
        }
    kept = []
    for item in merged.values():
        stamp = _item_time(item)
        if stamp and stamp < cutoff:
            continue
        kept.append(item)
    kept.sort(key=lambda item: (_item_time(item) or datetime.min.replace(tzinfo=timezone.utc)), reverse=True)
    return kept[:MAX_HISTORY]


def _title_without_money(title):
    return MONEY_WORDS.sub(" ", title or "")


def _parsed_scale(title):
    text = _title_without_money(title)
    best = 0
    for match in SCALE_WORDS.finditer(text):
        raw = match.group(1).replace("~", "").replace(",", "")
        unit = (match.group(2) or "").lower()
        try:
            value = float(raw)
        except ValueError:
            continue
        if unit in ("billion", "bn"):
            value *= 1_000_000_000
        elif unit == "million":
            value *= 1_000_000
        elif unit == "thousand":
            value *= 1_000
        elif "," not in match.group(1) and not unit:
            continue
        if value >= 10_000:
            best = max(best, value)
    if re.search(r"\bhundreds? of thousands\b", text, re.IGNORECASE):
        best = max(best, 200_000)
    return best


def _size_score(title):
    text = title or ""
    scale = _parsed_scale(text)
    score = 0
    if scale >= 1_000_000_000:
        score += 90
    elif scale >= 1_000_000:
        score += 55
    elif scale >= 100_000:
        score += 35
    elif scale >= 10_000:
        score += 20
    if scale:
        score += min(scale / 10_000.0, 80)
    if MAJOR_WORDS.search(text):
        score += 12
    if TOPIC_WORDS.search(text):
        score += 4
    return score


def _qualifies_as_major(title):
    text = title or ""
    if _parsed_scale(text) and (MAJOR_WORDS.search(text) or TOPIC_WORDS.search(text)):
        return True
    return False


def _year_now(now=None):
    stamp = now or datetime.now(timezone.utc)
    return stamp.year


def _in_year(item, year):
    stamp = _item_time(item)
    if stamp is None:
        return True
    return stamp.year == year


def _year_items(items, year):
    return [item for item in items if _in_year(item, year)]


def _is_hibp_headline(item):
    source = str(item.get("source") or "").strip().lower()
    url = str(item.get("url") or "").strip().lower()
    return source == HIBP_SOURCE.lower() or "haveibeenpwned.com" in url


def _news_only(items):
    return [item for item in items if not _is_hibp_headline(item)]


def _compact_name(value):
    return re.sub(r"[^a-z0-9]+", "", (value or "").lower())


def _hibp_names(breach):
    names = []
    for value in (breach.get("Title"), breach.get("Name"), breach.get("Domain")):
        text = str(value or "").strip()
        if text:
            names.append(text)
    domain = str(breach.get("Domain") or "").strip().lower()
    if domain:
        host = domain.split(".")[0]
        if host and host not in {"www", "com", "org", "net"}:
            names.append(host)
    return names


def _news_matches_hibp(headline, breach):
    title = headline.get("title") or ""
    haystack = title.lower()
    compact_title = _compact_name(title)
    for name in _hibp_names(breach):
        lowered = name.lower()
        if len(lowered) >= 4 and lowered in haystack:
            return True
        compact = _compact_name(name)
        if len(compact) >= 5 and compact in compact_title:
            return True
    return False


def _hibp_public_item(breach):
    name = str(breach.get("Name") or "").strip()
    title = str(breach.get("Title") or name).strip()
    added = str(breach.get("AddedDate") or "").strip() or None
    breach_date = str(breach.get("BreachDate") or "").strip() or None
    published = added or (f"{breach_date}T00:00:00+00:00" if breach_date else None)
    return {
        "title": title,
        "url": HIBP_BREACH_PAGE.format(name=name),
        "source": HIBP_SOURCE,
        "publishedAt": published,
        "kind": "hibp",
        "pwnCount": int(breach.get("PwnCount") or 0),
        "breachDate": breach_date,
        "addedDate": added,
    }


def _hibp_in_year(breach, year):
    year_prefix = str(year)
    added = str(breach.get("AddedDate") or "")
    occurred = str(breach.get("BreachDate") or "")
    return added.startswith(year_prefix) or occurred.startswith(year_prefix)


def _rank_hibp_year(breaches, year):
    ranked = []
    for breach in breaches:
        if not isinstance(breach, dict):
            continue
        name = str(breach.get("Name") or "").strip()
        if not name:
            continue
        if breach.get("IsRetired") or breach.get("IsFabricated"):
            continue
        if not _hibp_in_year(breach, year):
            continue
        pwn_count = int(breach.get("PwnCount") or 0)
        if pwn_count <= 0:
            continue
        ranked.append((pwn_count, breach))
    ranked.sort(key=lambda row: row[0], reverse=True)
    return [breach for _, breach in ranked]


def _recent_major(items, now):
    ranked = []
    for item in items:
        title = item.get("title") or ""
        if not (MAJOR_WORDS.search(title) or TOPIC_WORDS.search(title)):
            continue
        stamp = _item_time(item) or now
        ranked.append((stamp.timestamp(), item))
    ranked.sort(key=lambda row: row[0], reverse=True)
    unique = []
    seen = set()
    for _, item in ranked:
        key = _item_key(item)
        if key in seen:
            continue
        seen.add(key)
        unique.append(_public_item(item))
        if len(unique) >= MAX_BIGGEST:
            break
    return unique


def _story_tokens(title):
    text = re.sub(r"^\[(critical|high|medium|low)\]\s*", "", title or "", flags=re.IGNORECASE)
    words = re.findall(r"[A-Za-z0-9]{5,}", text.lower())
    stop = {
        "about", "after", "breach", "breached", "compromised", "cybersecurity",
        "discloses", "exposing", "incident", "their", "users",
    }
    return {word for word in words if word not in stop}


def _same_story(left, right):
    if _parsed_scale(left.get("title")) != _parsed_scale(right.get("title")):
        return False
    shared = _story_tokens(left.get("title")) & _story_tokens(right.get("title"))
    return len(shared) >= 2


def _rank_news_year(items, now, year):
    ranked = []
    for item in _year_items(items, year):
        title = item.get("title") or ""
        if not _qualifies_as_major(title):
            continue
        stamp = _item_time(item) or now
        ranked.append((
            _parsed_scale(title),
            stamp.timestamp(),
            item,
        ))
    ranked.sort(key=lambda row: (row[0], row[1]), reverse=True)
    unique = []
    seen = set()
    kept_items = []
    for _, _, item in ranked:
        key = _item_key(item)
        if key in seen:
            continue
        if any(_same_story(item, previous) for previous in kept_items):
            continue
        seen.add(key)
        kept_items.append(item)
        unique.append(item)
    return unique


def _merge_biggest(hibp_breaches, news_items):
    merged = []
    used_news = set()
    for breach in hibp_breaches:
        public = _hibp_public_item(breach)
        merged.append((int(public["pwnCount"]), public.get("publishedAt") or "", public))
        for news in news_items:
            key = _item_key(news)
            if key in used_news:
                continue
            if _news_matches_hibp(news, breach):
                used_news.add(key)
    for news in news_items:
        key = _item_key(news)
        if key in used_news:
            continue
        used_news.add(key)
        public = _public_item(news)
        merged.append((_parsed_scale(news.get("title")), public.get("publishedAt") or "", public))
    merged.sort(key=lambda row: (row[0], row[1]), reverse=True)
    unique = []
    seen = set()
    for _, _, item in merged:
        key = _item_key(item)
        if not key or key in seen:
            continue
        seen.add(key)
        unique.append(item)
        if len(unique) >= MAX_BIGGEST:
            break
    return unique


def _load_hibp_year(year):
    try:
        breaches = get_breach_catalogue()
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, ValueError, OSError):
        return None, False
    return _rank_hibp_year(breaches, year), True


def _news_biggest(history, current, now, year):
    news_pool = _news_only(history if history else current)
    news_ranked = _rank_news_year(news_pool, now, year)
    if news_ranked:
        return {
            "newsBiggest": [_public_item(item) for item in news_ranked[:MAX_BIGGEST]],
            "newsBiggestNote": (
                f"Biggest news leak headlines of {year}, ranked from stories StablePass has saved "
                f"from public news feeds this year, using counts and size words in the titles such as "
                f"494,000 or million. These are news headlines, not Have I Been Pwned catalogue entries. "
                f"This is not a complete ranking of every leak reported in {year}."
            ),
        }
    recent = _recent_major(_year_items(_news_only(current or history), year), now)
    if recent:
        return {
            "newsBiggest": recent,
            "newsBiggestNote": (
                f"StablePass cannot honestly rank the biggest news leak headlines of {year} from saved "
                f"titles, so this is a recent major-breach list from this year’s news feeds. Headlines "
                f"are real feed items, not Have I Been Pwned catalogue entries."
            ),
        }
    return {
        "newsBiggest": [],
        "newsBiggestNote": (
            f"StablePass does not yet have enough saved {year} news headlines to rank the biggest "
            f"news leak headlines of the year."
        ),
    }


def _biggest_payload(history, current, now):
    year = _year_now(now)
    hibp_ranked, hibp_ok = _load_hibp_year(year)
    news_payload = _news_biggest(history, current, now, year)

    if hibp_ok and hibp_ranked:
        hibp_items = [_hibp_public_item(breach) for breach in hibp_ranked[:MAX_BIGGEST]]
        hibp_note = (
            f"Biggest publicly available leaks of {year}. These breaches come from Have I Been Pwned, "
            f"and were added or dated in {year}. They are ranked by account count. Have I Been Pwned "
            f"counts accounts loaded into each breach. This is not a complete catalogue of every leak."
        )
        hibp_scope = "year"
    elif hibp_ok:
        hibp_items = []
        hibp_note = (
            f"Have I Been Pwned did not list any breaches added or dated in {year}."
        )
        hibp_scope = "none"
    else:
        hibp_items = []
        hibp_note = (
            f"The Have I Been Pwned catalogue could not be loaded, so StablePass cannot show the "
            f"biggest publicly available leaks of {year}."
        )
        hibp_scope = "none"

    combined = [*hibp_items, *news_payload["newsBiggest"]]
    return {
        "biggestHeadlines": combined,
        "biggestScope": hibp_scope if hibp_items else ("year-news" if news_payload["newsBiggest"] else "none"),
        "biggestYear": year,
        "biggestSources": ["Have I Been Pwned", "news"],
        "hibpLive": hibp_ok,
        "biggestNote": hibp_note,
        "hibpBiggest": hibp_items,
        "hibpBiggestNote": hibp_note,
        "newsBiggest": news_payload["newsBiggest"],
        "newsBiggestNote": news_payload["newsBiggestNote"],
    }


def _fetch_feed(feed):
    request = urllib.request.Request(
        feed["url"],
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
    )
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
        raw = response.read()
    root = ET.fromstring(raw)
    items = []
    for element in root.iter():
        name = _local_name(element.tag).lower()
        if name not in ("item", "entry"):
            continue
        title = _child_text(element, ("title",))
        link = _item_link(element)
        if not title or not link:
            continue
        if feed["filter"] and not _matches_topic(title):
            continue
        published = _parse_date(_child_text(element, ("pubDate", "published", "updated", "date")))
        items.append({
            "title": title,
            "url": link,
            "source": feed["name"],
            "publishedAt": published.isoformat() if published else None,
            "_sort": published.timestamp() if published else 0,
        })
    return items


def _collect_headlines():
    headlines = []
    seen = set()
    sources = []
    for feed in FEEDS:
        try:
            items = _fetch_feed(feed)
        except (urllib.error.URLError, TimeoutError, ET.ParseError, ValueError, OSError):
            continue
        kept = 0
        for item in items:
            key = item["url"].rstrip("/").lower()
            if key in seen:
                continue
            seen.add(key)
            headlines.append(item)
            kept += 1
        if kept:
            sources.append({"id": feed["id"], "name": feed["name"], "url": feed["url"]})
    headlines.sort(key=lambda item: item["_sort"], reverse=True)
    cleaned = [_public_item(item) for item in headlines[:MAX_HEADLINES]]
    history = _merge_history(_load_history(), cleaned)
    try:
        _save_history(history)
    except OSError:
        pass
    now = datetime.now(timezone.utc)
    payload = {
        "headlines": cleaned,
        "sources": sources,
        "fetchedAt": now.isoformat(),
        "live": True,
    }
    payload.update(_biggest_payload(history, cleaned, now))
    if payload.get("hibpLive"):
        payload["sources"] = [
            {
                "id": "hibp-catalogue",
                "name": "Have I Been Pwned catalogue",
                "url": "https://haveibeenpwned.com/PwnedWebsites",
            },
            *payload["sources"],
        ]
    return payload


def get_news():
    now = time.time()
    with _lock:
        cached = _cache["payload"]
        if cached and now < _cache["expires"]:
            return cached

    try:
        payload = _collect_headlines()
    except Exception:
        with _lock:
            if _cache["payload"]:
                stale = dict(_cache["payload"])
                stale["stale"] = True
                return stale
        history = _load_history()
        if history:
            current = [_public_item(item) for item in history[:MAX_HEADLINES]]
            payload = {
                "headlines": current,
                "sources": [],
                "live": False,
                "stale": True,
                "error": "News feeds could not be loaded.",
            }
            payload.update(_biggest_payload(history, current, datetime.now(timezone.utc)))
            if payload.get("hibpLive"):
                payload["sources"] = [
                    {
                        "id": "hibp-catalogue",
                        "name": "Have I Been Pwned catalogue",
                        "url": "https://haveibeenpwned.com/PwnedWebsites",
                    }
                ]
            return payload
        now = datetime.now(timezone.utc)
        payload = {
            "headlines": [],
            "sources": [],
            "live": False,
            "error": "News feeds could not be loaded.",
        }
        payload.update(_biggest_payload([], [], now))
        if payload.get("hibpLive"):
            payload["sources"] = [
                {
                    "id": "hibp-catalogue",
                    "name": "Have I Been Pwned catalogue",
                    "url": "https://haveibeenpwned.com/PwnedWebsites",
                }
            ]
            payload.pop("error", None)
        return payload

    if not payload["headlines"]:
        with _lock:
            if _cache["payload"] and _cache["payload"].get("headlines"):
                stale = dict(_cache["payload"])
                stale["stale"] = True
                return stale

    with _lock:
        _cache["payload"] = payload
        _cache["expires"] = time.time() + CACHE_SECONDS
    return payload
