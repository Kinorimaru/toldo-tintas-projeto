import { NextResponse } from "next/server";
import { getPublishedSite } from "@/lib/site-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const site = await getPublishedSite();
    return NextResponse.json({ products: site.products.filter(product => product.active !== false) }, {
      headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" }
    });
  } catch {
    return NextResponse.json({ error: "Catálogo indisponível." }, { status: 503 });
  }
}
