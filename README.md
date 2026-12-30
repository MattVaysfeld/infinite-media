# Infinite Media

Describe what you're in the mood for and get shows, movies, games and books to try, with a reason for each.

Give it any mix of a prompt, a vibe and a list of things you've already enjoyed. Settings has a slider for how much each one counts. Leave everything blank for random picks.

## How it works

```mermaid
flowchart LR
  A[Prompt, vibe and list] --> B[Score every title three ways]
  B --> C[Blend scores by the sliders]
  C --> D[Top 30]
  D --> E[AI picks and explains]
  E --> F[Code rejects any title it wasn't given]
```

1. Each title's Wikipedia description is stored as an embedding, a list of numbers that captures its meaning.
2. A search scores every title against the prompt, the vibes and the most similar title on the list. Scores are put on the same scale, then blended.
3. Gemini chooses from the 30 best matches and writes the reasons. It can't suggest a title that isn't in the catalog.
4. If the AI is busy, the site falls back to a second model, then to plain matches.

Any title with an English Wikipedia article can go on your list. Its embedding stays in your browser.

## Run it

```bash
cd site
npm install
cp .env.example .env.local   # then add a free Gemini key
npm run dev
```

`npm test`, `npm run typecheck` and `npm run lint` check the code.

In development, the Catalog page can also add and remove titles. The deployed site is read-only.

## Rebuild the catalog

Needs Python 3 and a Gemini key in `.env`. Every script can stop and resume.

```bash
python build_catalog.py     # titles and descriptions from Wikidata and Wikipedia
python embed_catalog.py     # embeddings
python describe_catalog.py  # one-line summaries and vibes
python export_site.py       # packs everything for the site
```

## Known limits

- The catalog is about 200 titles, so narrow requests can run out of good answers.
- Usage limits are kept in memory, so each server counts separately.
- Quality has only been judged by eye so far. Measured tests are next.

## Data

Facts come from Wikidata (CC0). Descriptions in `site/src/data` are adapted from the linked Wikipedia articles and are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
