import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApi } from "./app.ts";
import { TEST_ACCOUNT_PASSWORD } from "./auth.ts";

let server: Server;
let base: string;

beforeEach(async () => {
  server = createServer(await createApi());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => new Promise<void>((resolve) => server.close(() => resolve())));

const delivery = { street: "245 Valencia St", apartment: "", city: "San Francisco", zip: "94110", slot: "Today, 6–7 PM", payment: "Apple Pay" };

const cookiesOf = (response: Response) => response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

async function call(path: string, cookie = "", init: RequestInit = {}) {
  const response = await fetch(`${base}${path}`, { ...init, headers: { cookie, "content-type": "application/json", origin: base } });
  return { status: response.status, body: await response.json().catch(() => null), cookie: cookiesOf(response) };
}

// better-auth's own email and password sign-in, as the sign-in form calls it.
const signIn = (email: string, password = TEST_ACCOUNT_PASSWORD) =>
  call("/api/auth/sign-in/email", "", { method: "POST", body: JSON.stringify({ email, password }) });

const post = (body: unknown, cookie: string) => call("/api/orders", cookie, { method: "POST", body: JSON.stringify(body) });

// A raw request, so the test can set Host and read the redirect instead of following it.
function bootstrap(path: string, host = "127.0.0.1") {
  return new Promise<{ status: number; location?: string; cookie: string }>((resolve, reject) => {
    request({ host: "127.0.0.1", port: new URL(base).port, path, headers: { host } }, (res) => {
      res.resume();
      const cookie = (res.headers["set-cookie"] ?? []).map((c) => c.split(";")[0]).join("; ");
      resolve({ status: res.statusCode ?? 0, location: res.headers.location, cookie });
    })
      .on("error", reject)
      .end();
  });
}

describe("POST /api/orders", () => {
  it("refuses a shopper who is not signed in", async () => {
    const { status, body } = await post({ lines: [{ productId: "bananas", quantity: 1 }], promoCode: null, delivery }, "");
    expect([status, body.error.code]).toEqual([401, "not_signed_in"]);
  });

  it("prices the order itself, ignoring totals the browser sends", async () => {
    const { cookie } = await signIn("sam@basket.test");
    // Coffee $11.49 × 2 + Bananas $1.99 × 2 = $26.96: SAVE5 applies, delivery is $2.99.
    const { status, body } = await post(
      { lines: [{ productId: "coffee", quantity: 2 }, { productId: "bananas", quantity: 2 }], promoCode: "save5", delivery, totals: { totalCents: 1 } },
      cookie,
    );
    expect(status).toBe(201);
    expect(body.number).toMatch(/^BK-\d{6}$/);
    expect(body.totals).toMatchObject({ subtotalCents: 2696, deliveryFeeCents: 299, discountCents: 500, totalCents: 2495 });
    expect(body.lines).toEqual([
      { name: "Whole bean coffee", unit: "12 oz", quantity: 2, lineCents: 2298 },
      { name: "Bananas", unit: "1 bunch, about 5", quantity: 2, lineCents: 398 },
    ]);
  });

  it("gives no SAVE5 discount one cent under the minimum", async () => {
    const { cookie } = await signIn("sam@basket.test");
    // Coffee $11.49 × 2 + Bananas $1.99 = $24.97.
    const { body } = await post({ lines: [{ productId: "coffee", quantity: 2 }, { productId: "bananas", quantity: 1 }], promoCode: "SAVE5", delivery }, cookie);
    expect(body.totals).toMatchObject({ subtotalCents: 2497, discountCents: 0, totalCents: 2796 });
  });

  it("refuses an out-of-stock item, quantities outside 1 to 20 and an invalid ZIP code", async () => {
    const { cookie } = await signIn("sam@basket.test");
    const soldOut = await post({ lines: [{ productId: "bananas", quantity: 1 }, { productId: "avocados", quantity: 1 }], promoCode: null, delivery }, cookie);
    expect([soldOut.status, soldOut.body.error]).toEqual([409, { code: "out_of_stock", message: "Hass avocados is out of stock." }]);
    for (const quantity of [0, 21, 1.5]) {
      const { status, body } = await post({ lines: [{ productId: "bananas", quantity }], promoCode: null, delivery }, cookie);
      expect([status, body.error.code]).toEqual([400, "invalid_quantity"]);
    }
    const { status, body } = await post({ lines: [{ productId: "bananas", quantity: 20 }], promoCode: null, delivery: { ...delivery, zip: "9411" } }, cookie);
    expect([status, body.error.message]).toEqual([400, "Enter a 5-digit ZIP code."]);
  });
});

describe("sign-in", () => {
  it("signs in with the right password only, and the session carries the saved address", async () => {
    const wrong = await signIn("maya@basket.test", "password12345");
    expect(wrong.status).toBe(401);
    expect((await call("/api/session", wrong.cookie)).body.account).toBeNull();

    const right = await signIn("maya@basket.test");
    expect(right.status).toBe(200);
    const { account } = (await call("/api/session", right.cookie)).body;
    expect(account).toMatchObject({ email: "maya@basket.test", name: "Maya Chen", address: { zip: "94110" } });
  });

  it("lets a new shopper create an account, which starts with no address and no orders", async () => {
    const up = await call("/api/auth/sign-up/email", "", {
      method: "POST",
      body: JSON.stringify({ email: "ana@example.com", password: "a-long-password", name: "Ana" }),
    });
    expect(up.status).toBe(200);
    expect((await call("/api/session", up.cookie)).body.account).toEqual({ email: "ana@example.com", name: "Ana", address: null });
    expect((await call("/api/orders", up.cookie)).body.orders).toEqual([]);
  });

  it("ends the session on sign-out, so the old cookie no longer works", async () => {
    const { cookie } = await signIn("maya@basket.test");
    expect((await call("/api/auth/sign-out", cookie, { method: "POST", body: "{}" })).status).toBe(200);
    expect((await call("/api/session", cookie)).body.account).toBeNull();
    expect((await call("/api/orders", cookie)).status).toBe(401);
  });
});

describe("orders and accounts", () => {
  it("lists an account's orders newest first, starting from its seeded past orders", async () => {
    const { cookie } = await signIn("maya@basket.test");
    const before = await call("/api/orders", cookie);
    expect(before.body.orders.map((o: { number: string }) => o.number)).toEqual(["BK-219830", "BK-204517"]);
    // The seeded FRESH10 order: $11.49 + $9.99 + $4.99 × 2 = $31.46, 10% is $3.15, plus $2.99 delivery.
    expect(before.body.orders[0].totals).toMatchObject({ subtotalCents: 3146, discountCents: 315, totalCents: 3130 });

    const placed = await post({ lines: [{ productId: "lemons", quantity: 1 }], promoCode: null, delivery }, cookie);
    const after = await call("/api/orders", cookie);
    expect(after.body.orders.map((o: { number: string }) => o.number)).toEqual([placed.body.number, "BK-219830", "BK-204517"]);
  });

  it("shows an order only to the account that placed it", async () => {
    const maya = await signIn("maya@basket.test");
    const sam = await signIn("sam@basket.test");
    expect((await call("/api/orders/BK-204517", maya.cookie)).status).toBe(200);
    expect((await call("/api/orders/BK-204517", sam.cookie)).status).toBe(404);
    expect((await call("/api/orders/BK-204517")).status).toBe(401);
    expect((await call("/api/orders/BK-000000", maya.cookie)).status).toBe(404);
  });
});

describe("GET /dev/auth/bootstrap", () => {
  it("signs in as the named account, whatever the email's case, and returns to the path", async () => {
    const { status, location, cookie } = await bootstrap("/dev/auth/bootstrap?email=Maya%40Basket.test&redirect=%2Fcheckout", "localhost:5173");
    expect([status, location]).toEqual([302, "/checkout"]);
    const { account } = (await call("/api/session", cookie)).body;
    expect(account).toMatchObject({ email: "maya@basket.test", name: "Maya Chen" });
  });

  it("makes a new empty account without an @basket.test email, and never redirects off the site", async () => {
    for (const redirect of ["//evil.example", "/\\evil.example", "https://evil.example"]) {
      const { location } = await bootstrap(`/dev/auth/bootstrap?redirect=${encodeURIComponent(redirect)}`, "t-abc-p1.onamp.dev");
      expect(location).toBe("/account");
    }
    const { cookie } = await bootstrap("/dev/auth/bootstrap?email=someone%40gmail.com");
    const { account } = (await call("/api/session", cookie)).body;
    expect(account.email).toMatch(/^quire-qa-\d+@basket\.test$/);
    expect(account.address).toBeNull();
  });

  it("refuses a request that names any host but this machine or an orb portal", async () => {
    for (const host of ["basket.example.com", "127.0.0.1.example.com", "evil.onamp.dev.example.com"]) {
      const { status, cookie } = await bootstrap("/dev/auth/bootstrap?email=maya%40basket.test", host);
      expect([host, status, cookie]).toEqual([host, 404, ""]);
    }
  });
});
