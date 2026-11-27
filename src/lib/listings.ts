import { getSupabase } from "./supabase";
import type { Listing, ListingSummary } from "./types";
import { isUuid, sanitizeSearch } from "./validation";

const SUMMARY_COLUMNS =
  "id, title, price, category, image_url, location, created_at, status, seller_email";

export type ListingFilters = {
  category?: string; // category display name, e.g. "Electronics"
  q?: string; // free-text keyword
  limit?: number;
  sellerEmails?: string[]; // only listings from these sellers
  availableOnly?: boolean; // hide sold items
};

/** Browse listings, newest first, with optional category + keyword filters. */
export async function fetchListings({
  category,
  q,
  limit = 60,
  sellerEmails,
  availableOnly = false,
}: ListingFilters = {}): Promise<ListingSummary[]> {
  let query = getSupabase()
    .from("listings")
    .select(SUMMARY_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (category) query = query.eq("category", category);
  if (sellerEmails) query = query.in("seller_email", sellerEmails);
  if (availableOnly) query = query.eq("status", "available");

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

/** All listings posted with a given seller email, newest first. */
export async function fetchListingsBySeller(email: string): Promise<ListingSummary[]> {
  const { data, error } = await getSupabase()
    .from("listings")
    .select(SUMMARY_COLUMNS)
    .eq("seller_email", email.trim().toLowerCase()) // stored lower-case on create
    .order("created_at", { ascending: false })
    .limit(100);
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
