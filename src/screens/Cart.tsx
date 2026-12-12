import { CircleAlert, ShoppingBag, Tag } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { FREE_DELIVERY_MIN_SUBTOTAL_CENTS, amountToFreeDelivery, evaluatePromo, formatUSD } from "../pricing";
import { MAX_QUANTITY, useStore } from "../store";
import {
  PriceBreakdown,
  ProductThumb,
  QuantityStepper,
  ScreenHeader,
  StickyFooter,
  cn,
  primaryButton,
  secondaryButton,
} from "../ui";

export function Cart() {
  const { lines, totals, dispatch } = useStore();

  if (lines.length === 0) {
    return (
      <>
        <ScreenHeader title="Cart" backTo="/" backLabel="shop" />
        <main className="flex flex-1 flex-col items-center justify-center px-8 pb-24 text-center">
          <ShoppingBag className="size-10 text-ink-disabled" strokeWidth={1.5} aria-hidden />
          <h2 className="mt-4 text-[17px] font-semibold">Your cart is empty</h2>
          <p className="mt-1 text-[15px] text-ink-secondary">Items you add from the shop show up here.</p>
          <Link to="/" className={cn(secondaryButton, "mt-5")}>
            Browse groceries
          </Link>
        </main>
      </>
    );
  }

  const toFree = amountToFreeDelivery(totals.subtotalCents);

  return (
    <>
      <ScreenHeader title="Cart" backTo="/" backLabel="shop" />
      <main className="flex-1 pb-6">
        <ul aria-label="Cart items" className="divide-y divide-line px-4">
          {lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex gap-3 py-4" data-testid={`cart-line-${product.id}`}>
              <ProductThumb
                src={product.image}
                alt=""
                className={cn("size-16", !product.inStock && "opacity-45 grayscale")}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold leading-snug">{product.name}</h2>
                    <p className="text-[13px] text-ink-secondary">
                      {product.unit} · <span className="tabular">{formatUSD(product.priceCents)}</span> each
                    </p>
                  </div>
                  <p className="tabular text-[15px] font-semibold" data-testid={`line-total-${product.id}`}>
                    {formatUSD(product.priceCents * quantity)}
                  </p>
                </div>
                {!product.inStock && (
                  <p className="mt-1 flex items-center gap-1 text-[13px] font-medium text-danger">
                    <CircleAlert className="size-3.5" strokeWidth={2} aria-hidden />
                    Out of stock
                  </p>
                )}
                <div className="mt-2 flex items-center justify-between gap-3">
                  {product.inStock ? (
                    <QuantityStepper
                      name={product.name}
                      quantity={quantity}
                      max={MAX_QUANTITY}
                      className="w-[120px]"
                      onChange={(next) => dispatch({ type: "setQuantity", productId: product.id, quantity: next })}
                    />
                  ) : (
                    <p className="tabular text-[14px] text-ink-secondary">Qty {quantity}</p>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => dispatch({ type: "remove", productId: product.id })}
                    className="press -mr-2 h-10 rounded-lg px-2 text-[14px] font-medium text-ink-secondary hover:text-ink"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mx-4 border-t border-line pt-5">
          <PromoField />
        </div>

        <section aria-labelledby="summary-heading" className="mx-4 mt-6">
          <h2 id="summary-heading" className="mb-3 text-[17px] font-semibold tracking-tight">
            Summary
          </h2>
          <PriceBreakdown totals={totals} />
          <p className="mt-3 text-[13px] text-ink-secondary" data-testid="free-delivery-hint">
            {toFree > 0
              ? `Add ${formatUSD(toFree)} more for free delivery. Orders of ${formatUSD(FREE_DELIVERY_MIN_SUBTOTAL_CENTS)} or more ship free.`
              : "Your order qualifies for free delivery."}
          </p>
        </section>
      </main>

      <StickyFooter>
        <Link to="/checkout" className={cn(primaryButton, "justify-between")}>
          <span>Go to checkout</span>
          <span className="tabular">{formatUSD(totals.totalCents)}</span>
        </Link>
      </StickyFooter>
    </>
  );
}

function PromoField() {
  const { totals, promoCode, dispatch } = useStore();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function apply(event: FormEvent) {
    event.preventDefault();
    if (!value.trim()) {
      setError("Enter a promo code.");
      return;
    }
    const result = evaluatePromo(value, totals.subtotalCents);
    if (result.status === "applied") {
      dispatch({ type: "applyPromo", code: result.code });
      setValue("");
      setError(null);
    } else {
      setError(result.message);
    }
  }

  if (promoCode && totals.promo) {
    const promo = totals.promo;
    return (
      <div>
        <h2 className="mb-2 text-[15px] font-semibold">Promo code</h2>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Tag
              className={cn("size-4 shrink-0", promo.status === "applied" ? "text-accent" : "text-danger")}
              strokeWidth={2}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold" data-testid="applied-promo">
                {promo.code}
              </p>
              <p
                className={cn("text-[13px]", promo.status === "applied" ? "text-ink-secondary" : "text-danger")}
                role={promo.status === "rejected" ? "alert" : undefined}
              >
                {promo.status === "applied"
                  ? `Applied: ${promo.label}`
                  : `No longer applies. ${promo.message}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={`Remove promo code ${promo.code}`}
            onClick={() => dispatch({ type: "removePromo" })}
            className="press h-10 shrink-0 rounded-lg px-2 text-[14px] font-medium text-ink-secondary hover:text-ink"
          >
            Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={apply} noValidate aria-label="Promo code">
      <label htmlFor="promo-code" className="mb-2 block text-[15px] font-semibold">
        Promo code
      </label>
      <div className="flex gap-2">
        <input
          id="promo-code"
          name="promo"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Enter code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "promo-error" : undefined}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-xl border bg-surface px-3 text-[16px] uppercase placeholder:normal-case placeholder:text-ink-disabled focus-visible:outline-offset-0",
            error ? "border-danger" : "border-line-strong",
          )}
        />
        <button type="submit" className={secondaryButton}>
          Apply
        </button>
      </div>
      {error && (
        <p id="promo-error" role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden />
          {error}
        </p>
      )}
    </form>
  );
}
