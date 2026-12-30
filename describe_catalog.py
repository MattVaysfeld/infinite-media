"""Have Gemini write a one-line pitch and choose vibes for each title. Safe to rerun.

To do only some types: python describe_catalog.py show movie
"""
import json
import os
import sys
import time

from common import CATALOG, DATA, ROOT, api_key, fetch_json, load_json, save_json

NOTES = DATA / "notes.json"
MODEL = os.environ.get("GEMINI_TEXT_MODEL") or "gemini-3.1-flash-lite"
VIBES = json.loads((ROOT / "site/src/data/vibes.json").read_text(encoding="utf-8"))
BATCH = 10
GAP = 6  # Seconds between requests, to stay well inside free limits.

INSTRUCTIONS = """For each title below, using only its description:
- pitch: one plain sentence, 8 to 18 words, saying what it's about. Don't name the title, its creators, its year or its awards. Don't spoil anything past the setup. For a game with no story, say what you do in it.
- vibes: one to three that fit best, most fitting first, chosen only from this list:
"""


def describe(items):
    vibes = "\n".join(f"  {v['name']}: {v['meaning']}" for v in VIBES)
    titles = "\n\n".join(f"[{i['id']}] {i['title']} ({i['type']})\n{i['text'][:1800]}" for i in items)
    row = {
        "type": "OBJECT",
        "required": ["id", "pitch", "vibes"],
        "properties": {
            "id": {"type": "STRING"},
            "pitch": {"type": "STRING"},
            "vibes": {"type": "ARRAY", "items": {"type": "STRING", "enum": [v["name"] for v in VIBES]}},
        },
    }
    result = fetch_json(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        body={
            "contents": [{"parts": [{"text": f"{INSTRUCTIONS}{vibes}\n\n{titles}"}]}],
            "generationConfig": {
                "temperature": 0.4,
                "responseMimeType": "application/json",
                "responseSchema": {"type": "ARRAY", "items": row},
            },
        },
        headers={"x-goog-api-key": api_key()},
        wait=20,
    )
    text = "".join(p.get("text", "") for p in result["candidates"][0]["content"]["parts"])
    return json.loads(text)


def main(types):
    notes = load_json(NOTES, {})
    names = {v["name"] for v in VIBES}
    for _ in range(3):  # Go back for any the model skipped.
        todo = [item for item in load_json(CATALOG, []) if item["id"] not in notes and (not types or item["type"] in types)]
        for start in range(0, len(todo), BATCH):
            batch = todo[start:start + BATCH]
            wanted = {item["id"] for item in batch}
            for row in describe(batch):
                vibes = [v for v in dict.fromkeys(row["vibes"]) if v in names][:3]
                if row["id"] in wanted and vibes and row["pitch"].strip():
                    notes[row["id"]] = {"pitch": row["pitch"].strip(), "vibes": vibes}
            save_json(NOTES, notes)
            print(f"{len(notes)} described", flush=True)
            time.sleep(GAP)


if __name__ == "__main__":
    main(sys.argv[1:])
