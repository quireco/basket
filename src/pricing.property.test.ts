// Property-based tests: fast-check generates hundreds of carts and codes, and each property must
// hold for all of them. When one fails, fast-check shrinks the input to the smallest cart that
// still breaks it and prints it, along with a seed that replays the run.
//
// The expected values come from the rules in README.md, written out again below in the plainest
// form, so a bug in src/pricing.ts can't hide by being copied into the test.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { evaluatePromo, formatUSD, priceCart, type PricedLine } from "./pricing";
import { PRODUCTS } from "./products";

// A fixed seed, so every run generates the same inputs and finds the same counterexample.
fc.configureGlobal({ seed: 1212 });

// Carts built from Basket's real prices, mostly 1 to 3 of an item and sometimes up to the cart's
// maximum of 20. Shaped like this, most carts land between $0 and $50, where every rule has a
// boundary; uniform random prices put nearly all of them above $50, where the rules agree anyway.
const quantity = fc.oneof({ weight: 4, arbitrary: fc.integer({ min: 1, max: 3 }) }, { weight: 1, arbitrary: fc.integer({ min: 1, max: 20 }) });
const line = fc.record({ priceCents: fc.constantFrom(...PRODUCTS.map((p) => p.priceCents)), quantity });
const cart = fc.array(line, { maxLength: 6 });
// Subtotals up to $60.00, past the free-delivery line at $35 and FRESH10's cap at $50. Half of
// them are the cent below, on or above a rule's line: a random number almost never lands exactly
// on $35.00, and that cent is where an off-by-one hides.
const boundary = fc.constantFrom(2500, 3500, 5000).chain((line) => fc.constantFrom(line - 1, line, line + 1));
const subtotal = fc.oneof(fc.integer({ min: 0, max: 6000 }), boundary);

// Codes as a shopper might type them: any case, with stray spaces.
const typed = (code: string) =>
  fc
    .tuple(fc.array(fc.boolean(), { minLength: code.length, maxLength: code.length }), fc.stringMatching(/^ {0,3}$/), fc.stringMatching(/^ {0,3}$/))
    .map(([upper, before, after]) => before + [...code].map((c, i) => (upper[i] ? c.toUpperCase() : c.toLowerCase())).join("") + after);

// The README's rules, by hand.
const sumOf = (lines: PricedLine[]) => lines.reduce((sum, l) => sum + l.priceCents * l.quantity, 0);
const deliveryFor = (sub: number) => (sub === 0 || sub >= 3500 ? 0 : 299);
function discountFor(code: string | null, sub: number) {
  if (code === "FRESH10") return Math.min(Math.round(sub / 10), 500);
  if (code === "SAVE5") return sub >= 2500 ? 500 : 0;
  return 0;
}

describe("priceCart, for any cart", () => {
  it("total is subtotal + delivery − discount, matching the README's rules", () => {
    fc.assert(
      fc.property(cart, fc.constantFrom(null, "FRESH10", "SAVE5", "OLD20", "NOPE"), (lines, code) => {
        const sub = sumOf(lines);
        const totals = priceCart(lines, code);
        expect(totals).toMatchObject({
          subtotalCents: sub,
          deliveryFeeCents: deliveryFor(sub),
          discountCents: discountFor(code, sub),
          totalCents: sub + deliveryFor(sub) - discountFor(code, sub),
        });
      }),
    );
  });

  it("puts each rule's line on the right cent, for a cart of any subtotal", () => {
    fc.assert(
      fc.property(subtotal, fc.constantFrom(null, "FRESH10", "SAVE5"), (sub, code) => {
        expect(priceCart([{ priceCents: sub, quantity: 1 }], code)).toMatchObject({
          deliveryFeeCents: deliveryFor(sub),
          discountCents: discountFor(code, sub),
          totalCents: sub + deliveryFor(sub) - discountFor(code, sub),
        });
      }),
    );
  });

  it("never charges less than nothing and never takes off more than $5.00", () => {
    fc.assert(
      fc.property(cart, fc.constantFrom(null, "FRESH10", "SAVE5"), (lines, code) => {
        const totals = priceCart(lines, code);
        expect(totals.totalCents).toBeGreaterThanOrEqual(0);
        expect(totals.discountCents).toBeLessThanOrEqual(Math.min(500, totals.subtotalCents));
      }),
    );
  });

  it("does not depend on the order of the lines", () => {
    fc.assert(
      fc.property(cart, fc.constantFrom(null, "FRESH10", "SAVE5"), (lines, code) => {
        expect(priceCart([...lines].reverse(), code)).toEqual(priceCart(lines, code));
      }),
    );
  });
});

describe("evaluatePromo, for any subtotal", () => {
  it("takes FRESH10 as 10% rounded to the nearest cent, never more than $5.00", () => {
    fc.assert(
      fc.property(subtotal, (sub) => {
        expect(evaluatePromo("FRESH10", sub)).toMatchObject({ status: "applied", discountCents: Math.min(Math.round(sub / 10), 500) });
      }),
    );
  });

  it("applies SAVE5 exactly from $25.00, and otherwise names the shortfall to the cent", () => {
    fc.assert(
      fc.property(subtotal, typed("save5"), (sub, input) => {
        const result = evaluatePromo(input, sub);
        if (sub >= 2500) expect(result).toMatchObject({ status: "applied", code: "SAVE5", discountCents: 500 });
        else expect(result).toMatchObject({ status: "rejected", message: `Add ${formatUSD(2500 - sub)} more to use SAVE5. It needs a subtotal of $25.00.` });
      }),
    );
  });

  it("treats a code the same whatever its case and surrounding spaces", () => {
    const codeAsTyped = fc.constantFrom("FRESH10", "SAVE5", "OLD20").chain((code) => fc.tuple(fc.constant(code), typed(code)));
    fc.assert(
      fc.property(subtotal, codeAsTyped, (sub, [code, input]) => {
        expect(evaluatePromo(input, sub)).toEqual(evaluatePromo(code, sub));
      }),
    );
  });

  it("rejects every code that is not FRESH10 or SAVE5", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 12 }), subtotal, (input, sub) => {
        fc.pre(!["FRESH10", "SAVE5"].includes(input.trim().toUpperCase()));
        expect(evaluatePromo(input, sub).status).toBe("rejected");
      }),
    );
  });
});

describe("formatUSD, for any amount", () => {
  it("reads back as the same number of cents", () => {
    fc.assert(
      fc.property(fc.integer({ min: -10_000_000, max: 10_000_000 }), (cents) => {
        const shown = formatUSD(cents);
        expect(shown).toMatch(/^-?\$\d{1,3}(,\d{3})*\.\d{2}$/);
        expect(Math.round(Number(shown.replace(/[$,]/g, "")) * 100)).toBe(cents);
      }),
    );
  });
});
