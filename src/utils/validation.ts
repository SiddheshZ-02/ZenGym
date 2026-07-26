import { z } from "zod";

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "123456",
  "12345678",
  "123456789",
  "qwerty",
  "abc123",
  "letmein",
  "welcome",
  "monkey",
  "dragon",
  "master",
  "iloveyou",
  "admin",
  "login",
  "princess",
  "sunshine",
  "zengym",
  "zen123",
]);

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Please enter a valid email address")
  .max(254, "Email is too long");

export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128, "Password is too long")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/\d/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character")
  .refine(
    (val) => !COMMON_PASSWORDS.has(val.toLowerCase()),
    "This password is too common. Please choose a different one.",
  );

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(
    /^[A-Za-z0-9_]+$/,
    "Username can only contain letters, numbers, and underscores",
  )
  .refine(
    (val) => !val.startsWith("_") && !val.endsWith("_"),
    "Username cannot start or end with an underscore",
  );

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const signUpSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  username: usernameSchema,
  avatar_url: z.string().url("Invalid avatar URL").nullable().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type EmailInput = z.infer<typeof emailSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
export type UsernameInput = z.infer<typeof usernameSchema>;

export function validateEmail(email: string): {
  valid: boolean;
  message?: string;
} {
  const result = emailSchema.safeParse(email);
  if (result.success) return { valid: true };
  return { valid: false, message: result.error.issues[0]?.message };
}

export function validateLoginFields(
  email: string,
  password: string,
): { valid: boolean; message?: string } {
  const result = loginSchema.safeParse({ email, password });
  if (result.success) return { valid: true };
  return { valid: false, message: result.error.issues[0]?.message };
}

export function validateSignUpFields(
  email: string,
  password: string,
  confirmPassword: string,
): { valid: boolean; message?: string } {
  const result = signUpSchema.safeParse({ email, password, confirmPassword });
  if (result.success) return { valid: true };
  return { valid: false, message: result.error.issues[0]?.message };
}

export function validateUsername(username: string): {
  valid: boolean;
  message?: string;
} {
  const result = usernameSchema.safeParse(username);
  if (result.success) return { valid: true };
  return { valid: false, message: result.error.issues[0]?.message };
}
