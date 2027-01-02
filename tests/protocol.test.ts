import { describe, expect, test } from "vite-plus/test";
import {
  ConvertErrorSchema,
  ConvertRequestSchema,
  ConvertResponseSchema,
  ConvertSuccessSchema,
  UnstyledWordsSchema,
} from "../src/protocol.ts";

describe("ConvertRequestSchema", () => {
  const validRequest = {
    id: 1,
    markdown: "**Hello**",
    preserveLinks: false,
    monospaceCode: true,
  };

  test("accepts a valid request", () => {
    expect(ConvertRequestSchema.parse(validRequest)).toEqual(validRequest);
  });

  test.each([0, -1, 1.5, "1", null, undefined])(
    "rejects invalid request id: %s",
    (id) => {
      expect(
        ConvertRequestSchema.safeParse({ ...validRequest, id }).success,
      ).toBe(false);
    },
  );

  test("rejects extra keys on strict request payload", () => {
    expect(
      ConvertRequestSchema.safeParse({ ...validRequest, extra: "unexpected" })
        .success,
    ).toBe(false);
  });

  test("rejects missing or wrong-typed fields", () => {
    expect(
      ConvertRequestSchema.safeParse({
        id: 1,
        markdown: 42,
        preserveLinks: false,
        monospaceCode: true,
      }).success,
    ).toBe(false);
    expect(ConvertRequestSchema.safeParse({ id: 1 }).success).toBe(false);
  });
});

describe("ConvertResponseSchema", () => {
  test("accepts a valid success response", () => {
    const reply = { id: 1, text: "𝗛𝗲𝗹𝗹𝗼", unstyled: ["देवनागरी"] };
    expect(ConvertResponseSchema.parse(reply)).toEqual(reply);
    expect(ConvertSuccessSchema.safeParse(reply).success).toBe(true);
  });

  test("accepts a valid error response", () => {
    const reply = { id: 2, error: "Pyodide failed" };
    expect(ConvertResponseSchema.parse(reply)).toEqual(reply);
    expect(ConvertErrorSchema.safeParse(reply).success).toBe(true);
  });

  test("rejects extra keys on success or error response", () => {
    expect(
      ConvertResponseSchema.safeParse({
        id: 1,
        text: "ok",
        unstyled: [],
        extra: true,
      }).success,
    ).toBe(false);
    expect(
      ConvertResponseSchema.safeParse({
        id: 1,
        error: "boom",
        extra: true,
      }).success,
    ).toBe(false);
  });

  test("rejects mixed success and error keys", () => {
    expect(
      ConvertResponseSchema.safeParse({
        id: 1,
        text: "ok",
        unstyled: [],
        error: "boom",
      }).success,
    ).toBe(false);
  });

  test("rejects invalid id, non-string unstyled entries, and primitives", () => {
    expect(
      ConvertResponseSchema.safeParse({
        id: 0,
        text: "ok",
        unstyled: [],
      }).success,
    ).toBe(false);
    expect(
      ConvertResponseSchema.safeParse({
        id: 1,
        text: "ok",
        unstyled: [123],
      }).success,
    ).toBe(false);
    expect(ConvertResponseSchema.safeParse("not-an-object").success).toBe(
      false,
    );
  });
});

describe("UnstyledWordsSchema", () => {
  test("validates arrays of strings from Pyodide", () => {
    expect(UnstyledWordsSchema.parse(["देवनागरी", "日本語"])).toEqual([
      "देवनागरी",
      "日本語",
    ]);
    expect(UnstyledWordsSchema.safeParse(["ok", 42]).success).toBe(false);
    expect(UnstyledWordsSchema.safeParse("not-an-array").success).toBe(false);
  });
});
