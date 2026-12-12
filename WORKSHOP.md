# Basket workshop

In an hour you will change this app, and Quire will show you proof that the change works in the
running app, on your pull request. Then you will file a bug, watch Quire reproduce it, and fix it.

You need a GitHub account, Node 22.18 or later, pnpm and Google Chrome. A coding agent such as
Amp, Claude Code or Codex helps but is not required.

Each step ends with what you should see. If you do not see it, read
[If Quire stays quiet](#if-quire-stays-quiet).

## 1. Get your own copy (5 minutes)

1. Fork [quireco/basket](https://github.com/quireco/basket) to your own account.
2. In your fork, open **Settings → General → Features** and tick **Issues**. A fork starts with
   them off.
3. Clone your fork and start the app:

   ```sh
   git clone https://github.com/<you>/basket.git
   cd basket
   pnpm install
   pnpm dev
   ```

4. Open http://127.0.0.1:5173 and sign in as `maya@basket.test` with the password
   `password1234`.

**You should see:** the Basket home screen with products you can add to a cart.

## 2. Connect Quire to your copy (3 minutes)

1. Sign up at [quire.sh](https://quire.sh).
2. Open [Settings → Integrations](https://quire.sh/dashboard?settings=integrations) and press
   **Connect GitHub**.
3. On GitHub, install the app on your own account. Choose **Only select repositories** and pick
   your `basket`.

There is no workflow file to add and no secret to set.

**You should see:** the Quire page again, showing your GitHub account as connected.

## 3. Set up Quire on your machine (5 minutes)

This lets you and your coding agent ask Quire for proof before you push. Steps 5 to 8 work
without it, so skip it if you are short on time.

Give your coding agent this prompt, from the `basket` folder:

```text
Set up Quire in this repository with https://skills.quire.sh/setup
```

It signs you in, installs Quire's skills for your agent and checks that Basket starts. When it
asks about GitHub, say you already connected it. When it offers a practice Run, say yes if you
have a few minutes to spare.

Without a coding agent, sign in yourself:

```sh
npx @quireco/cli login
npx @quireco/cli doctor
```

**You should see:** `doctor` end without a failed line.

## 4. Change something (15 minutes)

1. Make a branch: `git switch -c my-change`.
2. Build something a shopper would notice, by hand or with your agent. Use one of the prompts
   below, change one, or write your own.
3. Run `pnpm typecheck` and `pnpm test`.

Prompts to give your coding agent, smallest first:

- **Search.** Touches one screen.

  ```text
  Add a search box labelled "Search groceries" at the top of the home screen. As the shopper
  types, show only the products whose name contains the text, ignoring case. When nothing
  matches, show "No groceries match" followed by what they typed.
  ```

- **Empty the cart.** Touches the cart and its state.

  ```text
  Add an "Empty cart" button to the cart screen. Pressing it asks "Remove all items?" with the
  choices "Empty cart" and "Keep items". After the shopper confirms, the cart shows "Your cart
  is empty" and the cart button on the home screen shows no count.
  ```

- **A note for the courier.** Touches checkout, the API and the confirmation screen.

  ```text
  Add an optional "Note for the courier" field to checkout, limited to 140 characters, with a
  count of the characters left. Save the note with the order and show it on the confirmation
  screen as a "Note for the courier" row below "Payment". An order without a note has no such
  row.
  ```

- **A tip.** Touches the money rules, which the API also uses.

  ```text
  Let the shopper tip the courier at checkout: No tip, $2.00, $3.00 or $5.00, with No tip
  selected at first. Show the tip as a "Courier tip" row in the order summary, add it to the
  total after the promo discount, and show the same row on the confirmation screen. Price it in
  src/pricing.ts so the API charges the same total the screen shows.
  ```

Keep the prompt you used. It names the exact text and amounts on screen, so it is most of your
pull request description in step 5.

To get proof before you push, ask from your branch. Quire starts its own copy of the app, uses
it the way a shopper would, and stops it afterwards:

```sh
npx @quireco/cli run --trail my-change -- "What a shopper should now be able to do"
```

**You should see:** your change working in the app on your machine.

## 5. Open a pull request (5 minutes)

1. Commit and push your branch: `git push -u origin my-change`.
2. Open the pull request **against your own copy**. GitHub aims a fork's pull request at
   `quireco/basket` unless you change it:

   ```sh
   gh pr create --repo <you>/basket --base main
   ```

   On the website, set **base repository** to `<you>/basket` before you press Create.
3. Write the description as what a shopper can now do or see: the steps, and the exact text and
   amounts on screen. That description is the claim Quire checks.

**You should see:** a comment from `quire-agent` within a few minutes. It lists each check as
passed, failed or blocked, and links to the Run, where you can watch what Quire did. Push another
commit and Quire runs again and rewrites the same comment.

## 6. Merge it (3 minutes)

Merge the pull request. Quire now checks `main` twice: what your commits changed for a shopper
(the `changelog` Trail), and that checkout still works (the `checkout` Trail, from
`.quire/trails/checkout.md`).

**You should see:** nothing new on GitHub. Both results appear under Trails in
[Quire](https://quire.sh/dashboard) a few minutes after the merge.

## 7. File an issue (5 minutes)

Open an issue in your copy, in a shopper's words: what you did, what you saw, what you expected.
Report a bug you noticed, or paste one of these. All three happen in Basket today, easiest fix
first:

- **SAVE5 still asks me to add more after I added more**

  ```text
  I had one bag of Whole bean coffee in my cart ($11.49) and entered the code SAVE5. It said
  "Add $13.51 more to use SAVE5." I added two more bags, so my subtotal was $34.47, but the
  message still told me to add $13.51 and I got no discount. I expected $5.00 off once I was
  over $25.00.
  ```

- **Buy again put sold-out avocados in my cart**

  ```text
  On the home screen I pressed "Add all 4 items to cart" under Buy again. My cart then had Hass
  avocados in it, which the shop shows as out of stock, and checkout would not let me place the
  order until I removed them. I expected Buy again to leave out what is sold out and tell me.
  ```

- **My cart was empty after I refreshed the page**

  ```text
  I added Bananas and Organic whole milk to my cart, then refreshed the page. The cart went back
  to empty. I expected my items to still be there.
  ```

**You should see:** a comment from `quire-agent` within a few minutes, saying whether it could
reproduce the report, with evidence.

## 8. Fix it (10 minutes)

1. Fix the bug on a new branch. With an agent, the prompt can be as short as
   `Fix issue #N`, with the issue's number.
2. If the fix changes something `.quire/runbook.md` describes, change the runbook in the same
   commit. Quire reads it to know what Basket should do.
3. Open a pull request against your own copy, as in step 5, and write `Fixes #N` in the
   description.

**You should see:** Quire's comment on the pull request, this time from the same Trail that
reproduced the bug. It has to show the bug gone.

## 9. Take it to your own repository

In a repository of your own, give your coding agent the prompt from step 3. It writes the files
that tell Quire how to start your product, connects GitHub, and from then on every pull request,
issue and commit to your default branch gets the same treatment.

## If Quire stays quiet

- **The pull request targets `quireco/basket`.** Close it and open it against `<you>/basket`.
- **The pull request is a draft.** Mark it ready for review.
- **The app cannot see your copy.** On GitHub, open **Settings → Applications → quire-agent →
  Configure** and add `basket` under Repository access.
- **There is no Issues tab.** Turn Issues on, as in step 1.
- **It has been more than ten minutes.** Check your Credits under
  [Settings → Billing](https://quire.sh/dashboard?settings=billing), then push an empty commit to
  run again: `git commit --allow-empty -m "Run Quire again" && git push`.
