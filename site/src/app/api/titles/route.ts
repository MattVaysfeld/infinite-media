import type { NextRequest } from "next/server";
import { findTitles } from "@/lib/catalog";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  return Response.json(findTitles(query), { headers: { "cache-control": process.env.NODE_ENV === "development" ? "no-store" : "public, max-age=300" } });
}
