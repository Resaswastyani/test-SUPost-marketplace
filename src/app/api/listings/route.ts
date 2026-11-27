import { NextResponse, type NextRequest } from "next/server";
import { getCategoryBySlug, getCategoryByName } from "@/lib/categories";
import { fetchListings } from "@/lib/listings";
import { getSupabase } from "@/lib/supabase";
import { validateListingInput } from "@/lib/validation";

/**
 * GET /api/listings?category=electronics&q=bike&limit=20
 * Browse listings with optional category (slug or name) and keyword search.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawCategory = params.get("category");
  const category =
    getCategoryBySlug(rawCategory)?.name ?? getCategoryByName(rawCategory)?.name;

  if (rawCategory && !category) {
    return NextResponse.json({ error: "Unknown category." }, { status: 400 });
  }

  try {
    const listings = await fetchListings({
      category,
      q: params.get("q") ?? undefined,
      limit: Number(params.get("limit")) || undefined,
    });
    return NextResponse.json({ listings });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch listings." }, { status: 500 });
  }
}

/**
 * POST /api/listings
 * Body: { title, description, price, category, seller_email, image_url, location }
 * The photo is uploaded to Supabase Storage first; image_url is its public URL.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = validateListingInput(body, process.env.NEXT_PUBLIC_SUPABASE_URL);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const { data, error } = await getSupabase()
    .from("listings")
    .insert(result.data)
    .select("*")
    .single();

  if (error) {
    console.error("Insert listing failed", error);
    return NextResponse.json({ error: "Could not save the listing." }, { status: 500 });
  }

  return NextResponse.json({ listing: data }, { status: 201 });
}
