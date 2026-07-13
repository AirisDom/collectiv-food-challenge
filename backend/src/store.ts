import type { Order, RejectedOrder } from "./types.js";

class OrderStore {
  private orders: Map<number, Order> = new Map();
  // Dataset orders that failed validation at seed time, kept (with reasons)
  // so the API can show why each one was rejected. Failed POST attempts are
  // not recorded here: they were never orders in the system, and the caller
  // already gets the reasons back in the 400 response.
  private rejectedOrders: RejectedOrder[] = [];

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

  setRejected(rejected: RejectedOrder[]): void {
    this.rejectedOrders = rejected;
  }

  getRejected(): RejectedOrder[] {
    return this.rejectedOrders;
  }
}

export const orderStore = new OrderStore();
