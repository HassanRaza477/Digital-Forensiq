import { NextResponse } from "next/server";
import { searchSchemes } from "@/lib/scam/schemes";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return NextResponse.json({ error: "Scheme ya offer ka naam daalein." }, { status: 400 });
  if (q.length > 100) return NextResponse.json({ error: "Naam bohat lamba hai." }, { status: 400 });
  return NextResponse.json({ results: searchSchemes(q) });
}