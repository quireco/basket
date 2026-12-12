// Sign-in for Basket, with better-auth. Users, sessions and accounts live in
// better-auth's in-memory adapter, so a restart signs everyone out and keeps only the seeded
// test accounts. No database to install, which keeps Basket to one install and one command.
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { ACCOUNTS } from "./accounts.ts";

// Every seeded test account, and every account /dev/auth/bootstrap makes, uses this local password.
// Basket keeps only throwaway data in memory.
export const TEST_ACCOUNT_PASSWORD = "password1234";

// Basket answers on whatever port it was started on, and on Amp orb portals.
const ALLOWED_HOSTS = ["localhost", "localhost:*", "127.0.0.1", "127.0.0.1:*", "*.onamp.dev", "*.e2b.app"];

export async function createAuth() {
  const auth = betterAuth({
    appName: "Basket",
    // The fallback only serves calls with no request behind them, such as seeding the accounts.
    baseURL: { allowedHosts: ALLOWED_HOSTS, protocol: "auto", fallback: "http://127.0.0.1" },
    // A new secret per start: sessions die with the process anyway.
    secret: randomBytes(32).toString("base64url"),
    database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    telemetry: { enabled: false },
    logger: { level: "error" },
  });

  for (const account of ACCOUNTS) {
    await auth.api.signUpEmail({ body: { email: account.email, name: account.name, password: TEST_ACCOUNT_PASSWORD } });
  }
  return auth;
}

export type Auth = Awaited<ReturnType<typeof createAuth>>;
