// Mirrors backend/src/types.ts. Kept as a copy so the frontend has no
// build-time dependency on the backend package; the API contract is the
// real boundary between the two.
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
  deliveryDate: string; // DD/MM/YYYY, matching the dataset format
  items: OrderItem[];
  total: number;
}

// A dataset order that failed validation, kept by the API with the reasons
// it was rejected. The order inside is dirty by definition - any field may
// be missing or malformed, so render defensively.
export interface RejectedOrder {
  order: Order;
  reasons: string[];
}
