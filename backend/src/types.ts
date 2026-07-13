export interface Product {
  sku: string;
  name: string;
}

// itemTotal/total are optional: the product catalogue carries no prices, so
// orders created in the app have no monetary data. Dataset orders do supply
// them, and they are validated whenever present.
export interface OrderItem {
  productSku: string;
  productName: string;
  quantity: number;
  itemTotal?: number;
}

export interface DeliveryAddress {
  addressLine1: string;
  postcode: string;
  city: string;
}

export interface Order {
  id: number;
  customerName: string;
  deliveryAddress: DeliveryAddress;
  deliveryDate: string; // provided as a DD/MM/YYYY string
  items: OrderItem[];
  total?: number;
}

// I collect all reasons at once rather than stopping at first failure
export interface ValidationResult {
  valid: boolean;
  reasons: string[];
}

// A dataset order that failed validation, kept with its reasons so the API
// can show why it was rejected.
export interface RejectedOrder {
  order: Order;
  reasons: string[];
}
