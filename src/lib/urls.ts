/** Builds a home-page URL that keeps the category + keyword filters in sync. */
export function browseUrl({ category, q, buy }: { category?: string; q?: string; buy?: boolean }) {
  const params = new URLSearchParams();
  if (buy) params.set("buy", "1");
  if (category) params.set("category", category);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}
