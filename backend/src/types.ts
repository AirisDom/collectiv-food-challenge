export interface Product {
  sku: string;
  name: string;
}

export interface OrderItem {
  productSku: string;
  productName: string;
  quantity: number;
  itemTotal: number;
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
  total: number;
}

// I collect all reasons at once rather than stopping at first failure
export interface ValidationResult {
  valid: boolean;
  reasons: string[];
}
