import { z } from 'zod';

/** Validation schema for public user registration (elevated roles are never accepted here). */
export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120, 'Name must be at most 120 characters.'),
  email: z.string().trim().toLowerCase().email('Valid email address is required.').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password must be at most 128 characters long.'),
});

/** Validation schema for email/password sign-in requests. */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email address is required.'),
  password: z.string().min(1, 'Password is required.'),
});

/** Validation schema for 1-click demo sign-in role selection (`user` or `admin`). */
export const demoLoginSchema = z
  .object({
    role: z.enum(['user', 'admin']).optional().default('user'),
  })
  .optional()
  .default({ role: 'user' });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DemoLoginInput = z.infer<typeof demoLoginSchema>;
