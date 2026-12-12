// Basket's API: places orders and reads them back for signed-in shoppers. Sign-in is better-auth
// (server/auth.ts), mounted at /api/auth. Orders and sessions live in memory, so a restart starts
// with only the seeded accounts and their past orders, and signs everyone out. The server prices
// every order itself from the shared catalogue and money rules, and never trusts a price or total
// sent by the browser.
import { randomInt } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Account, ApiErrorBody, OrderRequest } from "../src/api.ts";
import { priceCart } from "../src/pricing.ts";
import { PRODUCTS_BY_ID } from "../src/products.ts";
import type { DeliveryDetails, PlacedOrder } from "../src/store.tsx";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { ACCOUNTS } from "./accounts.ts";
import { TEST_ACCOUNT_PASSWORD, createAuth } from "./auth.ts";

const MAX_QUANTITY = 20; // the most of one product the cart allows (src/store.tsx)
const MAX_BODY_BYTES = 64 * 1024;

class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "too_large", "The request is too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "invalid_json", "The request body isn’t valid JSON.");
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function parseDelivery(value: unknown): DeliveryDetails {
  const d = isObject(value) ? value : {};
  const delivery = {
    street: text(d.street),
    apartment: text(d.apartment),
    city: text(d.city),
    zip: text(d.zip),
    slot: text(d.slot),
    payment: text(d.payment),
  };
  if (!delivery.street) throw new HttpError(400, "invalid_address", "Enter a street address.");
  if (!delivery.city) throw new HttpError(400, "invalid_address", "Enter a city.");
  if (!/^\d{5}$/.test(delivery.zip)) throw new HttpError(400, "invalid_address", "Enter a 5-digit ZIP code.");
  if (!delivery.slot) throw new HttpError(400, "invalid_order", "Choose a delivery time.");
  if (!delivery.payment) throw new HttpError(400, "invalid_order", "Choose a payment method.");
  return delivery;
}

function parseOrder(body: unknown): OrderRequest {
  if (!isObject(body) || !Array.isArray(body.lines) || body.lines.length === 0) {
    throw new HttpError(400, "invalid_order", "The order has no items.");
  }
  const seen = new Set<string>();
  const lines = body.lines.map((line: unknown) => {
    const productId = isObject(line) ? line.productId : undefined;
    const quantity = isObject(line) ? line.quantity : undefined;
    if (typeof productId !== "string" || !PRODUCTS_BY_ID[productId]) {
      throw new HttpError(400, "unknown_product", "The order has an item the shop doesn’t sell.");
    }
    if (seen.has(productId)) throw new HttpError(400, "invalid_order", "The order lists an item twice.");
    seen.add(productId);
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new HttpError(400, "invalid_quantity", `Quantities run from 1 to ${MAX_QUANTITY}.`);
    }
    return { productId, quantity };
  });
  const promoCode = typeof body.promoCode === "string" && body.promoCode.trim() ? body.promoCode : null;
  return { lines, promoCode, delivery: parseDelivery(body.delivery) };
}

// GET /dev/auth/bootstrap signs in without the form. It only answers a request
// addressed to this machine or an Amp orb portal, so a Basket deployed anywhere public has no way in.
const DEV_HOSTNAME = /^(127\.0\.0\.1|localhost|\[::1\])$|\.onamp\.dev$|\.e2b\.app$/;

function isDevHost(req: IncomingMessage) {
  try {
    return DEV_HOSTNAME.test(new URL(`http://${req.headers.host ?? ""}`).hostname);
  } catch {
    return false;
  }
}

// Only a path on this site, so a crafted link cannot send the browser elsewhere.
function safeRedirect(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/account";
}

export async function createApi() {
  const auth = await createAuth();
  const authHandler = toNodeHandler(auth);
  // Each order remembers the email of the account that placed it.
  const orders = new Map<string, { order: PlacedOrder; owner: string }>();
  // Saved addresses, by email. Accounts made by sign-up or bootstrap have none.
  const addresses = new Map(ACCOUNTS.map((account) => [account.email, account.address]));

  function nextOrderNumber() {
    let number: string;
    do number = `BK-${randomInt(100000, 1000000)}`;
    while (orders.has(number));
    return number;
  }

  function placeOrder(request: OrderRequest, owner: string, number = nextOrderNumber()): PlacedOrder {
    const products = request.lines.map((line) => ({ product: PRODUCTS_BY_ID[line.productId], quantity: line.quantity }));
    const soldOut = products.filter(({ product }) => !product.inStock).map(({ product }) => product.name);
    if (soldOut.length > 0) {
      throw new HttpError(409, "out_of_stock", `${soldOut.join(", ")} ${soldOut.length === 1 ? "is" : "are"} out of stock.`);
    }
    const order: PlacedOrder = {
      number,
      lines: products.map(({ product, quantity }) => ({
        name: product.name,
        unit: product.unit,
        quantity,
        lineCents: product.priceCents * quantity,
      })),
      totals: priceCart(
        products.map(({ product, quantity }) => ({ priceCents: product.priceCents, quantity })),
        request.promoCode,
      ),
      delivery: request.delivery,
    };
    orders.set(order.number, { order, owner });
    return order;
  }

  for (const account of ACCOUNTS) {
    for (const past of account.pastOrders) placeOrder(past.request, account.email, past.number);
  }

  async function signedIn(req: IncomingMessage): Promise<Account | null> {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) return null;
    const { email, name } = session.user;
    return { email, name, address: addresses.get(email) ?? null };
  }

  async function requireSignedIn(req: IncomingMessage): Promise<Account> {
    const account = await signedIn(req);
    if (!account) throw new HttpError(401, "not_signed_in", "Sign in to place and see orders.");
    return account;
  }

  // GET /dev/auth/bootstrap?email=maya%40basket.test&redirect=%2Fcheckout signs in as that account
  // and returns to the path, making the account first when it does not exist yet. Without an
  // @basket.test email it makes a new, empty one. It goes through better-auth's
  // own sign-in with the local test password, so the session is the same as a form sign-in.
  async function devBootstrap(req: IncomingMessage, url: URL, res: ServerResponse) {
    const requested = url.searchParams.get("email")?.trim().toLowerCase();
    const email = requested && /^[^\s@]+@basket\.test$/.test(requested) ? requested : `quire-qa-${randomInt(1e9)}@basket.test`;
    const headers = fromNodeHeaders(req.headers);
    const body = { email, password: TEST_ACCOUNT_PASSWORD };
    let response = await auth.api.signInEmail({ body, headers, asResponse: true });
    if (!response.ok) response = await auth.api.signUpEmail({ body: { ...body, name: email.split("@")[0] }, headers, asResponse: true });
    if (!response.ok) throw new HttpError(409, "bootstrap_failed", "That account exists with another password; sign in with the form.");
    res.writeHead(302, {
      location: safeRedirect(url.searchParams.get("redirect")),
      "set-cookie": response.headers.getSetCookie(),
      "cache-control": "no-store",
    });
    res.end();
  }

  async function route(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://basket");
    const { pathname } = url;
    const method = req.method ?? "GET";

    if (pathname === "/dev/auth/bootstrap" && isDevHost(req)) {
      if (method !== "GET") throw new HttpError(405, "method_not_allowed", "Use GET.");
      return devBootstrap(req, url, res);
    }
    if (pathname.startsWith("/api/auth/")) return authHandler(req, res);

    if (pathname === "/api/health") {
      if (method !== "GET") throw new HttpError(405, "method_not_allowed", "Use GET.");
      return send(res, 200, { ok: true });
    }
    if (pathname === "/api/session") {
      if (method !== "GET") throw new HttpError(405, "method_not_allowed", "Use GET.");
      return send(res, 200, { account: await signedIn(req) });
    }
    if (pathname === "/api/orders") {
      if (method === "POST") {
        const { email } = await requireSignedIn(req);
        return send(res, 201, placeOrder(parseOrder(await readJson(req)), email));
      }
      if (method === "GET") {
        const { email } = await requireSignedIn(req);
        const mine = [...orders.values()].filter((entry) => entry.owner === email).map((entry) => entry.order);
        return send(res, 200, { orders: mine.reverse() });
      }
      throw new HttpError(405, "method_not_allowed", "Use GET or POST.");
    }
    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
    if (orderMatch) {
      if (method !== "GET") throw new HttpError(405, "method_not_allowed", "Use GET.");
      const { email } = await requireSignedIn(req);
      const entry = orders.get(decodeURIComponent(orderMatch[1]));
      // An order is only for the account that placed it; to anyone else it does not exist.
      if (!entry || entry.owner !== email) {
        throw new HttpError(404, "not_found", "There’s no order with that number.");
      }
      return send(res, 200, entry.order);
    }
    throw new HttpError(404, "not_found", "There’s nothing at this address.");
  }

  return (req: IncomingMessage, res: ServerResponse) => {
    route(req, res).catch((error: unknown) => {
      const known = error instanceof HttpError;
      if (!known) console.error(error);
      const body: ApiErrorBody = {
        error: known
          ? { code: error.code, message: error.message }
          : { code: "server_error", message: "Something went wrong on our side. Try again." },
      };
      send(res, known ? error.status : 500, body);
    });
  };
}
