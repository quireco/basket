# Basket

A small mobile-first grocery delivery web app: browse, cart, checkout and order confirmation.
It has fixed product data. Anyone can browse and fill a cart; checkout needs an account. The cart
lives in the browser's memory, so a page reload empties it. A small Node API signs shoppers in with
[better-auth](https://better-auth.com), places orders and returns them. It
keeps accounts, sessions and orders in memory, so restarting it signs everyone out and leaves only
the seeded test accounts. There is no database.

## Start here

Basket is set up for [Quire](https://quire.sh), which checks a change in the running app and posts
what it saw. You need Node 22.18 or later, pnpm, Google Chrome and this repository on your own
GitHub account, as a repository of its own and not a fork.

1. **Run the app.**

   ```sh
   pnpm install
   pnpm dev        # http://127.0.0.1:5173
   ```

2. **Connect Quire.** Sign up at [quire.sh](https://quire.sh). Under
   [Settings → Integrations](https://quire.sh/dashboard?settings=integrations) choose
   **Connect GitHub** and install the Quire app on this repository. GitHub needs nothing else:
   there is no workflow file to add and no secret to set.

   To also run checks from this machine, choose how Runs get their model, for example your
   ChatGPT subscription, and sign in:

   ```sh
   npx @quireco/cli login
   npx @quireco/cli doctor
   ```

3. **Change something.** Add a feature or fix something, by hand or with a coding agent, which
   reads `AGENTS.md`. [Things to try](#things-to-try) has suggestions.

4. **Open a pull request.** Describe what a shopper can now do or see: that description is the
   claim Quire checks. A few minutes later Quire comments with what it saw in the running app.
   Each push to the pull request runs it again and updates that comment.

5. **Merge it.** On `main`, Quire checks what the new commits changed for a shopper, and that
   checkout still works. Those results are under Trails in Quire.

6. **File an issue** in a shopper's words. Quire tries to reproduce it and comments with the
   result.

7. **Fix it.** Open a pull request that says `Fixes #N`. Quire runs on that issue's Trail, so it
   has to show the bug it reproduced is gone.

To get a check before you push, ask from your branch. Quire starts its own copy of the app from
`.quire/target.yaml` and stops it afterwards:

```sh
npx @quireco/cli run --trail my-change -- "What a shopper should now be able to do"
```

On GitHub, Quire starts the same copy in a sandbox of its own:

| When | Trail |
| --- | --- |
| A pull request is opened or pushed to | `issue-N` for each issue it fixes, else `pr-N` |
| A commit lands on `main` | `changelog`, and one for each file in `.quire/trails/` |
| An issue is opened | `issue-N` |

Quire acts on a repository whose `main` has `.quire/target.yaml`, which says how to start Basket.
`.quire/setup` installs what that needs. Each file in `.quire/trails/` is a standing check: its
text is the request, and it runs on every commit to `main`. `.quire/runbook.md` tells Quire how to
use Basket. Keep it true when you change what the app does.

## Run it

```sh
pnpm install
pnpm dev        # http://127.0.0.1:5173, with the API on 127.0.0.1:8787
pnpm test       # unit tests
```

It needs Node 22.18 or later, which runs the API's TypeScript directly. `pnpm dev` and
`pnpm preview` start the API, wait until it answers, then start Vite, which forwards `/api` to it.
Set `BASKET_API_PORT` to run the API on another port, for example to run two copies at once.
`pnpm build` typechecks and builds to `dist/`; `pnpm preview` serves the build on port 4173.

The app is designed for a 390×844 phone viewport. On wider screens it sits in a centred
phone-width column.

## Tests

| Command | What runs | What it proves |
| --- | --- | --- |
| `pnpm typecheck` | TypeScript | The code type-checks. |
| `pnpm test` | Vitest, about 5 s | The money rules in `src/pricing.ts` and the API in `server/` give the right answers. It includes property-based tests (`*.property.test.ts`): fast-check generates hundreds of carts and codes, and when one breaks a rule it shrinks it to the smallest example, such as `[3500,null]` for a free-delivery boundary off by a cent. |

Neither opens a screen. What a shopper sees is checked by Quire in the running app.

## Where things live

- `src/pricing.ts`: every money rule (delivery fee, free-delivery threshold, promo codes, totals,
  formatting). Amounts are integer cents throughout.
- `src/products.ts`: categories, products (including which are out of stock) and the
  "Buy again" past order.
- `src/store.tsx`: cart, promo and placed-order state.
- `src/screens/`: `Browse`, `Cart`, `Checkout`, `Confirmation`.
- `src/api.ts`: the browser's calls to the API.
- `src/account.tsx`: the signed-in account, read from the API when the app starts.
- `src/screens/`: also `SignIn` and `Account`.
- `server/`: the API. It prices each order itself with `src/pricing.ts` and `src/products.ts`.
  `server/accounts.ts` holds the test accounts and their past orders.
- `*.test.ts`: unit tests, run with Vitest.

## API

- `GET /api/health` answers `{"ok":true}`.
- `POST /api/orders` takes the cart's lines (`productId`, `quantity`), the promo code and the
  delivery details, prices the order, and answers 201 with it, including its `BK-NNNNNN` number.
  It refuses out-of-stock items (409) and invalid lines or addresses (400).
- `GET /api/orders/:number` returns an order, or 404. An account's order is only visible while
  signed in to that account.
- `GET /api/orders` returns the signed-in account's orders, newest first.
- Sign-in is better-auth's, under `/api/auth` (`sign-in/email`, `sign-up/email`, `sign-out`),
  configured in `server/auth.ts`. `GET /api/session` returns the account, with its saved address,
  or `null`. Every `/api/orders` request needs a signed-in session.

Errors are `{"error":{"code":"…","message":"…"}}`. Checkout shows the message under
"Your order wasn’t placed."

## Test accounts

| Account | Has |
| --- | --- |
| `maya@basket.test` (Maya Chen) | a saved address, which checkout fills in, and two past orders |
| `sam@basket.test` (Sam Rivera) | nothing yet |

Both sign in with the local password `password1234`. Basket only
ever holds throwaway data in memory. `Create an account` on the sign-in screen makes more.

To sign in without the form, open the bootstrap route:

```text
http://127.0.0.1:5173/dev/auth/bootstrap?email=maya%40basket.test&redirect=%2Faccount
```

Without an `@basket.test` email it makes a new, empty `quire-qa-…@basket.test` account. It answers
only requests addressed to `localhost`, `127.0.0.1` or an Amp orb portal, so a Basket deployed
anywhere public would answer 404.

## Pricing rules

- Total = item subtotal + delivery fee − promo discount, shown in USD with 2 decimals.
- Delivery fee is $2.99, free when the subtotal is $35.00 or more.
- `FRESH10`: 10% off the subtotal, capped at $5.00.
- `SAVE5`: $5.00 off orders with a subtotal of $25.00 or more.
- `OLD20`: expired; shows "This code expired."
- Any other code shows an error.

## Stock

Hass avocados and Butter croissants are out of stock. They can't be added from the shop, but the
"Buy again" order on the home screen includes avocados. If an unavailable item is in the cart,
checkout disables Place order and offers a button to remove it.

## Stable hooks for automation

Controls use accessible names, for example `Add Bananas to cart`, `Increase quantity of Bananas`,
`Remove Bananas`, `Cart, 3 items`, the `Promo code` field with `Apply`, `Remove Hass avocados` and
`Place order`. Price rows carry `data-testid` values: `summary-subtotal`, `summary-delivery`,
`summary-discount`, `summary-total`, plus `order-number` on the confirmation screen.

## Things to try

Suggestions only; build or fix anything you like.

Features a shopper would notice:

- A search box on the home screen.
- A note for the courier at checkout, shown again on the confirmation screen.
- A tip for the courier, added to the total.
- A button that empties the cart.

Things shoppers have said. File one as an issue in your own words and see whether it can be
reproduced, or go looking for it with the tests above:

- "SAVE5 kept telling me to add more after I had already added more."
- "Buy again put sold-out avocados in my basket."
- "The total looked wrong at checkout."
