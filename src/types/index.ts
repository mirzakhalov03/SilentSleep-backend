import { z } from 'zod';
import { Request } from 'express';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export interface JwtPayload {
  adminId: string;
  email: string;
}

export interface AuthRequest extends Request {
  admin?: JwtPayload;
}

// ─── Image ───────────────────────────────────────────────────────────────────

export const imageSchema = z.object({
  url: z.string().url('Invalid image URL'),
  alt: z.string().optional(),
  caption: z.string().optional(),
});
export type ImageInput = z.infer<typeof imageSchema>;

// ─── Category ─────────────────────────────────────────────────────────────────

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  description: z.string().optional(),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.partial();
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

// ─── Post ─────────────────────────────────────────────────────────────────────

export const createPostSchema = z.object({
  title: z.string().min(1, 'Title is required').trim(),
  excerpt: z.string().min(1, 'Excerpt is required'),
  content: z.string().min(1, 'Content is required'),
  readTimeMinutes: z.number().int().min(1, 'Read time must be at least 1 minute'),
  category: z.string().min(1, 'Category is required'),
  coverImage: imageSchema.optional(),
  images: z.array(imageSchema).default([]),
  tags: z.array(z.string()).default([]),
  status: z.enum(['draft', 'published']).default('draft'),
  featuredAt: z.string().datetime().nullable().optional(),
});
export type CreatePostInput = z.infer<typeof createPostSchema>;

export const updatePostSchema = createPostSchema.partial();
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
