export type ListingTypeKey = "item" | "multiple" | "vehicle" | "home";

export type ListingType = {
  key: ListingTypeKey;
  title: string;
  description: string;
  /** Form route; null when the type isn't available yet. */
  href: string | null;
  /** Categories offered in the form (all categories when omitted). */
  categories?: string[];
  defaultCategory?: string;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
};

export const LISTING_TYPES: ListingType[] = [
  {
    key: "item",
    title: "Item for sale",
    description: "Sell one item, or a few that go together.",
    href: "/create/item",
    titlePlaceholder: "What are you selling?",
    descriptionPlaceholder: "Describe your item: condition, size, pickup details…",
  },
  {
    key: "multiple",
    title: "Create multiple listings",
    description: "Post several items in one go.",
    href: null,
    titlePlaceholder: "",
    descriptionPlaceholder: "",
  },
  {
    key: "vehicle",
    title: "Vehicle for sale",
    description: "Cars, motorcycles, scooters and more.",
    href: "/create/vehicle",
    categories: ["Vehicles"],
    defaultCategory: "Vehicles",
    titlePlaceholder: "e.g. 2017 Honda Civic LX, 45k miles",
    descriptionPlaceholder: "Year, make, model, mileage, condition, title status…",
  },
  {
    key: "home",
    title: "Home for sale or rent",
    description: "Rooms, apartments and houses, to sell or to rent out.",
    href: "/create/home",
    categories: ["Property Rentals", "Home Sales"],
    defaultCategory: "Property Rentals",
    titlePlaceholder: "e.g. Sunny 2BR apartment near campus",
    descriptionPlaceholder: "Bedrooms, bathrooms, lease length, utilities, move-in date…",
  },
];

export function getListingType(key: ListingTypeKey): ListingType {
  const type = LISTING_TYPES.find((t) => t.key === key);
  if (!type) throw new Error(`Unknown listing type: ${key}`);
  return type;
}
