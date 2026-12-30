import type { NextRequest } from "next/server";
import { addTitle, AddProblem, canEdit, readPage } from "@/lib/add-title";
import { catalog, toEntry } from "@/lib/catalog";

const refuse = () => Response.json({ error: "The catalog can only be changed on the computer running the site." }, { status: 403 });

export async function GET(request: NextRequest) {
  // My list only needs to know which of its own titles are here.
  const ids = request.nextUrl.searchParams.get("ids");
  if (ids !== null) {
    return Response.json(
      { known: ids.split(",").filter((id) => catalog.get(id)), canEdit: canEdit(request) },
      { headers: { "cache-control": "no-store" } },
    );
  }
  return Response.json(
    { items: catalog.items.map(toEntry), canEdit: canEdit(request) },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!canEdit(request) || !request.headers.get("content-type")?.startsWith("application/json")) return refuse();
  const page = readPage(await request.json().catch(() => null));
  if (!page) return Response.json({ error: "Choose a title to add." }, { status: 400 });
  try {
    return Response.json(toEntry(await addTitle(page)));
  } catch (error) {
    if (error instanceof AddProblem) return Response.json({ error: error.message }, { status: 422 });
    console.error(error);
    return Response.json({ error: "The title couldn't be saved." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!canEdit(request)) return refuse();
  const removed = await catalog.remove(request.nextUrl.searchParams.get("id") ?? "");
  return removed
    ? Response.json({ ok: true })
    : Response.json({ error: "Only titles you added can be removed." }, { status: 404 });
}
