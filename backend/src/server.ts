import express from "express";
import type { Request, Response } from "express";
import cors from "cors";

import productsData from "./data/products.json" with { type: "json" };
import { orderStore } from "./store.js";
import { seedFromFile } from "./seed.js";
import { validateOrder, buildValidSkuSet, type ValidationContext } from "./validation.js";
import type { Order, Product } from "./types.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(cors()); // allow the Vue dev server (a different origin) to call the API
app.use(express.json());

const products = productsData as Product[];

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", orders: orderStore.count() });
});

// The create-order form needs the catalogue so users pick from valid products.
app.get("/api/products", (_req: Request, res: Response) => {
  res.json(products);
});

app.get("/api/orders", (_req: Request, res: Response) => {
  try {
    res.json(orderStore.getAll());
  } catch (err) {
    console.error("Failed to list orders:", err);
    res.status(500).json({ error: "Failed to retrieve orders." });
  }
});

// Dataset orders that failed validation, with the reasons each was rejected.
app.get("/api/orders/rejected", (_req: Request, res: Response) => {
  res.json(orderStore.getRejected());
});

app.post("/api/orders", (req: Request, res: Response) => {
  try {
    const order = req.body as Order;

    // seenIds is seeded with the ids already in the store so a POST cannot
    // create a duplicate.
    // New orders can only be delivered from tomorrow onwards. Seeding does
    // not apply this rule because the dataset is order history.
    const earliestDeliveryDate = new Date();
    earliestDeliveryDate.setHours(0, 0, 0, 0);
    earliestDeliveryDate.setDate(earliestDeliveryDate.getDate() + 1);

    const context: ValidationContext = {
      validSkus: buildValidSkuSet(products),
      seenIds: new Set<number>(orderStore.getAll().map((o) => o.id)),
      earliestDeliveryDate,
    };

    const result = validateOrder(order, context);

    if (!result.valid) {
      return res.status(400).json({
        error: "Order validation failed.",
        reasons: result.reasons,
      });
    }

    orderStore.add(order);
    return res.status(201).json({ message: "Order created.", order });
  } catch (err) {
    console.error("Failed to create order:", err);
    return res.status(500).json({ error: "Unexpected error creating order." });
  }
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found." });
});

seedFromFile();

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
  console.log(`  GET  http://localhost:${PORT}/api/orders`);
  console.log(`  POST http://localhost:${PORT}/api/orders`);
});
