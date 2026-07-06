import { z } from "zod";

export const roleValidation = () =>
  z.object({
    roleName: z.string().min(1),
    permissionsId: z
      .array(z.number().int().positive())
      .min(1)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "permissionsId must not contain duplicate values",
      }),
  });
