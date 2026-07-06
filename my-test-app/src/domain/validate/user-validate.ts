import { z } from "zod";

const profileValidation = z.object({
  fullName: z.string().min(1),
  department: z.string().min(1),
  title: z.string().min(1),
  phoneNumber: z.optional(z.string().nullable()),
  note: z.optional(z.string().nullable()),
});

const passwordValidation = z
  .string()
  .min(6)
  .regex(/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).+$/, {
    message:
      "Password at least contain one uppercase, number, and one special character",
  });

const emailValidation = z.optional(z.string().email().nullable());

export const userAuthenticateValidation = () => {
  return z
    .object({
      identity: z.optional(z.string()),
      email: z.optional(z.string().email()),
      username: z.optional(z.string()),
      password: z.string().min(1),
      rememberMe: z.optional(z.string()),
    })
    .refine((payload) => payload.identity || payload.email || payload.username, {
      message: "identity, email, or username is required",
    });
};

export const userValidation = () => {
  return z.object({
    username: z.string().min(6),
    password: passwordValidation,
    email: emailValidation,
    profile: z.optional(profileValidation),
    roleIds: z.optional(
      z
        .array(z.number().int().positive())
        .refine((ids) => new Set(ids).size === ids.length, {
          message: "roleIds must not contain duplicate values",
        })
    ),
  });
};

export const userUpdateValidation = () => {
  return z.object({
    username: z.string().min(6),
    password: z.optional(passwordValidation),
    email: emailValidation,
    profile: z.optional(profileValidation),
  });
};
