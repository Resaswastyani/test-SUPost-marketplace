import type { Metadata } from "next";
import { CreateListingForm } from "@/components/marketplace/create-listing-form";

export const metadata: Metadata = {
  title: "Home for sale or rent",
};

export default function CreateHomePage() {
  return <CreateListingForm type="home" />;
}
