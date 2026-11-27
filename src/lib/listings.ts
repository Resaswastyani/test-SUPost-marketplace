import { getSupabase } from "./supabase";
import type { Listing, ListingSummary } from "./types";
import { isUuid, sanitizeSearch } from "./validation";

const SUMMARY_COLUMNS =
  "id, title, price, category, image_url, location, created_at";

export type ListingFilters = {
  category?: string; // category display name, e.g. "Electronics"
  q?: string; // free-text keyword
  limit?: number;
};

/** Browse listings, newest first, with optional category + keyword filters. */
export async function fetchListings({
  category,
  q,
  limit = 60,
}: ListingFilters = {}): Promise<ListingSummary[]> {
  let query = getSupabase()
    .from("listings")
    .select(SUMMARY_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (category) query = query.eq("category", category);

  const keyword = sanitizeSearch(q);
  if (keyword) {
    const pattern = `%${keyword}%`;
    query = query.or(
      `title.ilike."${pattern}",description.ilike."${pattern}",category.ilike."${pattern}",location.ilike."${pattern}"`
    );
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load listings: ${error.message}`);
  return (data ?? []).map((row) => ({ ...row, price: Number(row.price) }));
}

/** A single listing by id, or null when it doesn't exist. */
export async function fetchListing(id: string): Promise<Listing | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await getSupabase()
    .from("listings")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load listing: ${error.message}`);
  return data ? { ...data, price: Number(data.price) } : null;
}
