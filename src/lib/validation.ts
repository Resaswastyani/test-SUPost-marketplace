import { isValidCategory } from "./categories";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const LIMITS = {
  title: 120,
  description: 5000,
  location: 120,
  message: 2000,
  email: 255,
  maxPrice: 99_999_999.99,
} as const;

export function isEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= LIMITS.email &&
    EMAIL_RE.test(value.trim())
  );
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Keeps letters, numbers, spaces and a few safe punctuation marks so the
 * keyword can be embedded in a PostgREST `or()` filter without breaking it.
 */
export function sanitizeSearch(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[^\p{L}\p{N}\s\-'.&]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export type ListingInput = {
  title: string;
  description: string | null;
  price: number;
  category: string;
  seller_email: string;
  image_url: string;
  location: string;
};

export function validateListingInput(
  body: unknown,
  supabaseUrl: string | undefined
): { data: ListingInput } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Invalid request body." };
  const b = body as Record<string, unknown>;

  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title) return { error: "Title is required." };
  if (title.length > LIMITS.title)
    return { error: `Title must be ${LIMITS.title} characters or fewer.` };

  const description =
    typeof b.description === "string" ? b.description.trim() : "";
  if (description.length > LIMITS.description)
    return { error: `Description must be ${LIMITS.description} characters or fewer.` };

  const price = typeof b.price === "string" ? Number(b.price) : b.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0)
    return { error: "Price must be a number of 0 or more." };
  if (price > LIMITS.maxPrice) return { error: "Price is too large." };

  if (!isValidCategory(b.category)) return { error: "Please choose a valid category." };

  const email = typeof b.seller_email === "string" ? b.seller_email.trim() : "";
  if (!isEmail(email)) return { error: "Please enter a valid email address." };

  const location =
    typeof b.location === "string" && b.location.trim()
      ? b.location.trim().slice(0, LIMITS.location)
      : "Palo Alto, CA";

  const image_url = typeof b.image_url === "string" ? b.image_url.trim() : "";
  if (!image_url) return { error: "A photo is required." };
  // Only accept photos that live in this project's Supabase Storage bucket.
  const allowedPrefix = `${supabaseUrl}/storage/v1/object/public/listing-images/`;
  if (!supabaseUrl || !image_url.startsWith(allowedPrefix))
    return { error: "Invalid photo URL." };

  return {
    data: {
      title,
      description: description || null,
      price: Math.round(price * 100) / 100,
      category: b.category as string,
      seller_email: email.toLowerCase(),
      image_url,
      location,
    },
  };
}
