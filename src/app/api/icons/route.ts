import { type NextRequest, NextResponse } from "next/server";
import { queryLucideCatalog } from "@/server/lucide-catalog";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const category = searchParams.get("category") ?? "featured";
  const query = searchParams.get("q") ?? "";
  const offset = Number.parseInt(searchParams.get("offset") ?? "0", 10) || 0;
  const limit = Number.parseInt(searchParams.get("limit") ?? "120", 10) || 120;

  const result = queryLucideCatalog({ category, query, offset, limit });
  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, max-age=3600",
    },
  });
}
