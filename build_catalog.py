"""Collect titles from Wikidata and descriptions from Wikipedia. Safe to rerun."""
import re
import time
import urllib.parse

from common import CATALOG, DATA, fetch_json, load_json, save_json

PER_TYPE = 50
MIN_TEXT = 600
QUERY_GAP = 70  # Wikidata allowed one query a minute during its December 2026 outage.

# Wikidata classes, and the fewest Wikipedia languages a title needs (keeps queries fast).
TYPES = {
    "show": (["Q5398426", "Q1259759", "Q581714"], 40),
    "movie": (["Q11424", "Q202866", "Q29168811"], 65),
    "game": (["Q7889"], 35),
    # Novels and novellas. Counting all literary works fills the list with scripture.
    "book": (["Q8261", "Q149537", "Q1667921", "Q12765855"], 35),
}
PER_FRANCHISE = 2
ARTICLE_GAP = 3  # Wikipedia rate limits faster runs.
STORY_HEADINGS = re.compile(
    r"plot|premise|synopsis|summary|gameplay|setting|story|overview|themes", re.I
)


def candidates(kind):
    """The most widely covered titles of one type, cached after the first run."""
    cache = DATA / f"candidates_{kind}.json"
    if cache.exists():
        return load_json(cache, None)
    classes, links = TYPES[kind]
    query = f"""SELECT DISTINCT ?item ?links ?article WHERE {{
      VALUES ?class {{ {' '.join('wd:' + c for c in classes)} }}
      ?item wdt:P31|wdt:P7937 ?class; wikibase:sitelinks ?links. FILTER(?links > {links})
      ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>.
    }} ORDER BY DESC(?links) LIMIT {PER_TYPE * 2}"""
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query})
    rows = fetch_json(url, headers={"Accept": "application/sparql-results+json"}, wait=QUERY_GAP)
    found = [
        {
            "id": row["item"]["value"].rsplit("/", 1)[1],
            "links": int(row["links"]["value"]),
            "url": row["article"]["value"],
        }
        for row in rows["results"]["bindings"]
    ]
    save_json(cache, found)
    time.sleep(QUERY_GAP)
    return found


def franchise(title):
    """The first two words, so "Grand Theft Auto V" and "Grand Theft Auto IV" count as one."""
    words = re.findall(r"[^\W_]+", re.sub(r"\(.*?\)", "", title).lower())
    return " ".join([w for w in words if w not in ("the", "a", "an")][:2])


def room_for(title, kind, catalog):
    same = [i for i in catalog.values() if i["type"] == kind and franchise(i["title"]) == franchise(title)]
    return len(same) < PER_FRANCHISE


def wikipedia_text(url):
    """The introduction plus story sections, from one article."""
    title = urllib.parse.unquote(url.rsplit("/wiki/", 1)[1])
    query = urllib.parse.urlencode({
        "action": "query", "prop": "extracts", "explaintext": 1,
        "titles": title, "format": "json", "formatversion": 2, "redirects": 1,
    })
    page = fetch_json("https://en.wikipedia.org/w/api.php?" + query, wait=30)["query"]["pages"][0]
    parts = re.split(r"\n== ([^=]+) ==\n", page.get("extract", ""))
    text = parts[0].strip()[:2500]
    for heading, body in zip(parts[1::2], parts[2::2]):
        if STORY_HEADINGS.search(heading):
            body = re.sub(r"\n=+ [^=]+ =+\n", "\n", body)
            text += f"\n\n{body.strip()[:3000]}"
            break
    return page["title"], text


def add_facts(items):
    """Add year and genres from Wikidata's regular API, 50 titles at a time."""
    def entities(ids, props):
        found = {}
        for i in range(0, len(ids), 50):
            query = urllib.parse.urlencode({
                "action": "wbgetentities", "ids": "|".join(ids[i:i + 50]),
                "props": props, "languages": "en", "format": "json",
            })
            found |= fetch_json("https://www.wikidata.org/w/api.php?" + query)["entities"]
        return found

    def values(entity, prop):
        for claim in entity.get("claims", {}).get(prop, []):
            if "datavalue" in claim["mainsnak"]:
                yield claim["mainsnak"]["datavalue"]["value"]

    facts = entities([item["id"] for item in items], "claims")
    for item in items:
        entity = facts[item["id"]]
        years = [int(v["time"][:5]) for p in ("P577", "P580") for v in values(entity, p)]
        item["year"] = min(years) if years else None
        item["genres"] = [v["id"] for v in values(entity, "P136")]
    names = entities(sorted({g for item in items for g in item["genres"]}), "labels")
    for item in items:
        labels = [names[g].get("labels", {}).get("en", {}).get("value") for g in item["genres"]]
        item["genres"] = [label for label in labels if label]


def main():
    saved = {item["id"]: item for item in load_json(CATALOG, [])}
    catalog = {}
    for kind in TYPES:
        rows = candidates(kind)
        for row in rows:  # Keep earlier downloads that still belong.
            item = saved.get(row["id"])
            if item and room_for(item["title"], kind, catalog):
                catalog[row["id"]] = {**item, "type": kind}
        for row in rows:
            if sum(item["type"] == kind for item in catalog.values()) >= PER_TYPE:
                break
            if row["id"] in catalog:
                continue
            title, text = wikipedia_text(row["url"])
            if len(text) >= MIN_TEXT and room_for(title, kind, catalog):
                catalog[row["id"]] = {**row, "type": kind, "title": title, "text": text}
                save_json(CATALOG, list({**saved, **catalog}.values()))
            time.sleep(ARTICLE_GAP)
        print(kind, sum(item["type"] == kind for item in catalog.values()), flush=True)
    items = list(catalog.values())
    add_facts(items)
    save_json(CATALOG, items)


if __name__ == "__main__":
    main()
