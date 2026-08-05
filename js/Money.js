/**
 * Money - South African Rand formatting and VAT-inclusive pricing.
 *
 * South African retail quotes prices INCLUDING VAT, so tax is never added on
 * top at checkout: it is broken out of the total for the invoice line. Every
 * price stored in the catalogue is therefore treated as VAT-inclusive.
 */
const Money = {
  CURRENCY: 'ZAR',
  SYMBOL: 'R',

  // Standard South African VAT rate
  VAT_RATE: 0.15,

  // Delivery: flat national courier rate, free over the threshold
  DELIVERY_FEE: 79,
  FREE_DELIVERY_THRESHOLD: 1000,

  /**
   * Format an amount the way South African retail does: R1 234,56 —
   * space-grouped thousands, comma decimal separator, no gap after the R.
   */
  format(amount, { decimals = 2 } = {}) {
    const value = Number(amount);
    if (!isFinite(value)) return `${Money.SYMBOL}0,00`;

    const negative = value < 0;
    const [whole, fraction] = Math.abs(value).toFixed(decimals).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

    return `${negative ? '-' : ''}${Money.SYMBOL}${grouped}${fraction ? ',' + fraction : ''}`;
  },

  // Compact form for tight spaces: R1 235
  formatWhole(amount) {
    return Money.format(amount, { decimals: 0 });
  },

  // The VAT already contained within a VAT-inclusive amount
  vatPortion(inclusiveAmount) {
    const value = Number(inclusiveAmount) || 0;
    return value * Money.VAT_RATE / (1 + Money.VAT_RATE);
  },

  // Delivery charge for a given goods subtotal
  deliveryFee(subtotal) {
    return Number(subtotal) >= Money.FREE_DELIVERY_THRESHOLD ? 0 : Money.DELIVERY_FEE;
  },

  // How much more the shopper needs to spend to unlock free delivery
  amountToFreeDelivery(subtotal) {
    return Math.max(0, Money.FREE_DELIVERY_THRESHOLD - (Number(subtotal) || 0));
  },

  /**
   * Full order breakdown from a VAT-inclusive goods subtotal.
   * `delivery` may be overridden when the shopper picks a paid option.
   */
  breakdown(subtotal, delivery = null) {
    const goods = Number(subtotal) || 0;
    const shipping = delivery === null ? Money.deliveryFee(goods) : Number(delivery) || 0;
    const total = goods + shipping;

    return {
      subtotal: goods,
      delivery: shipping,
      total,
      vat: Money.vatPortion(total),
      freeDelivery: shipping === 0,
      toFreeDelivery: Money.amountToFreeDelivery(goods)
    };
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Money;
}
