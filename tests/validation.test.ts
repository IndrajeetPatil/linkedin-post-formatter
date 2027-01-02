import { beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  DRAFT_KEY,
  FormatNameSchema,
  loadDraft,
  parseBooleanFlag,
  parseHeadingLevel,
  parseTheme,
  TipTapDocSchema,
} from "../src/validation.ts";

describe("loadDraft", () => {
  const store = new Map<string, string>();
  const fallback = "# Sample post";

  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
    });
  });

  test("returns fallback markdown when no draft is stored", () => {
    expect(loadDraft(fallback)).toEqual({
      content: fallback,
      contentType: "markdown",
    });
  });

  test("parses a valid TipTap JSON document", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Title" }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello",
              marks: [{ type: "bold" }],
            },
          ],
        },
      ],
    };
    store.set(DRAFT_KEY, JSON.stringify(doc));
    expect(loadDraft(fallback)).toEqual({
      content: doc,
      contentType: "json",
    });
  });

  test("parses an empty TipTap doc without content", () => {
    const doc = { type: "doc" };
    store.set(DRAFT_KEY, JSON.stringify(doc));
    expect(loadDraft(fallback)).toEqual({
      content: doc,
      contentType: "json",
    });
  });

  test.each([
    ["invalid content field", JSON.stringify({ type: "doc", content: "bad" })],
    [
      "invalid child node type",
      JSON.stringify({ type: "doc", content: [{ type: 123 }] }),
    ],
    [
      "text node missing text",
      JSON.stringify({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text" }] }],
      }),
    ],
    [
      "empty text node",
      JSON.stringify({
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }],
      }),
    ],
    [
      "invalid mark",
      JSON.stringify({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "hi", marks: [{ type: 1 }] }],
          },
        ],
      }),
    ],
    ["non-doc JSON object", JSON.stringify({ type: "paragraph" })],
    ["JSON primitive", JSON.stringify(123)],
    ["markdown string", "Hello **world**"],
  ])("falls back safely to markdown for %s", (_label, stored) => {
    store.set(DRAFT_KEY, stored);
    expect(loadDraft(fallback)).toEqual({
      content: stored,
      contentType: "markdown",
    });
  });

  test("validates TipTapDocSchema directly", () => {
    expect(
      TipTapDocSchema.safeParse({ type: "doc", content: [] }).success,
    ).toBe(true);
    expect(TipTapDocSchema.safeParse({ type: "other" }).success).toBe(false);
  });
});

describe("parseTheme", () => {
  test("accepts light and dark themes", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
  });

  test.each([null, undefined, "", "system", "sepia", 42])(
    "defaults invalid theme %s to light dark",
    (raw) => {
      expect(parseTheme(raw)).toBe("light dark");
    },
  );
});

describe("parseBooleanFlag", () => {
  test("parses stored string booleans", () => {
    expect(parseBooleanFlag("true")).toBe(true);
    expect(parseBooleanFlag("false")).toBe(false);
  });

  test.each([null, undefined, "", "yes", "1", true, false])(
    "returns null for invalid flag %s",
    (raw) => {
      expect(parseBooleanFlag(raw)).toBeNull();
    },
  );
});

describe("parseHeadingLevel", () => {
  test("accepts levels 1, 2, and 3", () => {
    expect(parseHeadingLevel(1)).toBe(1);
    expect(parseHeadingLevel(2)).toBe(2);
    expect(parseHeadingLevel(3)).toBe(3);
  });

  test.each([0, 4, 1.5, "1", null, undefined])(
    "defaults invalid heading level %s to 1",
    (raw) => {
      expect(parseHeadingLevel(raw)).toBe(1);
    },
  );
});

describe("FormatNameSchema", () => {
  test("accepts all supported toolbar formats and rejects unknown ones", () => {
    for (const format of [
      "bold",
      "italic",
      "code",
      "h1",
      "h2",
      "bullets",
      "numbers",
      "codeBlock",
    ]) {
      expect(FormatNameSchema.parse(format)).toBe(format);
    }
    expect(FormatNameSchema.safeParse("strike").success).toBe(false);
    expect(FormatNameSchema.safeParse(undefined).success).toBe(false);
  });
});
