import { AddProblem, prepareForList, readPage } from "@/lib/add-title";
import { Limiter, visitorOf } from "@/lib/limits";

/** Each new title costs one Gemini request, so visitors share them out. */
const perVisitor = new Limiter(40, 24 * 60 * 60 * 1000);

/** Prepare a title for one visitor's list. Nothing is added to the catalog. */
export async function POST(request: Request) {
  const page = readPage(await request.json().catch(() => null));
  if (!page) return Response.json({ error: "Choose a title to add." }, { status: 400 });
  if (!perVisitor.take(visitorOf(request))) {
    return Response.json({ error: "That's the most new titles you can add in a day. Titles in the catalog still work." }, { status: 429 });
  }
  try {
    return Response.json(await prepareForList(page));
  } catch (error) {
    if (error instanceof AddProblem) return Response.json({ error: error.message }, { status: 422 });
    console.error(error);
    return Response.json({ error: "The title couldn't be added. Try again." }, { status: 500 });
  }
}
