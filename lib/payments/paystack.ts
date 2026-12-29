import { createHmac, timingSafeEqual } from "node:crypto";

const PAYSTACK_BASE = "https://api.paystack.co";

export function isPaystackConfigured(): boolean {
  return Boolean(
    process.env.PAYSTACK_SECRET_KEY &&
      process.env.PAYSTACK_SECRET_KEY.trim().length > 0,
  );
}

function getSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key) {
    throw new Error(
      "Paystack is not configured yet. Add PAYSTACK_SECRET_KEY to your environment.",
    );
  }
  return key;
}

async function paystackRequest<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: Record<string, unknown> } = {},
): Promise<T> {
  const res = await fetch(`${PAYSTACK_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      "Content-Type": "application/json",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const payload = (await res.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: T;
  } | null;

  if (!res.ok || !payload?.status || payload.data === undefined) {
    throw new Error(payload?.message ?? `Paystack error (${res.status})`);
  }
  return payload.data;
}

export type PaystackBank = {
  name: string;
  code: string;
  slug: string;
};

export async function listNigerianBanks(): Promise<PaystackBank[]> {
  return paystackRequest<PaystackBank[]>("/bank?country=nigeria&perPage=100");
}

export async function resolveBankAccount(
  accountNumber: string,
  bankCode: string,
): Promise<{ account_number: string; account_name: string }> {
  const params = new URLSearchParams({
    account_number: accountNumber,
    bank_code: bankCode,
  });
  return paystackRequest(`/bank/resolve?${params.toString()}`);
}

export async function createSubaccount(input: {
  businessName: string;
  bankCode: string;
  accountNumber: string;
  percentageCharge: number;
}): Promise<{ subaccount_code: string }> {
  return paystackRequest("/subaccount", {
    method: "POST",
    body: {
      business_name: input.businessName,
      settlement_bank: input.bankCode,
      account_number: input.accountNumber,
      percentage_charge: input.percentageCharge,
    },
  });
}

export async function createSubscriptionPlan(input: {
  name: string;
  amountKobo: number;
}): Promise<{ plan_code: string }> {
  return paystackRequest("/plan", {
    method: "POST",
    body: {
      name: input.name,
      interval: "monthly",
      amount: input.amountKobo,
      currency: "NGN",
    },
  });
}

export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  subaccountCode: string;
  transactionChargeKobo: number;
  planCode?: string;
  metadata: Record<string, unknown>;
}): Promise<{ authorization_url: string; access_code: string; reference: string }> {
  return paystackRequest("/transaction/initialize", {
    method: "POST",
    body: {
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      subaccount: input.subaccountCode,
      transaction_charge: input.transactionChargeKobo,
      bearer: "subaccount",
      ...(input.planCode ? { plan: input.planCode } : {}),
      metadata: input.metadata,
    },
  });
}

export type PaystackVerifiedTx = {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  metadata: Record<string, unknown> | null;
};

export async function verifyTransaction(
  reference: string,
): Promise<PaystackVerifiedTx> {
  return paystackRequest<PaystackVerifiedTx>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
}

export async function disableSubscription(input: {
  code: string;
  emailToken: string;
}): Promise<void> {
  await paystackRequest("/subscription/disable", {
    method: "POST",
    body: { code: input.code, token: input.emailToken },
  });
}

export async function createRefund(reference: string): Promise<void> {
  await paystackRequest("/refund", {
    method: "POST",
    body: { transaction: reference },
  });
}

// Verifies x-paystack-signature using HMAC SHA-512 and constant-time comparison.
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret || !signature) return false;

  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  if (expected.length !== signature.length) return false;

  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
