import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email({ message: "Please enter a full email address, like name@example.com." }),
  password: z.string().min(6, { message: "Password must be at least 6 characters" }),
});

export const signupSchema = z.object({
  email: z.string().email({ message: "Please enter a full email address, like name@example.com." }),
  password: z.string()
    .min(6, { message: "Password must be at least 6 characters" })
    .max(100, { message: "Password is too long" }),
  fullName: z.string()
    .min(2, { message: "Full name must be at least 2 characters" })
    .max(100, { message: "Full name is too long" }),
});