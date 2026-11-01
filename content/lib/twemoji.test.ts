import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkTwemoji, emojiChar } from "./twemoji.ts";

describe("twemoji.ts — V14", () => {
  it("aceita nomes canônicos de emoji RGI", () => {
    for (const n of [
      "1f34e",
      "2615",
      "1f9c0",
      "1f44d-1f3fb",
      "1f1e7-1f1f7",
      "1f9d1-200d-1f373",
      "1f3f3-fe0f-200d-1f308",
    ]) {
      assert.equal(checkTwemoji(n).ok, true, n);
    }
  });
  it("reinsere FE0F quando o Twemoji o removeu do nome (2764 → ❤️)", () => {
    const r = checkTwemoji("2764");
    assert.equal(r.ok, true);
    assert.equal(r.char, "\u2764\uFE0F");
    assert.equal(checkTwemoji("2600").char, "\u2600\uFE0F");
  });
  it("recusa fe0f no nome sem 200d", () => {
    assert.match(checkTwemoji("2764-fe0f").problem ?? "", /remove o fe0f/);
  });
  it("recusa zeros à esquerda e maiúsculas", () => {
    assert.match(checkTwemoji("02615").problem ?? "", /canônica/);
    assert.equal(checkTwemoji("1F34E").ok, false);
  });
  it("recusa sequência que não é RGI", () => {
    assert.equal(checkTwemoji("1f3f3-200d-1f308").ok, false); // ZWJ sem o fe0f exigido pelo RGI
    assert.equal(checkTwemoji("1f600-1f600").ok, false);
    assert.equal(checkTwemoji("0041").ok, false); // "A"
    assert.equal(checkTwemoji("ffff").ok, false);
  });
  it("com TWEMOJI_DIR confere a existência do <nome>.svg", () => {
    const dir = mkdtempSync(join(tmpdir(), "twemoji-"));
    try {
      writeFileSync(join(dir, "1f34e.svg"), "<svg/>");
      assert.equal(checkTwemoji("1f34e", dir).ok, true);
      assert.match(checkTwemoji("1f35e", dir).problem ?? "", /ausente/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("emojiChar para exibição", () => {
    assert.equal(emojiChar("1f34e"), "🍎");
    assert.equal(emojiChar(null), "—");
    assert.equal(emojiChar("zzzz"), "[zzzz]");
  });
});
