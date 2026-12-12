// All money rules for Basket live in this file.
// Amounts are integer cents end to end, so totals never drift.

export const DELIVERY_FEE_CENTS = 299;
export const FREE_DELIVERY_MIN_SUBTOTAL_CENTS = 3500;

export type PricedLine = { priceCents: number; quantity: number };

export type PromoResult =
  | { status: "applied"; code: string; label: string; discountCents: number }
  | { status: "rejected"; code: string; message: string };

// A percentage off the subtotal, never more than the cap.
type PercentPromo = { kind: "percent"; percent: number; capCents: number; label: string };
// A flat amount off once the subtotal reaches a minimum.
type FixedPromo = { kind: "fixed"; amountCents: number; minSubtotalCents: number; label: string };
// A code that used to work and is now rejected.
type ExpiredPromo = { kind: "expired" };

type PromoRule = PercentPromo | FixedPromo | ExpiredPromo;

const PROMOS: Record<string, PromoRule> = {
  FRESH10: { kind: "percent", percent: 10, capCents: 500, label: "10% off, up to $5" },
  SAVE5: { kind: "fixed", amountCents: 500, minSubtotalCents: 2500, label: "$5 off orders of $25+" },
  OLD20: { kind: "expired" },
};

const INVALID_CODE_MESSAGE = "This code isn’t valid. Check the spelling and try again.";
const EXPIRED_CODE_MESSAGE = "This code expired.";

export function normalizePromoCode(input: string): string {
  return input.trim().toUpperCase();
}

function percentDiscount(rule: PercentPromo, subtotalCents: number): number {
  const percentOffCents = Math.round((subtotalCents * rule.percent) / 100);
  return Math.min(percentOffCents, rule.capCents);
}

// Never discount more than the order is worth.
function fixedDiscount(rule: FixedPromo, subtotalCents: number): number {
  return Math.min(rule.amountCents, subtotalCents);
}

function shortfallMessage(code: string, rule: FixedPromo, subtotalCents: number): string {
  const shortBy = formatUSD(rule.minSubtotalCents - subtotalCents);
  return `Add ${shortBy} more to use ${code}. It needs a subtotal of ${formatUSD(rule.minSubtotalCents)}.`;
}

function applied(code: string, label: string, discountCents: number): PromoResult {
  return { status: "applied", code, label, discountCents };
}

function rejected(code: string, message: string): PromoResult {
  return { status: "rejected", code, message };
}

export function evaluatePromo(input: string, subtotalCents: number): PromoResult {
  const code = normalizePromoCode(input);
  const rule = PROMOS[code];
  if (!rule) return rejected(code, INVALID_CODE_MESSAGE);

  switch (rule.kind) {
    case "expired":
      return rejected(code, EXPIRED_CODE_MESSAGE);
    case "percent":
      return applied(code, rule.label, percentDiscount(rule, subtotalCents));
    case "fixed":
      if (subtotalCents < rule.minSubtotalCents) return rejected(code, shortfallMessage(code, rule, subtotalCents));
      return applied(code, rule.label, fixedDiscount(rule, subtotalCents));
  }
}

// The discount a cart actually receives: only an applied promo takes money off.
function discountFrom(promo: PromoResult | null): number {
  return promo?.status === "applied" ? promo.discountCents : 0;
}

export function subtotalOf(lines: PricedLine[]): number {
  return lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
}

export function deliveryFeeFor(subtotalCents: number): number {
  if (subtotalCents === 0) return 0;
  return subtotalCents >= FREE_DELIVERY_MIN_SUBTOTAL_CENTS ? 0 : DELIVERY_FEE_CENTS;
}

export type CartTotals = {
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  promo: PromoResult | null;
};

export function priceCart(lines: PricedLine[], promoCode: string | null): CartTotals {
  const subtotalCents = subtotalOf(lines);
  const deliveryFeeCents = deliveryFeeFor(subtotalCents);
  const promo = promoCode ? evaluatePromo(promoCode, subtotalCents) : null;
  const discountCents = discountFrom(promo);

  return {
    subtotalCents,
    deliveryFeeCents,
    discountCents,
    totalCents: subtotalCents + deliveryFeeCents - discountCents,
    promo,
  };
}

export function amountToFreeDelivery(subtotalCents: number): number {
  return Math.max(FREE_DELIVERY_MIN_SUBTOTAL_CENTS - subtotalCents, 0);
}

export function formatUSD(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString("en-US");
  const rest = String(abs % 100).padStart(2, "0");
  return `${sign}$${dollars}.${rest}`;
}
