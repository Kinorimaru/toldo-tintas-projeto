import { NextResponse } from "next/server";
import { getPublishedSite } from "@/lib/site-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const site = await getPublishedSite();
    return NextResponse.json({ site }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Conteúdo indisponível." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
