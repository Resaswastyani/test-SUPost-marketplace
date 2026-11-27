export type Category = {
  name: string;
  slug: string;
};

export const CATEGORIES: Category[] = [
  { name: "Vehicles", slug: "vehicles" },
  { name: "Property Rentals", slug: "property-rentals" },
  { name: "Apparel", slug: "apparel" },
  { name: "Classifieds", slug: "classifieds" },
  { name: "Electronics", slug: "electronics" },
  { name: "Entertainment", slug: "entertainment" },
  { name: "Family", slug: "family" },
  { name: "Free Stuff", slug: "free-stuff" },
  { name: "Garden & Outdoor", slug: "garden-outdoor" },
  { name: "Hobbies", slug: "hobbies" },
  { name: "Home Goods", slug: "home-goods" },
  { name: "Home Improvement", slug: "home-improvement" },
  { name: "Home Sales", slug: "home-sales" },
  { name: "Musical Instruments", slug: "musical-instruments" },
  { name: "Office Supplies", slug: "office-supplies" },
  { name: "Pet Supplies", slug: "pet-supplies" },
  { name: "Sporting Goods", slug: "sporting-goods" },
  { name: "Toys & Games", slug: "toys-games" },
];

export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name);

export function getCategoryBySlug(slug: string | undefined | null) {
  if (!slug) return undefined;
  return CATEGORIES.find((c) => c.slug === slug);
}

export function getCategoryByName(name: string | undefined | null) {
  if (!name) return undefined;
  return CATEGORIES.find((c) => c.name === name);
}

export function isValidCategory(name: unknown): name is string {
  return typeof name === "string" && CATEGORY_NAMES.includes(name);
}
