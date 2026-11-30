import { describe, expect, it } from "vitest";
import { linkKey, parseReelImport, resolveVariant, type VariantRef } from "./import";

const variants: VariantRef[] = [
  { id: 10, name: "Guitar", modelName: "Nova" },
  { id: 11, name: "Cosplay", modelName: "Nova" },
  { id: 20, name: "Guitar", modelName: "Ana" },
];

describe("resolveVariant", () => {
  it("treats blank and Any as any account", () => {
    expect(resolveVariant("", variants)).toBeNull();
    expect(resolveVariant("Any", variants)).toBeNull();
    expect(resolveVariant("non-specified", variants)).toBeNull();
  });
  it("matches model + variant in several spellings", () => {
    expect(resolveVariant("Nova Guitar", variants)).toBe(10);
    expect(resolveVariant("nova · guitar", variants)).toBe(10);
    expect(resolveVariant("Ana - Guitar", variants)).toBe(20);
  });
  it("matches a bare variant name only when unique", () => {
    expect(resolveVariant("Cosplay", variants)).toBe(11);
    expect(resolveVariant("Guitar", variants)).toBeUndefined();
  });
  it("matches a model name when the model has one variant", () => {
    expect(resolveVariant("Ana", variants)).toBe(20);
    expect(resolveVariant("Nova", variants)).toBeUndefined();
  });
});

describe("linkKey", () => {
  it("treats spellings of the same Instagram reel as one", () => {
    const k = linkKey("https://www.instagram.com/reel/DAbc12/");
    expect(linkKey("http://instagram.com/reel/DAbc12")).toBe(k);
    expect(linkKey("https://www.instagram.com/reel/DAbc12/?igsh=xyz")).toBe(k);
    expect(linkKey("https://www.instagram.com/p/DAbc12/")).toBe(k);
    expect(linkKey("https://www.instagram.com/someone/reel/DAbc12/")).toBe(k);
  });
  it("keeps different reels apart (codes are case-sensitive)", () => {
    expect(linkKey("https://www.instagram.com/reel/DAbc12/")).not.toBe(linkKey("https://www.instagram.com/reel/dabc12/"));
    expect(linkKey("https://www.tiktok.com/@x/video/1")).not.toBe(linkKey("https://www.tiktok.com/@x/video/2"));
  });
});

describe("parseReelImport", () => {
  it("parses links, tags and titles, skipping a header", () => {
    const text = [
      "link,variant,title",
      "https://www.instagram.com/reel/abc/,Nova Guitar,Strum trend",
      "https://www.tiktok.com/@x/video/1\tAny",
      '"https://instagram.com/reel/q/","Cosplay","Title, with comma"',
      "",
    ].join("\n");
    const { reels, errors } = parseReelImport(text, variants);
    expect(errors).toEqual([]);
    expect(reels).toEqual([
      { referenceLink: "https://www.instagram.com/reel/abc/", variantId: 10, title: "Strum trend" },
      { referenceLink: "https://www.tiktok.com/@x/video/1", variantId: null, title: null },
      { referenceLink: "https://instagram.com/reel/q/", variantId: 11, title: "Title, with comma" },
    ]);
  });
  it("reports bad lines", () => {
    const { reels, errors } = parseReelImport(
      "https://a.com/1,Nope\nnot a link\nhttps://a.com/2",
      variants,
    );
    expect(reels).toHaveLength(1);
    expect(errors).toHaveLength(2);
  });
});
