/** Builds a home-page URL that keeps the category + keyword filters in sync. */
export function browseUrl({ category, q }: { category?: string; q?: string }) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}
