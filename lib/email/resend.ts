import { formatNaira } from "@/lib/payments/fees";

const RESEND_URL = "https://api.resend.com/emails";

async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !input.to) return;

  try {
    await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "COSMOSC <receipts@cosmosc.ng>",
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });
  } catch (err) {
    console.error("[email] Resend delivery failed", err);
  }
}

export async function sendPaymentReceipts(input: {
  type: "tip" | "subscription" | "unlock";
  reference: string;
  grossKobo: number;
  netKobo: number;
  buyerEmail: string | null;
  creatorEmail: string | null;
  buyerUsername: string;
  creatorUsername: string;
}): Promise<void> {
  const gross = formatNaira(input.grossKobo);
  const net = formatNaira(input.netKobo);
  const label =
    input.type === "tip"
      ? "tip"
      : input.type === "subscription"
        ? "monthly subscription"
        : "post unlock";

  await Promise.all([
    input.buyerEmail
      ? sendEmail({
          to: input.buyerEmail,
          subject: `COSMOSC receipt: ${gross} ${label}`,
          text: `Your ${gross} ${label} to @${input.creatorUsername} was confirmed.\nReference: ${input.reference}`,
        })
      : Promise.resolve(),
    input.creatorEmail
      ? sendEmail({
          to: input.creatorEmail,
          subject: `You received ${net} on COSMOSC`,
          text: `@${input.buyerUsername} paid ${gross} (${label}). Your net share is ${net} (settled directly via Paystack).\nReference: ${input.reference}`,
        })
      : Promise.resolve(),
  ]);
}
