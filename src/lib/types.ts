export type ListingStatus = "available" | "sold";

export type Listing = {
  id: string;
  title: string;
  description: string | null;
  price: number;
  category: string;
  seller_email: string;
  image_url: string | null;
  location: string | null;
  status: ListingStatus;
  sold_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ListingSummary = Pick<
  Listing,
  | "id"
  | "title"
  | "price"
  | "category"
  | "image_url"
  | "location"
  | "created_at"
  | "status"
  | "seller_email"
>;

export type Message = {
  id: string;
  listing_id: string;
  buyer_email: string;
  seller_email: string;
  message: string;
  created_at: string;
};

export type Seller = {
  email: string;
  stripe_account_id: string;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  created_at: string;
  updated_at: string;
};

export type OrderStatus = "pending" | "paid" | "expired";

export type Order = {
  id: string;
  listing_id: string | null;
  listing_title: string;
  seller_email: string;
  stripe_account_id: string;
  checkout_session_id: string;
  payment_intent_id: string | null;
  currency: string;
  amount_total: number; // cents
  application_fee_amount: number; // cents
  buyer_email: string | null;
  status: OrderStatus;
  created_at: string;
  paid_at: string | null;
};
