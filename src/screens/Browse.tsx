import { CircleUserRound, ShoppingBag, ShoppingBasket } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useAccount } from "../account";
import { amountToFreeDelivery, formatUSD } from "../pricing";
import { CATEGORIES, LAST_ORDER, PRODUCTS, PRODUCTS_BY_ID, type CategoryId, type Product } from "../products";
import { MAX_QUANTITY, useStore } from "../store";
import { ProductThumb, QuantityStepper, StickyFooter, cn, primaryButton, secondaryButton } from "../ui";

type Filter = CategoryId | "all";

export function Browse() {
  const { itemCount, totals, dispatch } = useStore();
  const { account } = useAccount();
  const [filter, setFilter] = useState<Filter>("all");
  const [reordered, setReordered] = useState(false);

  const visible = filter === "all" ? PRODUCTS : PRODUCTS.filter((p) => p.category === filter);
  const heading = filter === "all" ? "All groceries" : CATEGORIES.find((c) => c.id === filter)!.name;
  const toFree = amountToFreeDelivery(totals.subtotalCents);

  function reorder() {
    for (const item of LAST_ORDER.items) dispatch({ type: "add", productId: item.productId, quantity: item.quantity });
    setReordered(true);
  }

  return (
    <>
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between bg-surface/95 px-4 backdrop-blur">
        <Link to="/" className="flex items-center gap-2" aria-label="Basket home">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-white">
            <ShoppingBasket className="size-[18px]" strokeWidth={2.25} aria-hidden />
          </span>
          <span className="text-[20px] font-bold tracking-tight">Basket</span>
        </Link>
        <div className="flex items-center">
          <Link
            to={account ? "/account" : "/sign-in"}
            aria-label={account ? "Your account" : "Sign in"}
            className="press flex size-11 items-center justify-center rounded-xl hover:bg-tile"
          >
            <CircleUserRound className={cn("size-6", account && "text-accent")} strokeWidth={1.75} aria-hidden />
          </Link>
          <Link
            to="/cart"
            aria-label={`Cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}`}
            className="press relative flex size-11 items-center justify-center rounded-xl hover:bg-tile"
          >
            <ShoppingBag className="size-6" strokeWidth={1.75} aria-hidden />
            {itemCount > 0 && (
              <span className="tabular absolute top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      <main className="flex-1 pb-8">
        <h1 className="sr-only">Shop groceries</h1>

        <section aria-labelledby="buy-again" className="mx-4 mt-2 rounded-2xl border border-line p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="buy-again" className="text-[15px] font-semibold">
                Buy again
              </h2>
              <p className="text-[13px] text-ink-secondary">Your order from {LAST_ORDER.placedOn}</p>
            </div>
            <div className="flex -space-x-2" aria-hidden>
              {LAST_ORDER.items.map((item) => (
                <ProductThumb
                  key={item.productId}
                  src={PRODUCTS_BY_ID[item.productId].image}
                  alt=""
                  className="size-9 rounded-full ring-2 ring-surface"
                />
              ))}
            </div>
          </div>
          <button type="button" onClick={reorder} className={cn(secondaryButton, "mt-3 h-10 w-full")}>
            Add all {LAST_ORDER.items.length} items to cart
          </button>
          <p role="status" className="sr-only">
            {reordered ? "Items from your last order were added to your cart." : ""}
          </p>
        </section>

        <nav aria-label="Categories" className="mt-5 border-b border-line">
          <ul className="no-scrollbar flex gap-5 overflow-x-auto px-4">
            {[{ id: "all" as const, name: "All" }, ...CATEGORIES].map((c) => {
              const selected = filter === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setFilter(c.id)}
                    className={cn(
                      "relative h-11 whitespace-nowrap text-[15px] font-medium transition-colors duration-150",
                      selected ? "text-ink" : "text-ink-secondary hover:text-ink",
                    )}
                  >
                    {c.name}
                    {selected && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section aria-labelledby="grid-heading" className="px-4 pt-4">
          <div className="mb-3 flex items-baseline gap-1.5">
            <h2 id="grid-heading" className="text-[17px] font-semibold tracking-tight">
              {heading}
            </h2>
            <span className="tabular text-[15px] text-ink-secondary">
              {visible.length} {visible.length === 1 ? "item" : "items"}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6">
            {visible.map((product) => (
              <ProductTile key={product.id} product={product} />
            ))}
          </ul>
        </section>
      </main>

      {itemCount > 0 && (
        <StickyFooter>
          <p className="mb-2 text-center text-[13px] text-ink-secondary" data-testid="free-delivery-hint">
            {toFree > 0 ? (
              <>
                Add <span className="tabular font-semibold text-ink">{formatUSD(toFree)}</span> more for free delivery
              </>
            ) : (
              "Free delivery on this order"
            )}
          </p>
          <Link to="/cart" className={cn(primaryButton, "justify-between")}>
            <span>View cart</span>
            <span className="tabular">{formatUSD(totals.subtotalCents)}</span>
          </Link>
        </StickyFooter>
      )}
    </>
  );
}

function ProductTile({ product }: { product: Product }) {
  const { quantityOf, dispatch } = useStore();
  const quantity = quantityOf(product.id);

  return (
    <li>
      <article aria-label={product.name} data-testid={`product-${product.id}`}>
        <div className="relative aspect-square overflow-hidden rounded-xl bg-tile">
          <img
            src={product.image}
            alt={product.name}
            width={480}
            height={480}
            loading="lazy"
            className={cn("size-full object-cover", !product.inStock && "opacity-45 grayscale")}
          />
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-xl outline-1 -outline-offset-1 outline-black/10" />
          {!product.inStock && (
            <span className="absolute top-2 left-2 rounded-md bg-surface px-2 py-1 text-[12px] font-semibold text-ink shadow-[0_1px_2px_oklch(0_0_0/0.12)]">
              Out of stock
            </span>
          )}
        </div>
        <p className="tabular mt-2 text-[16px] font-semibold">{formatUSD(product.priceCents)}</p>
        <h3 className="text-[14px] leading-snug text-ink [text-wrap:pretty]">{product.name}</h3>
        <p className="text-[13px] text-ink-secondary">{product.unit}</p>
        <div className="mt-2">
          {!product.inStock ? (
            <button
              type="button"
              disabled
              className="flex h-10 w-full items-center justify-center rounded-xl bg-tile text-[14px] font-semibold text-ink-disabled"
            >
              Out of stock
            </button>
          ) : quantity > 0 ? (
            <QuantityStepper
              name={product.name}
              quantity={quantity}
              max={MAX_QUANTITY}
              onChange={(next) => dispatch({ type: "setQuantity", productId: product.id, quantity: next })}
            />
          ) : (
            <button
              type="button"
              aria-label={`Add ${product.name} to cart`}
              onClick={() => dispatch({ type: "add", productId: product.id })}
              className="press flex h-10 w-full items-center justify-center rounded-xl border border-line-strong text-[14px] font-semibold text-accent hover:bg-accent-subtle"
            >
              Add
            </button>
          )}
        </div>
      </article>
    </li>
  );
}
