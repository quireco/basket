# Quire runbook

Basket is a mobile-first grocery delivery web app (browse → cart → checkout → confirmation) with fixed product data. A small API server signs shoppers in with better-auth, places orders and returns them; it keeps accounts, sessions and orders in memory. Browsing and the cart work signed out; checkout needs an account.

## Environments and access

### Local dev server or preview build

- Recognize it by a `127.0.0.1` or `localhost` URL: port `5173` is the Vite dev server (`pnpm dev`), port `4173` serves the production build (`pnpm preview`). Both ports are strict, so another port is not this app, unless Quire started it from `.quire/target.yaml` on a port it picked.
- Both commands also start the API on `127.0.0.1:8787` and forward `/api` on the app's own origin to it, so the browser only ever calls the app's URL. From `.quire/target.yaml`, the API is its own `api` service on a Quire-picked port, and starting `web` starts it.
- Use a 390×844 phone viewport for every check and every screenshot. Wider screens only show the same app in a centred phone-width column, which hides mobile layout problems.
- Checkout needs a signed-in account; see Test accounts below. Every browser session is its own fixture; there is no shared data to protect, and Quire may create accounts and place as many orders as it needs.
- Cart and promo state live only in the browser's memory. A reload or a typed URL starts an empty cart, so after adding items move between screens only with in-app controls (`Cart, N items`, `Go to checkout`, `Back to cart`). `/checkout` with an empty cart redirects to `/cart`.
- Accounts, sessions and placed orders live in the API's memory until it restarts. `/order/<number>` opens only while signed in to the account that placed it, also after a reload; for anyone else, and for a number the API does not know, it redirects to `/`.
- The session is an HttpOnly cookie, so a reload keeps the shopper signed in while the cart empties. A restart of the API signs everyone out.
- If the URL does not respond or does not show the Basket home screen ("Buy again" card and category tabs), report the target as unreachable. If `GET /api/health` on the app's URL does not answer `{"ok":true}`, the API is not running: Place order then shows "Your order wasn’t placed. We couldn’t reach Basket…". Report that as an environment problem, not an app bug.

### Test accounts

- Quickest: open `/dev/auth/bootstrap?email=<encoded-address>&redirect=<encoded-path-beginning-with-%2F>` in the browser session, for example `/dev/auth/bootstrap?email=maya%40basket.test&redirect=%2Faccount`. It signs in through the same better-auth session as the form, with no password typed. Without an `@basket.test` email it makes a new, empty `quire-qa-…@basket.test` account. It is a page load, so it empties the cart: use it before filling one. It answers only on `localhost`, `127.0.0.1` or an Amp orb portal, on the dev server, the preview build and a copy started from `.quire/target.yaml` alike.
- To check the sign-in form itself (`Sign in` in the header, or `Go to checkout` while signed out), use the Quire test account registered for this origin. Never ask for a password, type one into a report or look for one in the repository. If none is registered, report the form check as blocked, not as an app bug.
- `Create an account` on the sign-in screen makes a new account with any name, email and a password of 8 or more characters.

| Account | Who it is | What it has |
| --- | --- | --- |
| `maya@basket.test` | Maya Chen, a returning shopper | A saved address (245 Valencia St, Apt 4B, San Francisco 94110) and two past orders: `BK-219830` (4 items, FRESH10, total $31.30) and `BK-204517` (5 items, total $22.74) |
| `sam@basket.test` | Sam Rivera, a new shopper | No saved address and no orders |

Two seeded accounts exist so a check can show that one account cannot see the other's orders.

## Verification paths

Read price rows by `data-testid`: `summary-subtotal`, `summary-delivery` (shows `Free` at zero), `summary-discount` (only when a discount applies) and `summary-total`. Prices are in `src/products.ts`; money rules are in `src/pricing.ts` and summarized in `README.md`.

### Checkout

- Entry point: `/`, fresh session, signed in first through `/dev/auth/bootstrap` (as `sam@basket.test` for an empty address form, or `maya@basket.test` for a filled one). Signed out, `Go to checkout` opens `/sign-in?next=/checkout`, which returns to checkout with the cart kept after signing in.
- Safe actions: `Add <Product> to cart`, the `Increase quantity of <Product>` / `Decrease quantity of <Product>` stepper, open the cart, `Go to checkout`, fill Street address, City and a 5-digit ZIP code, choose a delivery slot and payment, then `Place order`. No payment is taken. Stop on the confirmation screen.
- Success signal: `POST /api/orders` answers 201; the route is `/order/BK-NNNNNN` and shows "Order placed"; `order-number` matches the route and the response's `number`; the ordered items and "Total paid" match the cart and the response's `totals.totalCents`; `order-slot` shows the chosen slot.
- Empty or invalid address fields show "Enter a street address.", "Enter a city." or "Enter a 5-digit ZIP code.", move focus to the first invalid field and do not navigate.

### Pricing and promo codes

- Entry point: `/cart`, reached in-app after adding items chosen to land on the boundary under test.
- Delivery is $2.99 below a $35.00 subtotal and `Free` at $35.00 or more.
- `FRESH10` takes 10% off the subtotal, capped at $5.00. `SAVE5` takes $5.00 off at a $25.00+ subtotal and is rejected below it with "Add $X more to use SAVE5…"; if the subtotal later drops under $25, the applied code shows "No longer applies." and gives no discount. `OLD20` shows "This code expired."; unknown codes show "This code isn’t valid…". Codes are trimmed and case-insensitive.
- Total = subtotal + delivery − discount, to the cent.

### Out-of-stock items

- Hass avocados and Butter croissants are out of stock and show a disabled "Out of stock" button in the shop.
- `Add all 4 items to cart` in "Buy again" adds bananas, avocados, milk and eggs (subtotal $14.76). On checkout, `out-of-stock-block` names avocados and `Place order` is disabled until `Remove Hass avocados` is used (then subtotal $11.27, total $14.26).

### Sign-in and account

- Entry point: `/`, then the `Sign in` link in the header, or `Go to checkout` while signed out, which returns to checkout with the cart kept.
- Safe actions: sign in and out as often as needed, and place orders on either account.
- Success signal: signing in lands on `/account` (or the page it came from), and `/account` shows `signed-in-email` with the account's email, its saved address (`saved-address`) and "Your orders". The header link reads `Your account` instead of `Sign in`.
- Signed in as Maya, checkout fills Street address, Apt, City and ZIP code from the saved address without overwriting anything already typed. Orders placed while signed in appear first in "Your orders".
- A wrong password shows "That email and password don’t match an account." and stays on `/sign-in`. `Sign out` on `/account` returns to `/`, and the header shows `Sign in` again.

### Orders API

- Entry point: the app's own URL, under `/api`. Every response is JSON; an error is `{"error":{"code","message"}}` with a 4xx status.
- `GET /api/health` answers `{"ok":true}`.
- Every `/api/orders` request needs a signed-in session and answers 401 `not_signed_in` without one.
- `POST /api/orders` takes `{"lines":[{"productId","quantity"}],"promoCode","delivery":{"street","apartment","city","zip","slot","payment"}}`, with product ids from `src/products.ts`. It prices the order itself with the rules in `src/pricing.ts`, ignores any price or total sent with it, and answers 201 with the order. It refuses an out-of-stock item (409 `out_of_stock`), an unknown product, a quantity outside 1–20 or a line listed twice, and a missing street, city or 5-digit ZIP (400).
- `GET /api/orders/<number>` answers 200 with that order, or 404 when it does not exist or belongs to an account other than the signed-in one.
- `GET /api/orders` answers the signed-in account's orders, newest first, or 401 when signed out.
- Sign-in is better-auth under `/api/auth`: `POST /api/auth/sign-in/email` with `{"email","password"}` (401 for a wrong password), `POST /api/auth/sign-up/email` with `{"name","email","password"}`, and `POST /api/auth/sign-out`, which ends the session on the server so the old cookie stops working. Its errors are `{"code","message"}`. The session cookie is `better-auth.session_token`. `GET /api/session` answers `{"account": {"email","name","address"}}` or `{"account": null}`.
- Safe actions: any request. Orders are throwaway, and a restart of the API empties them back to the seeded past orders. Read requests and responses from the browser's network log, or call the API directly with `curl`.

## Trusted checks

- `pnpm typecheck`: proves only that the code type-checks.
- `pnpm build`: typecheck plus production build into `dist/`; proves the app compiles, not that it behaves correctly.
- `pnpm test`: Vitest unit tests, including fast-check property tests, for the money rules in `src/pricing.ts` and the orders and sign-in API in `server/`. They prove those rules and endpoints, not any screen; behavior on screen needs browser evidence.
