# Basket

A grocery app: a React and Vite front end in `src/` and a small Node API in `server/`. `README.md` describes the screens, the pricing rules, the test accounts and the tests.

## Commands

- `pnpm dev` serves the app on http://127.0.0.1:5173 with its API on port 8787. Both ports are fixed, so a second copy does not start while one is running.
- `pnpm typecheck` and `pnpm test` take a few seconds. Run both before you call a change done.

## Where a change goes

- Every money rule lives in `src/pricing.ts`, in integer cents. The API prices each order with the same file, so a screen never computes a price of its own.
- Cart and promo state live in `src/store.tsx`, in memory. A page load empties the cart, and so does saving a source file while the app runs.
- Give every new control an accessible name and every new price row a `data-testid`. Quire finds them that way.

## When behaviour changes

- `.quire/runbook.md` tells Quire how to use Basket: the names of the controls, the text each case shows and the amounts to expect. When you rename a control, add a screen or change what the app does in a case the runbook describes, change the runbook in the same commit.
- A test that states the old behaviour changes with the requirement. Say in the pull request which test you changed and why.

## Pull requests

Quire checks every pull request in the running app and comments with what it saw. It reads the title and description as the claim to check, so write the description as what a shopper can now do or see: the steps, and the exact text and amounts on screen. When the change fixes an issue, write `Fixes #N` in the description; Quire then runs on that issue's Trail and has to show the bug gone.

## Proof before the pull request

- When the user asks for a check from Quire before they push, run `npx @quireco/cli run --trail <short-name> -- "<what a shopper should now be able to do>"`. Quire starts its own copy of the app from `.quire/target.yaml` and stops it afterwards. A Run takes a few minutes.
