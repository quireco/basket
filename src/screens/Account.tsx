import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { useAccount } from "../account";
import { fetchMyOrders } from "../api";
import { formatUSD } from "../pricing";
import type { PlacedOrder } from "../store";
import { ScreenHeader, secondaryButton } from "../ui";

export function Account() {
  const { account, signOut } = useAccount();
  const [signedOut, setSignedOut] = useState(false);
  // undefined while loading; null when the list could not be loaded.
  const [orders, setOrders] = useState<PlacedOrder[] | null | undefined>(undefined);

  const email = account?.email;
  useEffect(() => {
    if (!email) return;
    const controller = new AbortController();
    fetchMyOrders(controller.signal).then(setOrders, () => {
      if (!controller.signal.aborted) setOrders(null);
    });
    return () => controller.abort();
  }, [email]);

  if (account === undefined) return <ScreenHeader title="Account" backTo="/" backLabel="shop" />;
  // Signing out clears the account, which lands here: send that shopper to the shop, not to sign-in.
  if (account === null) return <Navigate to={signedOut ? "/" : "/sign-in?next=/account"} replace />;

  async function handleSignOut() {
    setSignedOut(true);
    await signOut().catch(() => setSignedOut(false));
  }

  const { address } = account;

  return (
    <>
      <ScreenHeader title="Account" backTo="/" backLabel="shop" />
      <main className="flex-1 space-y-8 px-4 pt-5 pb-8">
        <section>
          <h2 className="text-[22px] font-bold tracking-tight">{account.name}</h2>
          <p className="text-[15px] text-ink-secondary">
            Signed in as <span data-testid="signed-in-email">{account.email}</span>
          </p>
        </section>

        <section aria-labelledby="address-heading">
          <h2 id="address-heading" className="mb-2 text-[17px] font-semibold tracking-tight">
            Saved address
          </h2>
          {address ? (
            <p className="text-[15px]" data-testid="saved-address">
              {address.street}
              {address.apartment && `, ${address.apartment}`}
              <br />
              {address.city} {address.zip}
            </p>
          ) : (
            <p className="text-[15px] text-ink-secondary">No saved address. Checkout asks for one.</p>
          )}
        </section>

        <section aria-labelledby="orders-heading">
          <h2 id="orders-heading" className="mb-2 text-[17px] font-semibold tracking-tight">
            Your orders
          </h2>
          {orders === undefined && <p className="text-[15px] text-ink-secondary">Loading your orders…</p>}
          {orders === null && <p className="text-[15px] text-danger">We couldn’t load your orders. Try again later.</p>}
          {orders?.length === 0 && <p className="text-[15px] text-ink-secondary">No orders yet.</p>}
          {orders && orders.length > 0 && (
            <ul className="divide-y divide-line border-y border-line" aria-label="Your orders">
              {orders.map((order) => {
                const count = order.lines.reduce((sum, line) => sum + line.quantity, 0);
                return (
                  <li key={order.number}>
                    <Link
                      to={`/order/${order.number}`}
                      className="press -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-tile"
                    >
                      <span>
                        <span className="tabular block text-[15px] font-semibold">{order.number}</span>
                        <span className="text-[13px] text-ink-secondary">
                          {count} {count === 1 ? "item" : "items"} · {order.delivery.slot}
                        </span>
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="tabular text-[15px] font-semibold">{formatUSD(order.totals.totalCents)}</span>
                        <ChevronRight className="size-4 text-ink-secondary" strokeWidth={2} aria-hidden />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <button type="button" onClick={handleSignOut} className={secondaryButton}>
          Sign out
        </button>
      </main>
    </>
  );
}
