// Property-based tests of the orders API: for any cart fast-check can build, the server must agree
// with the screen. Checkout shows priceCart's total; the confirmation shows the server's. If the two
// ever differ, "Total paid" disagrees with the total the shopper accepted.
import fc from "fast-check";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { priceCart } from "../src/pricing.ts";
import { PRODUCTS, PRODUCTS_BY_ID } from "../src/products.ts";
import { createApi } from "./app.ts";
import { TEST_ACCOUNT_PASSWORD } from "./auth.ts";

// A fixed seed, so every run generates the same inputs and finds the same counterexample.
fc.configureGlobal({ seed: 1212 });

let server: Server;
let base: string;
let cookie: string;

beforeAll(async () => {
  server = createServer(await createApi());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const response = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base },
    body: JSON.stringify({ email: "sam@basket.test", password: TEST_ACCOUNT_PASSWORD }),
  });
  cookie = response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const delivery = { street: "245 Valencia St", apartment: "", city: "San Francisco", zip: "94110", slot: "Today, 6–7 PM", payment: "Apple Pay" };

// 1 to 6 different products, mostly 1 to 3 of each, any code a shopper might try.
const quantity = fc.oneof({ weight: 4, arbitrary: fc.integer({ min: 1, max: 3 }) }, { weight: 1, arbitrary: fc.integer({ min: 1, max: 20 }) });
const lines = fc.uniqueArray(fc.constantFrom(...PRODUCTS.map((p) => p.id)), { minLength: 1, maxLength: 6 }).chain((ids) =>
  fc.tuple(...ids.map((productId) => quantity.map((q) => ({ productId, quantity: q })))),
);
const promoCode = fc.constantFrom(null, "FRESH10", "save5", " SAVE5 ", "OLD20", "NOPE");

async function placeOrder(order: unknown) {
  const response = await fetch(`${base}/api/orders`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify(order),
  });
  return { status: response.status, body: await response.json() };
}

describe("POST /api/orders, for any cart", () => {
  it("charges what checkout showed, or refuses the whole order when something is sold out", async () => {
    await fc.assert(
      fc.asyncProperty(lines, promoCode, async (cartLines, code) => {
        const { status, body } = await placeOrder({ lines: cartLines, promoCode: code, delivery });
        const soldOut = cartLines.filter((l) => !PRODUCTS_BY_ID[l.productId].inStock);
        if (soldOut.length > 0) {
          expect(status).toBe(409);
          expect(body.error.code).toBe("out_of_stock");
          return;
        }
        const shownAtCheckout = priceCart(
          cartLines.map((l) => ({ priceCents: PRODUCTS_BY_ID[l.productId].priceCents, quantity: l.quantity })),
          code,
        );
        expect(status).toBe(201);
        expect(body.totals.totalCents).toBe(shownAtCheckout.totalCents);
        expect(body.lines.map((l: { quantity: number }) => l.quantity)).toEqual(cartLines.map((l) => l.quantity));
      }),
      { numRuns: 60 },
    );
  });
});
