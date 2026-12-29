import { z } from "zod";

export const payoutOnboardingSchema = z.object({
  bankCode: z.string().trim().min(2, "Select a bank").max(20),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit NUBAN account number"),
});

export const creatorPricingSchema = z.object({
  subscriptionPriceKobo: z
    .number()
    .int()
    .min(10000, "Minimum subscription is ₦100")
    .max(100000000)
    .nullable(),
  tipsEnabled: z.boolean(),
  minTipKobo: z
    .number()
    .int()
    .min(10000, "Minimum tip is ₦100")
    .max(10000000),
});

export const tipSchema = z.object({
  creatorId: z.string().uuid(),
  amountKobo: z
    .number()
    .int()
    .min(10000, "Minimum tip is ₦100")
    .max(100000000),
});

export const subscribeSchema = z.object({
  creatorId: z.string().uuid(),
});

export const unlockSchema = z.object({
  postId: z.string().uuid(),
});

export const cancelSubscriptionSchema = z.object({
  creatorId: z.string().uuid(),
});
