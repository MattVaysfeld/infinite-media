import type { NextRequest } from "next/server";
import { AddProblem, findOnWikipedia } from "@/lib/add-title";
import { Limiter, visitorOf } from "@/lib/limits";

const perVisitor = new Limiter(20, 60_000);

/** Wikipedia articles about shows, movies, games and books, by name or link. */
export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 300);
  if (!query) return Response.json([]);
  if (!perVisitor.take(visitorOf(request))) {
    return Response.json({ error: "That's a lot of searches. Wait a minute, then try again." }, { status: 429 });
  }
  try {
    return Response.json(await findOnWikipedia(query));
  } catch (error) {
    if (!(error instanceof AddProblem)) console.error(error);
    return Response.json({ error: error instanceof AddProblem ? error.message : "The lookup failed. Try again." }, { status: 502 });
  }
}
