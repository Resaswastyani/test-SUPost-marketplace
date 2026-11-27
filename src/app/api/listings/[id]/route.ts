import { NextResponse, type NextRequest } from "next/server";
import { fetchListing } from "@/lib/listings";

/** GET /api/listings/:id */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/listings/[id]">) {
  const { id } = await ctx.params;
  try {
    const listing = await fetchListing(id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    return NextResponse.json({ listing });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch listing." }, { status: 500 });
  }
}
