import { z } from "zod";

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Write a comment").max(1000, "Max 1000 characters"),
  parentId: z.string().uuid().nullable().optional(),
});

export const commentIdSchema = z.string().uuid();

export const feedQuerySchema = z.object({
  tab: z.enum(["following", "discover"]).default("following"),
  cursor: z.string().max(200).optional(),
  category: z.string().trim().max(40).optional(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
