import { describe, expect, it } from "vitest";
import { evaluatePromo, formatUSD, priceCart } from "./pricing";

const cart = (...priceCents: number[]) => priceCents.map((cents) => ({ priceCents: cents, quantity: 1 }));

describe("priceCart", () => {
  it("charges $2.99 delivery up to $34.99 and nothing from $35.00", () => {
    expect(priceCart(cart(3499), null)).toMatchObject({ deliveryFeeCents: 299, totalCents: 3798 });
    expect(priceCart(cart(3500), null)).toMatchObject({ deliveryFeeCents: 0, totalCents: 3500 });
  });

  it("charges no delivery on an empty cart", () => {
    expect(priceCart([], null)).toMatchObject({ subtotalCents: 0, deliveryFeeCents: 0, totalCents: 0 });
  });

  it("multiplies each line by its quantity", () => {
    expect(priceCart([{ priceCents: 199, quantity: 2 }, { priceCents: 379, quantity: 1 }, { priceCents: 549, quantity: 1 }], null))
      .toMatchObject({ subtotalCents: 1326, deliveryFeeCents: 299, totalCents: 1625 });
  });

  it("takes an applied promo off the total and ignores a rejected one", () => {
    expect(priceCart(cart(2600), "SAVE5")).toMatchObject({ discountCents: 500, totalCents: 2399 });
    expect(priceCart(cart(2400), "SAVE5")).toMatchObject({ discountCents: 0, totalCents: 2699 });
  });
});

describe("evaluatePromo", () => {
  it("FRESH10 takes 10% rounded to the cent, capped at $5.00", () => {
    expect(evaluatePromo("FRESH10", 1326)).toMatchObject({ status: "applied", discountCents: 133 });
    expect(evaluatePromo("FRESH10", 5000)).toMatchObject({ status: "applied", discountCents: 500 });
    expect(evaluatePromo("FRESH10", 7000)).toMatchObject({ status: "applied", discountCents: 500 });
  });

  it("SAVE5 applies from a $25.00 subtotal and says how much is missing below it", () => {
    expect(evaluatePromo("SAVE5", 2500)).toMatchObject({ status: "applied", discountCents: 500 });
    expect(evaluatePromo("SAVE5", 2347)).toEqual({
      status: "rejected",
      code: "SAVE5",
      message: "Add $1.53 more to use SAVE5. It needs a subtotal of $25.00.",
    });
  });

  it("trims and upper-cases what the shopper typed", () => {
    expect(evaluatePromo("  save5 ", 3000)).toMatchObject({ status: "applied", code: "SAVE5" });
  });

  it("rejects expired and unknown codes with different messages", () => {
    expect(evaluatePromo("OLD20", 3000)).toMatchObject({ status: "rejected", message: "This code expired." });
    expect(evaluatePromo("FREE", 3000)).toMatchObject({ status: "rejected", message: expect.stringMatching(/isn’t valid/) });
  });
});

describe("formatUSD", () => {
  it("shows dollars with separators and two-digit cents", () => {
    expect(formatUSD(123405)).toBe("$1,234.05");
    expect(formatUSD(-500)).toBe("-$5.00");
  });
});
