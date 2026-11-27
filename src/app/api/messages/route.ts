import { NextResponse, type NextRequest } from "next/server";
import { sendSellerEmail } from "@/lib/email";
import { fetchListing } from "@/lib/listings";
import { getSupabase } from "@/lib/supabase";
import { isEmail, isUuid, LIMITS } from "@/lib/validation";

/**
 * POST /api/messages
 * Body: { listing_id, buyer_email, message }
 * Saves the buyer's message in Supabase. The seller's email is looked up from
 * the listing on the server, so it can't be spoofed by the client.
 * Bonus: emails the seller when RESEND_API_KEY is configured.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const listingId = body.listing_id;
  const buyerEmail = typeof body.buyer_email === "string" ? body.buyer_email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!isUuid(listingId)) {
    return NextResponse.json({ error: "Invalid listing." }, { status: 400 });
  }
  if (!isEmail(buyerEmail)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (!message) {
    return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });
  }
  if (message.length > LIMITS.message) {
    return NextResponse.json(
      { error: `Message must be ${LIMITS.message} characters or fewer.` },
      { status: 400 }
    );
  }

  let listing;
  try {
    listing = await fetchListing(listingId);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to load the listing." }, { status: 500 });
  }
  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const { error } = await getSupabase().from("messages").insert({
    listing_id: listing.id,
    buyer_email: buyerEmail.toLowerCase(),
    seller_email: listing.seller_email,
    message,
  });

  if (error) {
    console.error("Insert message failed", error);
    return NextResponse.json({ error: "Could not send your message." }, { status: 500 });
  }

  const emailSent = await sendSellerEmail({
    to: listing.seller_email,
    replyTo: buyerEmail,
    listing: { id: listing.id, title: listing.title, price: listing.price },
    message,
    siteUrl: request.nextUrl.origin,
  });

  return NextResponse.json({ ok: true, emailSent }, { status: 201 });
}
