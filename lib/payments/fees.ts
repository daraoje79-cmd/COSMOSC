const DEFAULT_FEE_BPS = 1000; // 10% platform fee

export function getPlatformFeeBps(): number {
  const raw = Number(process.env.PLATFORM_FEE_BPS ?? DEFAULT_FEE_BPS);
  if (!Number.isInteger(raw) || raw < 0 || raw > 5000) {
    return DEFAULT_FEE_BPS;
  }
  return raw;
}

export type FeeBreakdown = {
  grossKobo: number;
  platformFeeKobo: number;
  netKobo: number;
  feeBps: number;
};

// All money calculations use integer kobo (1 NGN = 100 kobo).
export function calculateFees(
  grossKobo: number,
  feeBps = getPlatformFeeBps(),
): FeeBreakdown {
  if (!Number.isInteger(grossKobo) || grossKobo < 10000) {
    throw new Error("Amount must be an integer of at least 10000 kobo (₦100)");
  }
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 5000) {
    throw new Error("Fee basis points must be between 0 and 5000");
  }

  const platformFeeKobo = Math.round((grossKobo * feeBps) / 10000);
  const netKobo = grossKobo - platformFeeKobo;
  return { grossKobo, platformFeeKobo, netKobo, feeBps };
}

export function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: kobo % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
