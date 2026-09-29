export class CartValidationError extends Error {
  status = 400;
  code = 'INVALID_CART';
}

export class InsufficientStockError extends Error {
  status = 400;
  code = 'INSUFFICIENT_STOCK';
}

export function positiveSafeInteger(value, field) {
  const valid = typeof value === 'number' && Number.isSafeInteger(value);
  if (!valid || Number(value) < 1) throw new CartValidationError(`${field} must be a positive safe integer`);
  return Number(value);
}

export function validateCartLine(quantity, stock, name = 'item') {
  const parsedQuantity = positiveSafeInteger(quantity, 'quantity');
  if (!Number.isSafeInteger(stock) || stock < 0 || parsedQuantity > stock) {
    throw new InsufficientStockError(`Insufficient stock for ${name}`);
  }
  return parsedQuantity;
}

export function totalForCart(items) {
  return items.reduce((sum, item) => {
    const quantity = validateCartLine(item.quantity, item.stock, item.name);
    if (typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0) {
      throw new CartValidationError(`Invalid price for ${item.name}`);
    }
    const lineTotal = item.price * quantity;
    if (!Number.isFinite(lineTotal) || !Number.isFinite(sum + lineTotal)) {
      throw new CartValidationError(`Invalid total for ${item.name}`);
    }
    return sum + lineTotal;
  }, 0);
}
