// The browser's side of Basket's API. The server lives in server/; Vite forwards /api to it.
import type { DeliveryDetails, PlacedOrder } from "./store";

export type OrderRequest = {
  lines: { productId: string; quantity: number }[];
  promoCode: string | null;
  delivery: DeliveryDetails;
};

export type Address = Pick<DeliveryDetails, "street" | "apartment" | "city" | "zip">;

export type Account = { email: string; name: string; address: Address | null };

export type ApiErrorBody = { error: { code: string; message: string } };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const UNREACHABLE = "We couldn’t reach Basket. Check your connection and try again.";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  } catch {
    throw new ApiError(0, "unreachable", UNREACHABLE);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    // Basket's own routes answer {error: {code, message}}; better-auth's answer {code, message}.
    const error = (body as ApiErrorBody | null)?.error ?? (body as { code?: string; message?: string } | null);
    throw new ApiError(response.status, error?.code ?? "unexpected", error?.message ?? UNREACHABLE);
  }
  return body as T;
}

export function placeOrder(order: OrderRequest): Promise<PlacedOrder> {
  return request("/api/orders", { method: "POST", body: JSON.stringify(order) });
}

export function fetchOrder(number: string, signal?: AbortSignal): Promise<PlacedOrder> {
  return request(`/api/orders/${encodeURIComponent(number)}`, { signal });
}

// The signed-in account travels in an HttpOnly session cookie the browser sends with every call.
export async function fetchSession(): Promise<Account | null> {
  return (await request<{ account: Account | null }>("/api/session")).account;
}

// Sign-in is better-auth's, at /api/auth (server/auth.ts). Plain fetch rather than better-auth's
// client keeps the home screen's download small. Each call sets or clears the session cookie, then
// /api/session reads the account back with its saved address.
const INVALID_CREDENTIALS = "That email and password don’t match an account.";

export async function signIn(email: string, password: string): Promise<Account> {
  try {
    await request("/api/auth/sign-in/email", { method: "POST", body: JSON.stringify({ email, password }) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw new ApiError(401, error.code, INVALID_CREDENTIALS);
    throw error;
  }
  return (await fetchSession())!;
}

export async function signUp(name: string, email: string, password: string): Promise<Account> {
  await request("/api/auth/sign-up/email", { method: "POST", body: JSON.stringify({ name, email, password }) });
  return (await fetchSession())!;
}

export async function signOut(): Promise<void> {
  await request("/api/auth/sign-out", { method: "POST", body: "{}" });
}

export async function fetchMyOrders(signal?: AbortSignal): Promise<PlacedOrder[]> {
  return (await request<{ orders: PlacedOrder[] }>("/api/orders", { signal })).orders;
}
