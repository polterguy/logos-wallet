import { z } from 'zod';
import { formats, isServerUrl } from '@/core';

export const addEconomySchema = z.object({
  id: z.string().trim().toLowerCase().regex(formats.hash, 'An economy id is 64 characters, 0–9 and a–f'),
  server: z
    .string()
    .trim()
    .transform((s) => s.replace(/\/+$/, ''))
    .refine(isServerUrl, 'Enter the https address of its server'),
});
export type AddEconomyForm = z.infer<typeof addEconomySchema>;
