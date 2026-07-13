import type { Order, Product, RejectedOrder } from "./types";

// The backend enables CORS specifically so the Vite dev server can call it
// directly on its own port.
const API_BASE: string = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export type CreateOrderResult =
  | { ok: true; order: Order }
  | { ok: false; reasons: string[] };

export async function getProducts(): Promise<Product[]> {
  const res = await fetch(`${API_BASE}/api/products`);
  if (!res.ok) throw new Error(`Failed to load products (HTTP ${res.status})`);
  return res.json();
}

export async function getOrders(): Promise<Order[]> {
  const res = await fetch(`${API_BASE}/api/orders`);
  if (!res.ok) throw new Error(`Failed to load orders (HTTP ${res.status})`);
  return res.json();
}

export async function getRejectedOrders(): Promise<RejectedOrder[]> {
  const res = await fetch(`${API_BASE}/api/orders/rejected`);
  if (!res.ok) throw new Error(`Failed to load rejected orders (HTTP ${res.status})`);
  return res.json();
}

export async function createOrder(order: Order): Promise<CreateOrderResult> {
  const res = await fetch(`${API_BASE}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  });

  // 400 is a validation rejection: surface the API's reasons in the form
  // rather than treating it as an unexpected failure.
  if (res.status === 400) {
    const body = await res.json();
    return { ok: false, reasons: body.reasons ?? [body.error ?? "Order rejected."] };
  }
  if (!res.ok) throw new Error(`Failed to create order (HTTP ${res.status})`);

  const body = await res.json();
  return { ok: true, order: body.order };
}
