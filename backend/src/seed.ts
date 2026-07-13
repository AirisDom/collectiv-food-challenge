import ordersData from "./data/orders.json" with { type: "json" };
import productsData from "./data/products.json" with { type: "json" };
import { processOrders } from "./validation.js";
import { orderStore } from "./store.js";
import type { Order, Product } from "./types.js";

export function seedFromFile(): { valid: number; rejected: number } {
  const orders = ordersData as Order[];
  const products = productsData as Product[];

  const { valid, rejected } = processOrders(orders, products);

  for (const order of valid) {
    orderStore.add(order);
  }
  orderStore.setRejected(rejected);

  console.log(`\nSeed complete: ${valid.length} valid, ${rejected.length} rejected.`);
  if (rejected.length > 0) {
    console.log("Rejected orders:");
    for (const r of rejected) {
      console.log(`  - Order ${r.order.id} (${r.order.customerName}):`);
      for (const reason of r.reasons) {
        console.log(`      ${reason}`);
      }
    }
  }
  console.log("");

  return { valid: valid.length, rejected: rejected.length };
}
