import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { fetchOrder } from "../api";
import { formatUSD } from "../pricing";
import { useStore, type PlacedOrder } from "../store";
import { PriceBreakdown, StickyFooter, primaryButton } from "../ui";

export function Confirmation() {
  const { number = "" } = useParams();
  const { lastOrder: placed } = useStore();
  const justPlaced = placed?.number === number ? placed : null;
  // An order from an earlier session, or after a reload, comes from the server. null: not found.
  const [fetched, setFetched] = useState<PlacedOrder | null | undefined>(undefined);

  useEffect(() => {
    if (justPlaced) return;
    const controller = new AbortController();
    setFetched(undefined);
    fetchOrder(number, controller.signal).then(setFetched, () => {
      if (!controller.signal.aborted) setFetched(null);
    });
    return () => controller.abort();
  }, [number, justPlaced]);

  const lastOrder = justPlaced ?? fetched;
  if (lastOrder === null) return <Navigate to="/" replace />;
  if (lastOrder === undefined) {
    return (
      <main className="flex flex-1 items-center justify-center text-[15px] text-ink-secondary" aria-busy>
        Loading your order…
      </main>
    );
  }

  const { delivery } = lastOrder;
  const itemCount = lastOrder.lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <>
      <main className="flex-1 px-4 pt-10 pb-8">
        <CircleCheck className="size-11 text-accent" strokeWidth={1.75} aria-hidden />
        <h1 className="mt-4 text-[28px] leading-tight font-bold tracking-tight">Order placed</h1>
        <p className="mt-1 text-[15px] text-ink-secondary">
          Order number{" "}
          <span className="tabular font-semibold text-ink" data-testid="order-number">
            {lastOrder.number}
          </span>
        </p>

        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-y border-line py-4 text-[15px]">
          <dt className="text-ink-secondary">Arriving</dt>
          <dd className="font-medium" data-testid="order-slot">
            {delivery.slot}
          </dd>
          <dt className="text-ink-secondary">Deliver to</dt>
          <dd className="font-medium">
            {delivery.street}
            {delivery.apartment && `, ${delivery.apartment}`}
            <br />
            {delivery.city} {delivery.zip}
          </dd>
          <dt className="text-ink-secondary">Payment</dt>
          <dd className="font-medium">{delivery.payment}</dd>
        </dl>

        <section aria-labelledby="items-heading" className="mt-6">
          <h2 id="items-heading" className="mb-3 text-[17px] font-semibold tracking-tight">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </h2>
          <ul className="mb-4 space-y-2 text-[15px]" aria-label="Ordered items">
            {lastOrder.lines.map((line) => (
              <li key={line.name} className="flex justify-between gap-4">
                <span>
                  <span className="tabular text-ink-secondary">{line.quantity} ×</span> {line.name}
                  <span className="block text-[13px] text-ink-secondary">{line.unit}</span>
                </span>
                <span className="tabular">{formatUSD(line.lineCents)}</span>
              </li>
            ))}
          </ul>
          <PriceBreakdown totals={lastOrder.totals} totalLabel="Total paid" />
        </section>
      </main>
      <StickyFooter>
        <Link to="/" className={primaryButton}>
          Continue shopping
        </Link>
      </StickyFooter>
    </>
  );
}
