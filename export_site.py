"""Pack the finished catalog into one file for the website."""
import base64
import json
import re

from common import CATALOG, DATA, EMBEDDINGS, ROOT, load_json, save_json
from gemini import embed_search

SITE = ROOT / "site/src/data"
LABEL = re.compile(r" \([^)]*(?:film|series|miniseries|sitcom|video game|novel|book)[^)]*\)$", re.I)


def pack(vector):
    """Shrink each number to one byte. The site restores the scale."""
    top = max(abs(v) for v in vector)
    return bytes(round(v / top * 127) & 0xFF for v in vector)


def vibe_vectors(model):
    cache = DATA / "vibe_vectors.json"
    store = load_json(cache, {})
    for vibe in json.loads((SITE / "vibes.json").read_text(encoding="utf-8")):
        key = f"{model}|{vibe['meaning']}"
        if key not in store:
            store[key] = embed_search(f"a story that feels {vibe['meaning']}")
            save_json(cache, store)
        yield store[key]


def main():
    store, notes = load_json(EMBEDDINGS, {"vectors": {}}), load_json(DATA / "notes.json", {})
    ready = [i for i in load_json(CATALOG, []) if i["id"] in store["vectors"] and i["id"] in notes]
    items = [
        {
            "id": i["id"], "type": i["type"], "title": LABEL.sub("", i["title"]), "year": i.get("year"),
            "url": i["url"], "blurb": notes[i["id"]]["pitch"], "vibes": notes[i["id"]]["vibes"],
            "links": i["links"], "summary": " ".join(i["text"][:700].split()),
        }
        for i in ready
    ]
    vectors = b"".join(pack(store["vectors"][i["id"]]) for i in ready)
    vibes = b"".join(pack(v) for v in vibe_vectors(store["model"]))
    save_json(SITE / "catalog.json", {
        "model": store["model"].split("/")[0], "size": int(store["model"].split("/")[1]), "items": items,
        "vectors": base64.b64encode(vectors).decode(), "vibes": base64.b64encode(vibes).decode(),
    })
    print(f"Exported {len(items)} titles, {(SITE / 'catalog.json').stat().st_size // 1024} KB.")


if __name__ == "__main__":
    main()
