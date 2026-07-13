// SKU lookups go through a Set for O(1) checks instead of scanning the
// product array for every item (which would be an N*M scan across the file).
import type { Order, OrderItem, Product, RejectedOrder, ValidationResult } from "./types.js";

// Money has no more than 2 decimal places, so i went with a string check than floating point to keep the accuracy high
function hasValidMoneyPrecision(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  const decimals = value.toString().split(".")[1];
  return decimals === undefined || decimals.length <= 2;
}

function parseUkDate(value: string): Date | null {
  if (typeof value !== "string") return null;
  const parts = value.trim().split("/");
  if (parts.length !== 3) return null;

  const day = Number(parts[0]);
  const month = Number(parts[1]);
  const year = Number(parts[2]);

  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) {
    return null;
  }

  // Month is 0-indexed in the Date constructor.
  const date = new Date(year, month - 1, day);

  // Round-trip check: if Feb 31 rolled over to Mar 3, the day/month won't match.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function isBlank(value: unknown): boolean {
  return typeof value !== "string" || value.trim().length === 0;
}

// Format-level UK postcode check: outward code like AL1 / AL10 / SW1A / N1C,
// then the inward code (digit + two letters), e.g. "AL10 8AB". The space is
// optional and case is ignored. This accepts well-formed codes without proving
// they exist - real existence needs a postcode lookup service, noted as a
// future improvement.
const UK_POSTCODE_PATTERN = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

function isValidUkPostcode(value: string): boolean {
  return UK_POSTCODE_PATTERN.test(value.trim());
}

export interface ValidationContext {
  validSkus: Set<string>;
  seenIds: Set<number>;
  earliestDeliveryDate?: Date;
}

// SKU are not case sensitive, they can be lower and upper case, we check if it matches any SKU in products
// if rejected example: abc12345 and in products i have ABC12345 it refers to the same product, but it would decline an actual order as it would say product not found.
export function buildValidSkuSet(products: Product[]): Set<string> {
  return new Set(products.map((p) => p.sku.toUpperCase()));
}

export function validateOrder(order: Order, context: ValidationContext): ValidationResult {
  const reasons: string[] = [];

  if (typeof order.id !== "number") {
    reasons.push("Order id is missing or not a number.");
  } else if (context.seenIds.has(order.id)) {
    reasons.push(`Duplicate order id ${order.id}; an order with this id was already processed.`);
  }

  if (isBlank(order.customerName)) {
    reasons.push("customerName is missing or blank.");
  }

  const address = order.deliveryAddress;
  if (!address || typeof address !== "object") {
    reasons.push("deliveryAddress is missing.");
  } else {
    if (isBlank(address.addressLine1)) reasons.push("deliveryAddress.addressLine1 is missing or blank.");
    if (isBlank(address.postcode)) {
      reasons.push("deliveryAddress.postcode is missing or blank.");
    } else if (!isValidUkPostcode(address.postcode)) {
      reasons.push(`deliveryAddress.postcode "${address.postcode}" is not a valid UK postcode.`);
    }
    if (isBlank(address.city)) reasons.push("deliveryAddress.city is missing or blank.");
  }

  const deliveryDate = parseUkDate(order.deliveryDate);
  if (deliveryDate === null) {
    reasons.push(`deliveryDate "${order.deliveryDate}" is not a valid DD/MM/YYYY calendar date.`);
  } else if (
    context.earliestDeliveryDate !== undefined &&
    deliveryDate.getTime() < context.earliestDeliveryDate.getTime()
  ) {
    reasons.push(`deliveryDate "${order.deliveryDate}" must be tomorrow or later for new orders.`);
  }

  if (!Array.isArray(order.items) || order.items.length === 0) {
    reasons.push("Order must contain at least one item.");
  } else {
    order.items.forEach((item, index) => {
      validateItem(item, index, context, reasons);
    });

    // total is optional (no prices exist in the catalogue, so orders created
    // in the app carry none), but when it is supplied it is never trusted
    // blindly: it must equal the sum of the item totals.
    if (order.total !== undefined) {
      if (typeof order.total !== "number") {
        reasons.push("Order total must be a number.");
      } else {
        const itemsSum = order.items.reduce(
          (sum, item) => sum + (typeof item.itemTotal === "number" && Number.isFinite(item.itemTotal) ? item.itemTotal : 0),
          0
        );
        // Compare rounded to the nearest penny to avoid floating-point noise.
        if (Math.round(itemsSum * 100) !== Math.round(order.total * 100)) {
          reasons.push(
            `Order total ${order.total} does not match the sum of item totals (${itemsSum.toFixed(2)}).`
          );
        }
      }
    }
  }

  return { valid: reasons.length === 0, reasons };
}

function validateItem(
  item: OrderItem,
  index: number,
  context: ValidationContext,
  reasons: string[]
): void {
  const label = `Item ${index + 1}`;

  if (isBlank(item.productSku)) {
    reasons.push(`${label}: productSku is missing or blank.`);
  } else if (!context.validSkus.has(item.productSku.toUpperCase())) {
    reasons.push(`${label}: productSku "${item.productSku}" does not match any known product.`);
  }

  if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
    reasons.push(`${label}: quantity must be a positive whole number.`);
  }

  // itemTotal is optional, but when supplied it must be a sane amount of money.
  if (item.itemTotal !== undefined) {
    if (typeof item.itemTotal !== "number" || item.itemTotal < 0) {
      reasons.push(`${label}: itemTotal must be a non-negative number.`);
    } else if (!hasValidMoneyPrecision(item.itemTotal)) {
      reasons.push(`${label}: itemTotal ${item.itemTotal} has more than two decimal places.`);
    }
  }
}

// seenIds is threaded through so that the second occurrence of a duplicate id
// is the one rejected, and the first (already accepted) order is kept.
export interface ProcessResult {
  valid: Order[];
  rejected: RejectedOrder[];
}

export function processOrders(orders: Order[], products: Product[]): ProcessResult {
  const context: ValidationContext = {
    validSkus: buildValidSkuSet(products),
    seenIds: new Set<number>(),
  };

  const valid: Order[] = [];
  const rejected: RejectedOrder[] = [];

  for (const order of orders) {
    const result = validateOrder(order, context);
    if (result.valid) {
      valid.push(order);
      context.seenIds.add(order.id);
    } else {
      rejected.push({ order, reasons: result.reasons });
    }
  }

  return { valid, rejected };
}
