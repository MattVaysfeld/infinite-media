"""Search from the command line: python search.py "a cozy mystery" --type book"""
import argparse

from common import CATALOG, EMBEDDINGS, load_json
from gemini import embed_search


def search(query, kind=None, limit=5):
    vectors = load_json(EMBEDDINGS, {"vectors": {}})["vectors"]
    target = embed_search(query)
    scored = [
        (sum(a * b for a, b in zip(target, vectors[item["id"]])), item)
        for item in load_json(CATALOG, [])
        if item["id"] in vectors and kind in (None, item["type"])
    ]
    return sorted(scored, key=lambda pair: pair[0], reverse=True)[:limit]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("query")
    parser.add_argument("--type", choices=["show", "movie", "game", "book"])
    parser.add_argument("--limit", type=int, default=5)
    args = parser.parse_args()
    for score, item in search(args.query, args.type, args.limit):
        print(f"{score:.3f}  {item['type']:<5}  {item['title']} ({item.get('year')})")
