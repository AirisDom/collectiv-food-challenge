import type { Order } from "./types.js";

class OrderStore {
  private orders: Map<number, Order> = new Map();

  add(order: Order): void {
    this.orders.set(order.id, order);
  }

  getAll(): Order[] {
    return Array.from(this.orders.values());
  }

  getById(id: number): Order | undefined {
    return this.orders.get(id);
  }

  has(id: number): boolean {
    return this.orders.has(id);
  }

  count(): number {
    return this.orders.size;
  }
}

export const orderStore = new OrderStore();
