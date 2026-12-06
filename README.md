# The Loop Drop

Website for Ashley's hand-made crochet: limited drops, in-stock pieces, pre-orders and custom requests. Hosted free on GitHub Pages.

## How it works

| What | Where it lives |
|---|---|
| Products, prices, spots, drop dates, links | Google Sheet (tabs: **Products**, **Drops**, **Settings**) |
| Product photos | `images/products/` (upload from `/admin/`) |
| Payments | Stripe Payment Links (one per product, pasted into the sheet) |
| Drop alerts + custom requests | Formspree forms (URLs pasted into **Settings**) |
| Site code | this repository |

The site reads the Google Sheet each time a visitor loads the page, so sheet edits go live within a minute or two. No rebuild is needed.

## Pages

- `/` is the shop: countdown, current drop, in stock, custom orders, past drops, FAQ and alerts.
- `/admin/` is for Ashley only (hidden from search engines): shop check, photo uploader and drop time helper.
- `/thank-you.html` is where Stripe sends buyers after checkout.

## One-time setup

1. **Turn on GitHub Pages:** Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
2. **Connect the sheet:** import `Loop Drop Shop Sheet.xlsx` into Google Sheets, then Share → *Anyone with the link* → **Viewer**. Copy the ID from the sheet's address into `SHEET_ID` in `assets/js/config.js`.
3. **Photo uploads:** set `GITHUB_OWNER` and `GITHUB_REPO` in `assets/js/config.js`.
4. **Stripe + forms:** follow the setup guide.

If `SHEET_ID` is blank, or the sheet can't be read, the site falls back to the sample files in `data/`.

## Sheet columns (Products tab)

`id` · `show` (yes/no) · `sort` · `name` · `category` · `status` (Pre-order, In stock, Coming soon, Sold out, Custom order) · `drop` · `code` · `price` · `deposit` · `spots_total` · `spots_claimed` · `ships` · `description` · `colors` (separate with `;`) · `sizes` (separate with `;`) · `image_1`–`image_3` · `stripe_link`

## Local preview

```
python3 -m http.server 8000
```
Then open http://localhost:8000.
