"""Embed every title in the catalog. Saves as it goes, so it can stop and resume."""
from common import CATALOG, EMBEDDINGS, load_json, save_json
from gemini import MODEL, SIZE, embed_title


def main():
    label = f"{MODEL}/{SIZE}"
    store = load_json(EMBEDDINGS, {})
    if store.get("model") != label:  # Embeddings from different models can't be mixed.
        store = {"model": label, "vectors": {}}
    vectors = store["vectors"]
    todo = [item for item in load_json(CATALOG, []) if item["id"] not in vectors]
    for count, item in enumerate(todo, 1):
        try:
            vectors[item["id"]] = embed_title(item)
        except RuntimeError as error:
            raise SystemExit(f"Stopped with {len(todo) - count + 1} left. Rerun to resume.\n{error}")
        save_json(EMBEDDINGS, store)
        if count % 25 == 0:
            print(f"{count}/{len(todo)}", flush=True)
    print(f"Done: {len(vectors)} titles embedded.")


if __name__ == "__main__":
    main()
