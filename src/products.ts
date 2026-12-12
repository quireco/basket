export type CategoryId = "produce" | "dairy" | "bakery" | "pantry" | "drinks";

export const CATEGORIES: { id: CategoryId; name: string }[] = [
  { id: "produce", name: "Produce" },
  { id: "dairy", name: "Dairy & eggs" },
  { id: "bakery", name: "Bakery" },
  { id: "pantry", name: "Pantry" },
  { id: "drinks", name: "Drinks" },
];

export type Product = {
  id: string;
  name: string;
  unit: string;
  priceCents: number;
  category: CategoryId;
  image: string;
  inStock: boolean;
};

const img = (slug: string) => `/products/${slug}.webp`;

export const PRODUCTS: Product[] = [
  { id: "bananas", name: "Bananas", unit: "1 bunch, about 5", priceCents: 199, category: "produce", image: img("bananas"), inStock: true },
  { id: "avocados", name: "Hass avocados", unit: "2 ct", priceCents: 349, category: "produce", image: img("avocados"), inStock: false },
  { id: "strawberries", name: "Strawberries", unit: "1 lb", priceCents: 499, category: "produce", image: img("strawberries"), inStock: true },
  { id: "tomatoes", name: "Vine tomatoes", unit: "1 lb", priceCents: 329, category: "produce", image: img("tomatoes"), inStock: true },
  { id: "lemons", name: "Lemons", unit: "4 ct", priceCents: 279, category: "produce", image: img("lemons"), inStock: true },
  { id: "broccoli", name: "Broccoli", unit: "1 head", priceCents: 249, category: "produce", image: img("broccoli"), inStock: true },
  { id: "milk", name: "Organic whole milk", unit: "32 fl oz", priceCents: 379, category: "dairy", image: img("milk"), inStock: true },
  { id: "eggs", name: "Free-range eggs", unit: "12 ct", priceCents: 549, category: "dairy", image: img("eggs"), inStock: true },
  { id: "yogurt", name: "Greek yogurt", unit: "16 oz", priceCents: 449, category: "dairy", image: img("yogurt"), inStock: true },
  { id: "manchego", name: "Aged Manchego", unit: "8 oz", priceCents: 799, category: "dairy", image: img("manchego"), inStock: true },
  { id: "sourdough", name: "Sourdough loaf", unit: "24 oz", priceCents: 649, category: "bakery", image: img("sourdough"), inStock: true },
  { id: "croissants", name: "Butter croissants", unit: "4 ct", priceCents: 599, category: "bakery", image: img("croissants"), inStock: false },
  { id: "pasta", name: "Bronze-cut pasta", unit: "1 lb", priceCents: 299, category: "pantry", image: img("pasta"), inStock: true },
  { id: "olive-oil", name: "Extra virgin olive oil", unit: "500 ml", priceCents: 999, category: "pantry", image: img("olive-oil"), inStock: true },
  { id: "coffee", name: "Whole bean coffee", unit: "12 oz", priceCents: 1149, category: "drinks", image: img("coffee"), inStock: true },
  { id: "orange-juice", name: "Orange juice", unit: "52 fl oz", priceCents: 479, category: "drinks", image: img("orange-juice"), inStock: true },
];

export const PRODUCTS_BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

// A past order the shopper can add back in one tap. Avocados have since sold out,
// which is how an unavailable item can end up in the cart.
export const LAST_ORDER = {
  placedOn: "Oct 28",
  items: [
    { productId: "bananas", quantity: 1 },
    { productId: "avocados", quantity: 1 },
    { productId: "milk", quantity: 1 },
    { productId: "eggs", quantity: 1 },
  ],
};
