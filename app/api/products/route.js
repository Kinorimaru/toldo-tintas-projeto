import { NextResponse } from "next/server";
import { products } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ products }, {
    headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" }
  });
}
