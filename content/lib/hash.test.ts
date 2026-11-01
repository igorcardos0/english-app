import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canonicalJson, itemHash, packageSha256, sha256Hex } from "./hash.ts";

describe("hash.ts", () => {
  it("JSON canônico: chaves ordenadas recursivamente, sem espaços, arrays na ordem", () => {
    assert.equal(
      canonicalJson({ b: 1, a: { d: [3, { z: 0, y: "é" }], c: null } }),
      '{"a":{"c":null,"d":[3,{"y":"é","z":0}]},"b":1}',
    );
  });
  it("hash de item não depende da ordem das chaves", () => {
    assert.equal(itemHash({ en: "apple", pt: "maçã" }), itemHash({ pt: "maçã", en: "apple" }));
    assert.notEqual(itemHash({ en: "apple", pt: "maçã" }), itemHash({ en: "apple", pt: "maca" }));
  });
  it("package_sha256 = sha256 da concatenação em ordem de nome de arquivo", () => {
    const a = { name: "l1.json", data: { x: 1 } };
    const b = { name: "l2.json", data: { y: 2 } };
    assert.equal(packageSha256([b, a]), packageSha256([a, b]));
    assert.equal(packageSha256([a, b]), sha256Hex('{"x":1}{"y":2}'));
  });
  it("sha256Hex conhecido", () => {
    assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});
