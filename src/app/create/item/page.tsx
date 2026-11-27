import type { Metadata } from "next";
import { CreateListingForm } from "@/components/marketplace/create-listing-form";

export const metadata: Metadata = {
  title: "Item for sale",
};

export default function CreateItemPage() {
  return <CreateListingForm type="item" />;
}
