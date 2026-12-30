"""Turn text into embeddings with Gemini's free API."""
import math

from common import api_key, fetch_json

MODEL = "gemini-embedding-2"
SIZE = 768


def embed(text):
    result = fetch_json(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:embedContent",
        body={"content": {"parts": [{"text": text}]}, "outputDimensionality": SIZE},
        headers={"x-goog-api-key": api_key()},
        wait=15,
    )
    values = result["embedding"]["values"]
    length = math.sqrt(sum(v * v for v in values))
    return [v / length for v in values]


def embed_title(item):
    return embed(f"title: {item['title']} | text: {item['text']}")


def embed_search(text):
    return embed(f"task: search result | query: {text}")
