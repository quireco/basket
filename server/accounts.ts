// The test accounts every Basket starts with. They have no passwords: app.ts signs in through
// GET /dev/auth/bootstrap.
import type { Account, OrderRequest } from "../src/api.ts";

export type SeededAccount = Account & {
  // Orders the account placed before this server started, oldest first, with fixed numbers.
  pastOrders: { number: string; request: OrderRequest }[];
};

const mayaAddress = { street: "245 Valencia St", apartment: "Apt 4B", city: "San Francisco", zip: "94110" };

export const ACCOUNTS: SeededAccount[] = [
  {
    email: "maya@basket.test",
    name: "Maya Chen",
    address: mayaAddress,
    pastOrders: [
      {
        number: "BK-204517",
        request: {
          lines: [
            { productId: "bananas", quantity: 2 },
            { productId: "milk", quantity: 1 },
            { productId: "eggs", quantity: 1 },
            { productId: "sourdough", quantity: 1 },
          ],
          promoCode: null,
          delivery: { ...mayaAddress, slot: "Tomorrow, 9–10 AM", payment: "Visa ending in 4242" },
        },
      },
      {
        number: "BK-219830",
        request: {
          lines: [
            { productId: "coffee", quantity: 1 },
            { productId: "olive-oil", quantity: 1 },
            { productId: "strawberries", quantity: 2 },
          ],
          promoCode: "FRESH10",
          delivery: { ...mayaAddress, slot: "Today, 6–7 PM", payment: "Apple Pay" },
        },
      },
    ],
  },
  {
    email: "sam@basket.test",
    name: "Sam Rivera",
    address: null,
    pastOrders: [],
  },
];
