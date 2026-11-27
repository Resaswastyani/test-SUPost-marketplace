import { formatPrice } from "./format";

type SellerEmail = {
  to: string;
  replyTo: string;
  listing: { id: string; title: string; price: number };
  message: string;
  siteUrl: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Bonus feature: notify the seller by email through Resend (https://resend.com).
 * Only runs when RESEND_API_KEY is set; otherwise the message is just stored.
 * Returns true when the email was accepted by Resend.
 */
export async function sendSellerEmail({
  to,
  replyTo,
  listing,
  message,
  siteUrl,
}: SellerEmail): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;

  const from = process.env.RESEND_FROM || "Marketplace <onboarding@resend.dev>";
  const listingUrl = `${siteUrl}/item/${listing.id}`;
  const subject = `New message about "${listing.title}"`;

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#1c1e21">
    <h2 style="margin:0 0 4px">You have a new message</h2>
    <p style="margin:0 0 16px;color:#65676b">About your listing
      <a href="${listingUrl}" style="color:#1877f2">${escapeHtml(listing.title)}</a>
      (${escapeHtml(formatPrice(listing.price))})</p>
    <div style="background:#f0f2f5;border-radius:12px;padding:16px;white-space:pre-wrap">${escapeHtml(message)}</div>
    <p style="margin:16px 0 0">From: <a href="mailto:${escapeHtml(replyTo)}">${escapeHtml(replyTo)}</a></p>
    <p style="color:#65676b;font-size:13px">Just reply to this email to answer the buyer.</p>
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: replyTo,
        subject,
        html,
        text: `New message about "${listing.title}" (${formatPrice(listing.price)})\n\n${message}\n\nFrom: ${replyTo}\n${listingUrl}`,
      }),
    });
    if (!res.ok) {
      console.error("Resend error", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("Resend request failed", err);
    return false;
  }
}
