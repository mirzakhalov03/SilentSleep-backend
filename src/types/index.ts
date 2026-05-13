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
