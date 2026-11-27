import type { Metadata } from "next";
import { CreateListingForm } from "@/components/marketplace/create-listing-form";

export const metadata: Metadata = {
  title: "Vehicle for sale",
};

export default function CreateVehiclePage() {
  return <CreateListingForm type="vehicle" />;
}
