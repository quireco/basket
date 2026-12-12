import { CircleAlert, CreditCard, Smartphone, Wallet } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router";
import { useAccount } from "../account";
import { placeOrder as placeOrderRequest } from "../api";
import { formatUSD } from "../pricing";
import { useStore, type DeliveryDetails } from "../store";
import { PriceBreakdown, ScreenHeader, StickyFooter, TextField, cn, primaryButton } from "../ui";

const SLOTS = ["Today, 5–6 PM", "Today, 6–7 PM", "Today, 7–8 PM", "Tomorrow, 9–10 AM"];

const PAYMENTS = [
  { id: "Visa ending in 4242", icon: CreditCard },
  { id: "Apple Pay", icon: Smartphone },
  { id: "Pay on delivery", icon: Wallet },
];

type AddressField = "street" | "city" | "zip";
const REQUIRED: { field: AddressField; message: string }[] = [
  { field: "street", message: "Enter a street address." },
  { field: "city", message: "Enter a city." },
  { field: "zip", message: "Enter a 5-digit ZIP code." },
];

export function Checkout() {
  const { lines, totals, promoCode, dispatch } = useStore();
  const navigate = useNavigate();
  const [details, setDetails] = useState<DeliveryDetails>({
    street: "",
    apartment: "",
    city: "",
    zip: "",
    slot: SLOTS[1],
    payment: PAYMENTS[0].id,
  });
  const [errors, setErrors] = useState<Partial<Record<AddressField, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { account } = useAccount();

  // A signed-in shopper's saved address fills the fields they have not typed in yet. The session
  // can arrive after the screen opens, so never overwrite what is already there.
  const savedAddress = account?.address;
  useEffect(() => {
    if (!savedAddress) return;
    setDetails((d) => ({
      ...d,
      street: d.street || savedAddress.street,
      apartment: d.apartment || savedAddress.apartment,
      city: d.city || savedAddress.city,
      zip: d.zip || savedAddress.zip,
    }));
  }, [savedAddress]);
  const refs = {
    street: useRef<HTMLInputElement>(null),
    city: useRef<HTMLInputElement>(null),
    zip: useRef<HTMLInputElement>(null),
  };

  // Placing an order empties the cart before the route changes; send the shopper on to
  // that order rather than back to an empty cart.
  const placedNumber = useRef<string | null>(null);

  if (lines.length === 0) {
    return <Navigate to={placedNumber.current ? `/order/${placedNumber.current}` : "/cart"} replace />;
  }
  // Checkout needs an account. Sign-in is an in-app route, so the cart survives the trip.
  if (account === null) return <Navigate to="/sign-in?next=/checkout" replace />;
  if (account === undefined) return <ScreenHeader title="Checkout" backTo="/cart" backLabel="cart" />;

  const unavailable = lines.filter((line) => !line.product.inStock);
  const blocked = unavailable.length > 0;

  function update<K extends keyof DeliveryDetails>(key: K, value: DeliveryDetails[K]) {
    setDetails((d) => ({ ...d, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function placeOrder(event: FormEvent) {
    event.preventDefault();
    if (blocked || submitting) return;

    const nextErrors: Partial<Record<AddressField, string>> = {};
    for (const { field, message } of REQUIRED) {
      const value = details[field].trim();
      const invalid = field === "zip" ? !/^\d{5}$/.test(value) : value === "";
      if (invalid) nextErrors[field] = message;
    }
    setErrors(nextErrors);
    const firstInvalid = REQUIRED.find(({ field }) => nextErrors[field]);
    if (firstInvalid) {
      refs[firstInvalid.field].current?.focus();
      return;
    }

    // The server prices the order again and gives it its number; the confirmation shows its copy.
    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await placeOrderRequest({
        lines: lines.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        promoCode,
        delivery: details,
      });
      placedNumber.current = order.number;
      dispatch({ type: "placeOrder", order });
      navigate(`/order/${order.number}`);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error));
      setSubmitting(false);
    }
  }

  return (
    <>
      <ScreenHeader title="Checkout" backTo="/cart" backLabel="cart" />
      <form onSubmit={placeOrder} noValidate className="flex flex-1 flex-col" aria-label="Checkout">
        <main className="flex-1 space-y-8 px-4 pt-5 pb-6">
          <section aria-labelledby="address-heading">
            <h2 id="address-heading" className="mb-3 text-[17px] font-semibold tracking-tight">
              Delivery address
            </h2>
            <div className="space-y-3">
              <TextField
                id="street"
                label="Street address"
                autoComplete="address-line1"
                placeholder="245 Valencia St"
                value={details.street}
                error={errors.street}
                inputRef={refs.street}
                onChange={(v) => update("street", v)}
              />
              <TextField
                id="apartment"
                label="Apt, suite or floor (optional)"
                autoComplete="address-line2"
                placeholder="Apt 4B"
                value={details.apartment}
                onChange={(v) => update("apartment", v)}
              />
              <div className="grid grid-cols-[1fr_120px] gap-3">
                <TextField
                  id="city"
                  label="City"
                  autoComplete="address-level2"
                  placeholder="San Francisco"
                  value={details.city}
                  error={errors.city}
                  inputRef={refs.city}
                  onChange={(v) => update("city", v)}
                />
                <TextField
                  id="zip"
                  label="ZIP code"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  placeholder="94110"
                  maxLength={5}
                  value={details.zip}
                  error={errors.zip}
                  inputRef={refs.zip}
                  onChange={(v) => update("zip", v)}
                />
              </div>
            </div>
          </section>

          <fieldset>
            <legend className="mb-3 text-[17px] font-semibold tracking-tight">Delivery time</legend>
            <div className="grid grid-cols-2 gap-2">
              {SLOTS.map((slot) => (
                <ChoiceCard key={slot} name="slot" value={slot} checked={details.slot === slot} onSelect={() => update("slot", slot)}>
                  <span className="leading-tight">
                    <span className="block text-[13px] text-ink-secondary">{slot.split(", ")[0]}</span>
                    <span className="tabular block text-[15px] font-medium whitespace-nowrap">{slot.split(", ")[1]}</span>
                  </span>
                </ChoiceCard>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-[17px] font-semibold tracking-tight">Payment</legend>
            <div className="space-y-2">
              {PAYMENTS.map(({ id, icon: Icon }) => (
                <ChoiceCard key={id} name="payment" value={id} checked={details.payment === id} onSelect={() => update("payment", id)}>
                  <span className="flex items-center gap-2.5 text-[15px] font-medium">
                    <Icon className="size-5 text-ink-secondary" strokeWidth={1.75} aria-hidden />
                    {id}
                  </span>
                </ChoiceCard>
              ))}
            </div>
            <p className="mt-2 text-[13px] text-ink-secondary">This is a demo store. No payment is taken.</p>
          </fieldset>

          <section aria-labelledby="order-heading">
            <h2 id="order-heading" className="mb-3 text-[17px] font-semibold tracking-tight">
              Your order
            </h2>
            <ul className="mb-4 space-y-1.5 text-[15px]" aria-label="Order items">
              {lines.map(({ product, quantity }) => (
                <li key={product.id} className="flex justify-between gap-4">
                  <span className={cn(!product.inStock && "text-ink-secondary line-through")}>
                    <span className="tabular text-ink-secondary">{quantity} ×</span> {product.name}
                  </span>
                  <span className="tabular">{formatUSD(product.priceCents * quantity)}</span>
                </li>
              ))}
            </ul>
            <PriceBreakdown totals={totals} />
          </section>
        </main>

        <StickyFooter>
          {blocked && (
            <div role="alert" className="mb-3 rounded-xl border border-danger/30 p-3" data-testid="out-of-stock-block">
              <p className="flex items-start gap-2 text-[14px] text-ink">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" strokeWidth={2} aria-hidden />
                <span>
                  <strong className="font-semibold">
                    {unavailable.map((l) => l.product.name).join(", ")} {unavailable.length === 1 ? "is" : "are"} out of
                    stock.
                  </strong>{" "}
                  Remove {unavailable.length === 1 ? "it" : "them"} to place your order.
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2 pl-6">
                {unavailable.map(({ product }) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => dispatch({ type: "remove", productId: product.id })}
                    className="press h-9 rounded-lg border border-line-strong px-3 text-[14px] font-semibold hover:bg-tile"
                  >
                    Remove {product.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {submitError && (
            <p role="alert" className="mb-3 flex items-start gap-2 text-[14px] text-danger" data-testid="order-error">
              <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden />
              <span>Your order wasn’t placed. {submitError}</span>
            </p>
          )}
          <button
            type="submit"
            disabled={blocked || submitting}
            aria-busy={submitting || undefined}
            className={cn(primaryButton, "justify-between")}
          >
            <span>Place order</span>
            <span className="tabular">{formatUSD(totals.totalCents)}</span>
          </button>
        </StickyFooter>
      </form>
    </>
  );
}

function ChoiceCard({
  name,
  value,
  checked,
  onSelect,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2.5 transition-[border-color,background-color] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        checked ? "border-accent bg-accent-subtle" : "border-line-strong hover:bg-tile",
      )}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          "flex size-[18px] shrink-0 items-center justify-center rounded-full border-2",
          checked ? "border-accent" : "border-line-strong",
        )}
      >
        {checked && <span className="size-2 rounded-full bg-accent" />}
      </span>
      {children}
    </label>
  );
}
