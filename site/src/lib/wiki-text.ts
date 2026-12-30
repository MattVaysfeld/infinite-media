import type { MediaType } from "./media";

/** What kind of title a short Wikipedia description is about, or null if it isn't one we cover. */
export function guessType(description: string): MediaType | null {
  // Only the start says what the thing is: "2009 film based on the novel" is a film.
  const head = description.toLowerCase().split(/ (?:by|directed|based|written|about|created|developed|adapted|from|starring)\b/)[0];
  if (/\b(director|actor|actress|writer|novelist|author|producer|composer|company|studio|channel|network|season|episode|character|soundtrack|album|song|franchise|list|awards?|ceremony|recipients|score|presenter|personality|host|developer|publisher)\b/.test(head)) return null;
  if (/\b(films?|movies?)\b/.test(head)) return "movie";
  if (/\b(games?|visual novels?)\b/.test(head)) return "game";
  if (/\b(tv|television|sitcoms?|miniseries|web series|streaming series|animated series|anime|telenovela)\b/.test(head)) return "show";
  if (/\b(novels?|novellas?|books?|memoirs?|manga|comics?|short story|short stories|diary|autobiography|biography|poem|play|tragedy)\b/.test(head)) return "book";
  if (/\b(documentary|comedy special|television special|tv special)\b/.test(head)) return "movie";
  return null;
}

/** The type from an article's opening words, for pages with no short description. */
export function typeFromIntro(article: string): MediaType | null {
  const start = article.trim().slice(0, 600).match(/ (?:(?:is|was) (?:an?|the)|are|were) ([^.]+)/)?.[1];
  return start ? guessType(start) : null;
}

const STORY = /plot|premise|synopsis|summary|gameplay|setting|story|overview|themes/i;

/** The introduction plus the first story section. Must match wikipedia_text in build_catalog.py. */
export function storyText(article: string): string {
  const parts = article.split(/\n== ([^=]+) ==\n/);
  let text = parts[0].trim().slice(0, 2500);
  for (let i = 1; i < parts.length; i += 2) {
    if (!STORY.test(parts[i])) continue;
    text += `\n\n${parts[i + 1].replace(/\n=+ [^=]+ =+\n/g, "\n").trim().slice(0, 3000)}`;
    break;
  }
  return text;
}

/** "Severance (TV series)" to "Severance". Must match LABEL in export_site.py. */
export const cleanTitle = (title: string) =>
  title.replace(/ \([^)]*(?:film|series|miniseries|sitcom|video game|novel|book)[^)]*\)$/i, "");

/** The article name in a pasted Wikipedia link, or null for an ordinary search. */
export function articleFromLink(text: string): string | null {
  const name = text.match(/^(?:https?:\/\/)?en\.(?:m\.)?wikipedia\.org\/wiki\/([^?#]+)/i)?.[1];
  if (!name) return null;
  try {
    return decodeURIComponent(name).replace(/_/g, " ");
  } catch {
    return null;
  }
}
