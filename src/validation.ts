// Runtime boundary schemas and parsers for persisted state and editor values.
import type { JSONContent } from "@tiptap/core";
import { z } from "zod/mini";
import { load } from "./storage.ts";

export const DRAFT_KEY = "linkedin-post-formatter:draft";
export const THEME_KEY = "linkedin-post-formatter:color-scheme";

export const ThemeSchema = z.enum(["light", "dark"]);
export type Theme = z.infer<typeof ThemeSchema>;
export type ColorScheme = Theme | "light dark";

export function parseTheme(raw: unknown): ColorScheme {
  const parsed = ThemeSchema.safeParse(raw);
  return parsed.success ? parsed.data : "light dark";
}

export const BooleanFlagSchema = z.enum(["true", "false"]);

export function parseBooleanFlag(raw: unknown): boolean | null {
  const parsed = BooleanFlagSchema.safeParse(raw);
  return parsed.success ? parsed.data === "true" : null;
}

export const HeadingLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);
export type HeadingLevel = z.infer<typeof HeadingLevelSchema>;

export function parseHeadingLevel(raw: unknown): HeadingLevel {
  const parsed = HeadingLevelSchema.safeParse(raw);
  return parsed.success ? parsed.data : 1;
}

export const FormatNameSchema = z.enum([
  "bold",
  "italic",
  "code",
  "h1",
  "h2",
  "bullets",
  "numbers",
  "codeBlock",
]);
export type FormatName = z.infer<typeof FormatNameSchema>;

const TipTapMarkSchema = z.object({
  type: z.string().check(z.minLength(1)),
  attrs: z.exactOptional(z.record(z.string(), z.unknown())),
});

const TipTapNodeSchema: z.ZodMiniType<JSONContent> = z.lazy(() =>
  z
    .object({
      type: z.exactOptional(z.string().check(z.minLength(1))),
      attrs: z.exactOptional(z.record(z.string(), z.unknown())),
      content: z.exactOptional(z.array(TipTapNodeSchema)),
      marks: z.exactOptional(z.array(TipTapMarkSchema)),
      text: z.exactOptional(z.string()),
    })
    .check(
      z.refine(
        (node) =>
          node.type !== "text" ||
          (typeof node.text === "string" && node.text.length > 0),
        { message: "Text nodes must have non-empty text" },
      ),
    ),
);

export const TipTapDocSchema = z.object({
  type: z.literal("doc"),
  attrs: z.exactOptional(z.record(z.string(), z.unknown())),
  content: z.exactOptional(z.array(TipTapNodeSchema)),
});

export type DraftContent =
  | { content: JSONContent; contentType: "json" }
  | { content: string; contentType: "markdown" };

// The draft is kept as the editor's JSON, which reloads exactly; Markdown
// would lose spaces at some style boundaries. A Markdown draft still loads.
export function loadDraft(fallback: string): DraftContent {
  const draft = load(DRAFT_KEY);
  if (draft === null) return { content: fallback, contentType: "markdown" };
  try {
    const parsed = TipTapDocSchema.safeParse(JSON.parse(draft));
    if (parsed.success) {
      return { content: parsed.data, contentType: "json" };
    }
  } catch {
    // Not JSON, so a Markdown draft.
  }
  return { content: draft, contentType: "markdown" };
}
