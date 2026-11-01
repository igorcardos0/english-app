import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmojiImage, emojiFromCode, isEmojiCode } from "./emoji-image";

const ROOT = process.cwd();
const EMOJI_DIR = path.join(ROOT, "public", "emoji");
const LEVELS_DIR = path.join(ROOT, "content", "levels");

/** Todos os valores de "emoji" (qualquer profundidade) dos pacotes de conteúdo. */
function contentEmojiCodes(): Set<string> {
  const codes = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(visit);
    else if (node && typeof node === "object") {
      for (const [key, value] of Object.entries(node)) {
        if (key === "emoji" && typeof value === "string") codes.add(value);
        else visit(value);
      }
    }
  };
  for (const file of readdirSync(LEVELS_DIR).filter((name) => name.endsWith(".json"))) {
    visit(JSON.parse(readFileSync(path.join(LEVELS_DIR, file), "utf8")));
  }
  return codes;
}

describe("public/emoji (Twemoji local)", () => {
  const codes = [...contentEmojiCodes()].sort();

  it("finds the emoji codes of content/levels/*.json", () => {
    expect(codes.length).toBeGreaterThan(300);
    for (const code of codes) expect(isEmojiCode(code), code).toBe(true);
  });

  it("has a local SVG for every emoji used by the content", () => {
    const missing = codes.filter((code) => !existsSync(path.join(EMOJI_DIR, `${code}.svg`)));
    expect(missing).toEqual([]);
  });

  it("ships only SVG files that start with <svg, plus the CC BY 4.0 license", () => {
    const files = readdirSync(EMOJI_DIR);
    expect(files).toContain("LICENSE.txt");
    expect(readFileSync(path.join(EMOJI_DIR, "LICENSE.txt"), "utf8")).toContain("CC-BY 4.0");
    for (const file of files.filter((name) => name !== "LICENSE.txt")) {
      expect(file).toMatch(/^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*\.svg$/);
      expect(readFileSync(path.join(EMOJI_DIR, file), "utf8").startsWith("<svg"), file).toBe(true);
    }
  });
});

describe("EmojiImage", () => {
  it("renders the local SVG with fixed width/height and the label as alt", () => {
    render(<EmojiImage code="1f34e" label="apple" size="lg" />);
    const img = screen.getByRole("img", { name: "apple" });
    expect(img).toHaveAttribute("src", "/emoji/1f34e.svg");
    expect(img).toHaveAttribute("width", "64");
    expect(img).toHaveAttribute("height", "64");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("uses an empty alt when decorative", () => {
    const { container } = render(<EmojiImage code="1f436" label="dog" decorative />);
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("renders nothing for null or an invalid code (no path injection)", () => {
    const { container, rerender } = render(<EmojiImage code={null} label="x" />);
    expect(container).toBeEmptyDOMElement();
    for (const bad of ["../logo", "1F34E", "1f34e.svg", "zz12", "1f3", ""]) {
      rerender(<EmojiImage code={bad} label="x" />);
      expect(container, bad).toBeEmptyDOMElement();
    }
  });

  it("falls back to the native emoji with role=img and the same label on load error", () => {
    render(<EmojiImage code="1f468-200d-1f373" label="cook" size="sm" />);
    fireEvent.error(screen.getByRole("img", { name: "cook" }));
    const fallback = screen.getByRole("img", { name: "cook" });
    expect(fallback.tagName).toBe("SPAN");
    expect(fallback).toHaveTextContent("\u{1F468}‍\u{1F373}");
    expect(fallback).toHaveClass("size-icon-sm");
  });

  it("converts sequences to the native emoji", () => {
    expect(emojiFromCode("1f1e7-1f1f7")).toBe("\u{1F1E7}\u{1F1F7}");
    expect(emojiFromCode("2764")).toBe("❤");
  });
});
