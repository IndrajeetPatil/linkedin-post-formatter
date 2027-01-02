// Messages between the page and the converter worker.
import { z } from "zod/mini";

const RequestIdSchema = z.int().check(z.positive());

export const UnstyledWordsSchema = z.readonly(z.array(z.string()));

export const ConvertRequestSchema = z.readonly(
  z.strictObject({
    id: RequestIdSchema,
    markdown: z.string(),
    preserveLinks: z.boolean(),
    monospaceCode: z.boolean(),
  }),
);

export const ConvertSuccessSchema = z.readonly(
  z.strictObject({
    id: RequestIdSchema,
    text: z.string(),
    // `unstyled` lists the styled words with letters Unicode cannot style.
    unstyled: UnstyledWordsSchema,
  }),
);

export const ConvertErrorSchema = z.readonly(
  z.strictObject({
    id: RequestIdSchema,
    error: z.string(),
  }),
);

export const ConvertResponseSchema = z.union([
  ConvertSuccessSchema,
  ConvertErrorSchema,
]);

export type ConvertRequest = z.infer<typeof ConvertRequestSchema>;
export type ConvertResponse = z.infer<typeof ConvertResponseSchema>;
