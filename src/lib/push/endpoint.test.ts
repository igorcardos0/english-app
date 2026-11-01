// @vitest-environment node
import { describe, expect, it } from "vitest";

import { isAllowedPushEndpoint, isValidAuthKey, isValidP256dh } from "./endpoint";
import { savePushSubscriptionSchema } from "./schema";

const P256DH = `B${"a".repeat(86)}`;
const AUTH = "abcdefghijklmnopqrstuv";

describe("push endpoint validator (SR-FE-21)", () => {
  it("accepts the real push services", () => {
    for (const url of [
      "https://fcm.googleapis.com/fcm/send/dXf0abc:APA91bH-xyz",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAAABk",
      "https://web.push.apple.com/QGh2Lm9U",
      "https://wns2-par02p.notify.windows.com/w/?token=BQYAAA",
    ]) {
      expect(isAllowedPushEndpoint(url), url).toBe(true);
    }
  });

  it("rejects SSRF shapes", () => {
    for (const url of [
      "http://fcm.googleapis.com/fcm/send/x",
      "https://127.0.0.1/x",
      "https://169.254.169.254/latest/meta-data",
      "https://[::1]/x",
      "https://localhost/x",
      "https://fcm.googleapis.com.evil.example/x",
      "https://evilfcm.googleapis.com/x",
      "https://push.apple.com/x", // sufixo sozinho não vale
      "https://evil.com/.push.apple.com/x",
      "https://user@fcm.googleapis.com/x",
      "https://user:pass@fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://fcm.googleapis.com:443/x", // porta no texto: o banco exige "https://<host>/"
      "https://fcm.googleapis.com/x#frag",
      "https://fcm.googleapis.com",
      "javascript:alert(1)",
      `https://fcm.googleapis.com/${"a".repeat(1000)}`,
      "",
      42,
    ]) {
      expect(isAllowedPushEndpoint(url), String(url)).toBe(false);
    }
  });

  it("validates key sizes (base64url, p256dh 87, auth 22)", () => {
    expect(isValidP256dh(P256DH)).toBe(true);
    expect(isValidP256dh(`${P256DH}=`)).toBe(false);
    expect(isValidP256dh("a".repeat(86))).toBe(false);
    expect(isValidAuthKey(AUTH)).toBe(true);
    expect(isValidAuthKey("abc+defghijklmnopqrstu")).toBe(false);
  });

  it("server schema is strict", () => {
    const ok = {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: P256DH, auth: AUTH },
    };
    expect(savePushSubscriptionSchema.safeParse(ok).success).toBe(true);
    expect(savePushSubscriptionSchema.safeParse({ ...ok, extra: 1 }).success).toBe(false);
    expect(
      savePushSubscriptionSchema.safeParse({ ...ok, endpoint: "https://127.0.0.1/x" }).success,
    ).toBe(false);
  });
});
