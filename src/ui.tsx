import { ChevronLeft, CircleAlert, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { formatUSD, type CartTotals } from "./pricing";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export const primaryButton =
  "press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[16px] font-semibold text-white hover:bg-accent-hover disabled:bg-line disabled:text-ink-disabled";

export const secondaryButton =
  "press inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 text-[15px] font-semibold text-ink hover:bg-tile";

export function ScreenHeader({ title, backTo, backLabel }: { title: string; backTo: string; backLabel: string }) {
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b border-line bg-surface/95 px-1.5 backdrop-blur">
      <Link
        to={backTo}
        aria-label={`Back to ${backLabel}`}
        className="press flex size-11 items-center justify-center rounded-xl text-ink hover:bg-tile"
      >
        <ChevronLeft className="size-6" strokeWidth={2} aria-hidden />
      </Link>
      <h1 className="text-[17px] font-semibold tracking-tight">{title}</h1>
    </header>
  );
}

export function StickyFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t border-line bg-surface px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

export function QuantityStepper({
  name,
  quantity,
  onChange,
  max,
  className,
}: {
  name: string;
  quantity: number;
  onChange: (next: number) => void;
  max: number;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={`Quantity of ${name}`}
      className={cn("flex h-10 items-center justify-between rounded-xl bg-tile", className)}
    >
      <button
        type="button"
        aria-label={`Decrease quantity of ${name}`}
        onClick={() => onChange(quantity - 1)}
        className="press flex size-10 items-center justify-center rounded-xl text-ink hover:bg-line"
      >
        <Minus className="size-4" strokeWidth={2.25} aria-hidden />
      </button>
      <span className="tabular min-w-6 text-center text-[15px] font-semibold" data-testid={`qty-${name}`}>
        {quantity}
      </span>
      <button
        type="button"
        aria-label={`Increase quantity of ${name}`}
        onClick={() => onChange(quantity + 1)}
        disabled={quantity >= max}
        className="press flex size-10 items-center justify-center rounded-xl text-ink hover:bg-line disabled:text-ink-disabled"
      >
        <Plus className="size-4" strokeWidth={2.25} aria-hidden />
      </button>
    </div>
  );
}

function Row({ label, value, testId, strong }: { label: ReactNode; value: string; testId: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong && "pt-3 text-[17px] font-semibold")}>
      <dt className={strong ? "text-ink" : "text-ink-secondary"}>{label}</dt>
      <dd className="tabular text-ink" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

export function PriceBreakdown({ totals, totalLabel = "Total" }: { totals: CartTotals; totalLabel?: string }) {
  const appliedCode = totals.promo?.status === "applied" ? totals.promo.code : null;
  return (
    <dl className="space-y-2 text-[15px]" aria-label="Price breakdown">
      <Row label="Subtotal" value={formatUSD(totals.subtotalCents)} testId="summary-subtotal" />
      <Row
        label="Delivery fee"
        value={totals.deliveryFeeCents === 0 ? "Free" : formatUSD(totals.deliveryFeeCents)}
        testId="summary-delivery"
      />
      {totals.discountCents > 0 && (
        <Row
          label={`Promo${appliedCode ? ` (${appliedCode})` : ""}`}
          value={`−${formatUSD(totals.discountCents)}`}
          testId="summary-discount"
        />
      )}
      <div className="border-t border-line">
        <Row label={totalLabel} value={formatUSD(totals.totalCents)} testId="summary-total" strong />
      </div>
    </dl>
  );
}

export function ProductThumb({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      src={src}
      alt={alt}
      width={64}
      height={64}
      className={cn("shrink-0 rounded-lg bg-tile object-cover outline-1 -outline-offset-1 outline-black/10", className)}
    />
  );
}

// A labelled text input with its own hint and error lines, both read out with the field.
export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  inputRef,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  inputRef?: React.Ref<HTMLInputElement>;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id">) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] font-medium">
        {label}
      </label>
      <input
        id={id}
        name={id}
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-full rounded-xl border bg-surface px-3 text-[16px] placeholder:text-ink-disabled focus-visible:outline-offset-0",
          error ? "border-danger" : "border-line-strong",
        )}
        {...rest}
      />
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1.5 text-[13px] text-danger">
          <CircleAlert className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-[13px] text-ink-secondary">
          {hint}
        </p>
      )}
    </div>
  );
}
