import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";
import { priceCart, type CartTotals } from "./pricing";
import { PRODUCTS_BY_ID, type Product } from "./products";

export const MAX_QUANTITY = 20;

export type CartLine = { product: Product; quantity: number };

export type DeliveryDetails = {
  street: string;
  apartment: string;
  city: string;
  zip: string;
  slot: string;
  payment: string;
};

export type PlacedOrder = {
  number: string;
  lines: { name: string; unit: string; quantity: number; lineCents: number }[];
  totals: CartTotals;
  delivery: DeliveryDetails;
};

type State = {
  quantities: Record<string, number>;
  promoCode: string | null;
  lastOrder: PlacedOrder | null;
};

type Action =
  | { type: "add"; productId: string; quantity?: number }
  | { type: "setQuantity"; productId: string; quantity: number }
  | { type: "remove"; productId: string }
  | { type: "applyPromo"; code: string }
  | { type: "removePromo" }
  | { type: "placeOrder"; order: PlacedOrder };

const initialState: State = { quantities: {}, promoCode: null, lastOrder: null };

function clamp(quantity: number) {
  return Math.max(0, Math.min(MAX_QUANTITY, quantity));
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "add": {
      const next = clamp((state.quantities[action.productId] ?? 0) + (action.quantity ?? 1));
      return { ...state, quantities: { ...state.quantities, [action.productId]: next } };
    }
    case "setQuantity": {
      const quantities = { ...state.quantities };
      const next = clamp(action.quantity);
      if (next === 0) delete quantities[action.productId];
      else quantities[action.productId] = next;
      return { ...state, quantities };
    }
    case "remove": {
      const quantities = { ...state.quantities };
      delete quantities[action.productId];
      return { ...state, quantities };
    }
    case "applyPromo":
      return { ...state, promoCode: action.code };
    case "removePromo":
      return { ...state, promoCode: null };
    case "placeOrder":
      return { quantities: {}, promoCode: null, lastOrder: action.order };
  }
}

type Store = {
  lines: CartLine[];
  itemCount: number;
  totals: CartTotals;
  promoCode: string | null;
  lastOrder: PlacedOrder | null;
  quantityOf: (productId: string) => number;
  dispatch: React.Dispatch<Action>;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const store = useMemo<Store>(() => {
    const lines = Object.entries(state.quantities).map(([id, quantity]) => ({
      product: PRODUCTS_BY_ID[id],
      quantity,
    }));
    const totals = priceCart(
      lines.map((line) => ({ priceCents: line.product.priceCents, quantity: line.quantity })),
      state.promoCode,
    );
    return {
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      totals,
      promoCode: state.promoCode,
      lastOrder: state.lastOrder,
      quantityOf: (productId) => state.quantities[productId] ?? 0,
      dispatch,
    };
  }, [state]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
