# Collectiv Food — Order Management

An API that validates and stores orders, with a Vue frontend to create and browse them.

- **Backend** — TypeScript + Express, in-memory store, seeds from `orders.json` on startup.
- **Frontend** — Vue 3 + Vite + Tailwind.

## Run it

Node 20+. Two terminals, **backend first**.

```bash
cd backend && npm install && npm run dev     # http://localhost:3000
cd frontend && npm install && npm run dev    # http://localhost:5173
```

On startup the backend seeds the dataset — **9 valid, 6 rejected**, each rejection with a
reason — then open the frontend in a browser.

## API

- `GET /api/orders` — accepted orders
- `GET /api/orders/rejected` — rejected orders, with reasons
- `GET /api/products` — catalogue (feeds the form dropdown)
- `POST /api/orders` — create an order; `201`, or `400 { error, reasons[] }`

## What makes an order valid

Every failing rule is reported (not just the first):

- **id** — present, numeric, not a duplicate
- **customerName** — non-blank
- **deliveryAddress** — addressLine1, city, and a UK-format postcode
- **deliveryDate** — a real `DD/MM/YYYY` date; for *new* orders, tomorrow or later
- **items** — at least one, each with a known SKU (case-insensitive) and a positive quantity
- **totals** — optional, but if present must be valid money and `total` = sum of item totals

## Decisions & assumptions

- **Validation is one pure function**, shared by the seed and the API — a single source of
  truth, and easy to test.
- **Dates are parsed by hand**, never `new Date(str)` — that reads UK `DD/MM` as US and
  rolls impossible dates like `31/02` into March instead of rejecting them.
- **The dataset is order history**, so past delivery dates are fine on seed; only
  *newly created* orders must be dated tomorrow or later.
- **No prices in the catalogue**, so the create form takes products + quantities only.
  Money in the dataset is still validated — which is why order 1008's `49.861` is rejected.
- **Case-insensitive SKUs**; on a duplicate id, the first occurrence wins.
- **In-memory store** — the simplest thing that meets the brief; it resets on restart.

## With more time

- **Unit tests for the validator** (Vitest is configured) — the main gap.
- **Persistence** (a database) instead of the in-memory store.
- **Real postcode lookup** (e.g. postcodes.io) rather than a format-only check.
- **Zod at the API boundary** instead of hand-written type guards, and a shared types
  package so the frontend doesn't mirror the backend's types by hand.

## Bonus — stock & expiry

Model product stock as dated batches:

```
Product { sku, name, stock: [ { quantity, expiryDate } ] }
```

Item validation then checks the requested quantity against stock still in date **on the
delivery date**:

```
usable = sum(b.quantity for b in stock if b.expiryDate >= deliveryDate)
if usable == 0:        reject "out of in-date stock"
else if qty > usable:  reject "only {usable} in date"
```

The real work is concurrency — reserve/decrement stock in a transaction at creation time,
so two orders can't both pass and oversell.
