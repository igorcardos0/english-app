import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SERVICE_WORKER_URL } from "@/components/pwa/service-worker-register";

import {
  getCurrentSubscription,
  getPushEnvironment,
  isIosDevice,
  isStandaloneDisplay,
  subscribeThisDevice,
  toSubscriptionPayload,
  unsubscribeThisDevice,
  vapidKeyToBytes,
  withTimeout,
} from "./client";

const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36";
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const IPAD_DESKTOP_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";
// Chave VAPID pública fictícia (65 bytes) em base64url sem padding.
const VAPID =
  "BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA-78";

const defined: { target: object; key: string }[] = [];
function define(target: object, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, configurable: true, writable: true });
  defined.push({ target, key });
}

function fakeSubscription(json: Partial<PushSubscriptionJSON> = {}) {
  return {
    endpoint: ENDPOINT,
    toJSON: () => ({
      endpoint: ENDPOINT,
      keys: { p256dh: "P".repeat(87), auth: "A".repeat(22) },
      ...json,
    }),
    unsubscribe: vi.fn(async () => true),
  };
}

type Sub = ReturnType<typeof fakeSubscription>;

function setupBrowser(options: {
  ua?: string;
  touchPoints?: number;
  standalone?: boolean;
  displayStandalone?: boolean;
  permission?: NotificationPermission;
  requestPermission?: () => Promise<NotificationPermission>;
  registration?: {
    existing: boolean;
    subscription: Sub | null;
    subscribe?: () => Promise<Sub>;
  } | null;
  push?: boolean;
}) {
  define(navigator, "userAgent", options.ua ?? ANDROID_UA);
  define(navigator, "maxTouchPoints", options.touchPoints ?? 0);
  if (options.standalone !== undefined) define(navigator, "standalone", options.standalone);
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: options.displayStandalone === true })),
  );
  const subscribe = vi.fn(options.registration?.subscribe ?? (async () => fakeSubscription()));
  const registration = {
    pushManager: {
      getSubscription: vi.fn(async () => options.registration?.subscription ?? null),
      subscribe,
    },
  };
  const serviceWorker = {
    getRegistration: vi.fn(async () => (options.registration?.existing ? registration : undefined)),
    register: vi.fn(async () => registration),
    ready: Promise.resolve(registration),
  };
  if (options.push !== false) {
    define(navigator, "serviceWorker", serviceWorker);
    define(window, "PushManager", function PushManager() {});
    define(window, "Notification", {
      permission: options.permission ?? "default",
      requestPermission: vi.fn(
        options.requestPermission ?? (async () => "granted" as NotificationPermission),
      ),
    });
  }
  return { serviceWorker, registration, subscribe };
}

beforeEach(() => {
  defined.length = 0;
});

afterEach(() => {
  for (const { target, key } of defined.reverse()) delete (target as Record<string, unknown>)[key];
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("getPushEnvironment (never asks for permission — SR-FE-22)", () => {
  it("is ready on a supported browser with a key", () => {
    const env = setupBrowser({});
    expect(getPushEnvironment(VAPID)).toBe("ready");
    expect(
      (window as unknown as { Notification: { requestPermission: () => void } }).Notification
        .requestPermission,
    ).not.toHaveBeenCalled();
    expect(env.serviceWorker.register).not.toHaveBeenCalled();
  });

  it("asks iPhone/iPad users to install the PWA first (also iPadOS with a desktop UA)", () => {
    setupBrowser({ ua: IPHONE_UA });
    expect(isIosDevice()).toBe(true);
    expect(getPushEnvironment(VAPID)).toBe("ios-needs-install");
    setupBrowser({ ua: IPAD_DESKTOP_UA, touchPoints: 5 });
    expect(getPushEnvironment(VAPID)).toBe("ios-needs-install");
    setupBrowser({ ua: IPAD_DESKTOP_UA, touchPoints: 0 });
    expect(isIosDevice()).toBe(false);
  });

  it("accepts an installed iOS PWA (navigator.standalone or display-mode)", () => {
    setupBrowser({ ua: IPHONE_UA, standalone: true });
    expect(isStandaloneDisplay()).toBe(true);
    expect(getPushEnvironment(VAPID)).toBe("ready");
    setupBrowser({ ua: IPHONE_UA, displayStandalone: true });
    expect(getPushEnvironment(VAPID)).toBe("ready");
  });

  it("reports unsupported, no-key and denied", () => {
    setupBrowser({ push: false });
    expect(getPushEnvironment(VAPID)).toBe("unsupported");
    setupBrowser({});
    expect(getPushEnvironment(undefined)).toBe("no-key");
    expect(getPushEnvironment("")).toBe("no-key");
    setupBrowser({ permission: "denied" });
    expect(getPushEnvironment(VAPID)).toBe("denied");
  });
});

describe("vapidKeyToBytes and withTimeout", () => {
  it("decodes base64url (with - and _) without padding", () => {
    const bytes = vapidKeyToBytes(VAPID);
    expect(bytes).toHaveLength(65);
    expect(bytes[0]).toBe(0x04);
    expect(bytes[63]).toBe(0xfb);
    expect(bytes[64]).toBe(0xbf);
    expect([...vapidKeyToBytes("AQID")]).toEqual([1, 2, 3]);
  });

  it("resolves, rejects with an Error, and times out", async () => {
    await expect(withTimeout(Promise.resolve(7), 100)).resolves.toBe(7);
    await expect(withTimeout(Promise.reject(new Error("boom")), 100)).rejects.toThrow("boom");
    await expect(withTimeout(Promise.reject("not an error"), 100)).rejects.toThrow("push error");
    vi.useFakeTimers();
    const pending = withTimeout(new Promise<never>(() => {}), 3000);
    const assertion = expect(pending).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(3000);
    await assertion;
  });
});

describe("subscribeThisDevice", () => {
  it("asks permission, registers the service worker when missing and subscribes with the VAPID key", async () => {
    const env = setupBrowser({ registration: { existing: false, subscription: null } });
    const outcome = await subscribeThisDevice(VAPID);
    expect(outcome).toMatchObject({
      kind: "subscribed",
      payload: {
        endpoint: ENDPOINT,
        keys: { p256dh: "P".repeat(87), auth: "A".repeat(22) },
        userAgent: ANDROID_UA,
      },
    });
    expect(env.serviceWorker.register).toHaveBeenCalledWith(SERVICE_WORKER_URL, {
      scope: "/",
      updateViaCache: "none",
    });
    const options = env.subscribe.mock.calls[0] as unknown as [
      { userVisibleOnly: boolean; applicationServerKey: Uint8Array },
    ];
    expect(options[0].userVisibleOnly).toBe(true);
    expect(options[0].applicationServerKey).toHaveLength(65);
  });

  it("reuses an existing subscription without subscribing again", async () => {
    const existing = fakeSubscription();
    const env = setupBrowser({ registration: { existing: true, subscription: existing } });
    await expect(subscribeThisDevice(VAPID)).resolves.toMatchObject({
      kind: "subscribed",
      subscription: existing,
    });
    expect(env.subscribe).not.toHaveBeenCalled();
    expect(env.serviceWorker.register).not.toHaveBeenCalled();
  });

  it("maps denied and dismissed permission, and permission errors", async () => {
    setupBrowser({ requestPermission: async () => "denied" });
    await expect(subscribeThisDevice(VAPID)).resolves.toEqual({ kind: "denied" });
    setupBrowser({ requestPermission: async () => "default" });
    await expect(subscribeThisDevice(VAPID)).resolves.toEqual({ kind: "dismissed" });
    setupBrowser({
      requestPermission: async () => {
        throw new Error("not allowed");
      },
    });
    await expect(subscribeThisDevice(VAPID)).resolves.toEqual({ kind: "failed" });
    setupBrowser({ push: false });
    await expect(subscribeThisDevice(VAPID)).resolves.toEqual({ kind: "failed" });
  });

  it("unsubscribes and fails when the subscription has no keys", async () => {
    const broken = fakeSubscription({ keys: undefined });
    setupBrowser({ registration: { existing: true, subscription: broken } });
    await expect(subscribeThisDevice(VAPID)).resolves.toEqual({ kind: "failed" });
    expect(broken.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("fails when the push service rejects", async () => {
    setupBrowser({
      registration: {
        existing: true,
        subscription: null,
        subscribe: async () => {
          throw new DOMException("AbortError");
        },
      },
    });
    await expect(subscribeThisDevice(VAPID)).resolves.toEqual({ kind: "failed" });
  });
});

describe("current subscription and unsubscribe", () => {
  it("returns null without push APIs or without a registration", async () => {
    setupBrowser({ push: false });
    await expect(getCurrentSubscription()).resolves.toBeNull();
    setupBrowser({ registration: null });
    await expect(getCurrentSubscription()).resolves.toBeNull();
  });

  it("unsubscribes and returns the endpoint to delete the DB row", async () => {
    const sub = fakeSubscription();
    setupBrowser({ registration: { existing: true, subscription: sub } });
    await expect(unsubscribeThisDevice()).resolves.toBe(ENDPOINT);
    expect(sub.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("returns the endpoint even if the browser fails to unsubscribe, and null when nothing exists", async () => {
    const sub = fakeSubscription();
    sub.unsubscribe.mockRejectedValue(new Error("x"));
    setupBrowser({ registration: { existing: true, subscription: sub } });
    await expect(unsubscribeThisDevice()).resolves.toBe(ENDPOINT);
    setupBrowser({ registration: { existing: true, subscription: null } });
    await expect(unsubscribeThisDevice()).resolves.toBeNull();
  });

  it("never throws: a browser that does not answer in time gives null", async () => {
    setupBrowser({});
    (
      navigator as unknown as { serviceWorker: { getRegistration: () => Promise<never> } }
    ).serviceWorker.getRegistration = () => new Promise<never>(() => {});
    vi.useFakeTimers();
    const pending = unsubscribeThisDevice(50);
    await vi.advanceTimersByTimeAsync(50);
    await expect(pending).resolves.toBeNull();
  });

  it("toSubscriptionPayload requires endpoint and both keys", () => {
    setupBrowser({});
    expect(
      toSubscriptionPayload(fakeSubscription({ endpoint: "" }) as unknown as PushSubscription),
    ).toBeNull();
    expect(
      toSubscriptionPayload(
        fakeSubscription({ keys: { p256dh: "x" } as never }) as unknown as PushSubscription,
      ),
    ).toBeNull();
  });
});
