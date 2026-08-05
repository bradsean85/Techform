/**
 * Marketplace - catalogue taxonomy and South African market data.
 *
 * Single source of truth for the categories sellers can list under and the
 * locale specifics (provinces, payment methods, address validation) that the
 * storefront, seller portal and admin dashboard all share.
 */
const Marketplace = {
  // Broad categories for a general marketplace — anything can be listed
  CATEGORIES: [
    { slug: 'home-living', label: 'Home & Living', icon: 'fas fa-couch' },
    { slug: 'fashion', label: 'Fashion', icon: 'fas fa-shirt' },
    { slug: 'beauty-wellness', label: 'Beauty & Wellness', icon: 'fas fa-spa' },
    { slug: 'food-drink', label: 'Food & Drink', icon: 'fas fa-mug-hot' },
    { slug: 'art-craft', label: 'Art & Craft', icon: 'fas fa-palette' },
    { slug: 'sport-outdoor', label: 'Sport & Outdoor', icon: 'fas fa-person-hiking' },
    { slug: 'kids-baby', label: 'Kids & Baby', icon: 'fas fa-baby-carriage' },
    { slug: 'electronics', label: 'Electronics', icon: 'fas fa-headphones' },
    { slug: 'garden-diy', label: 'Garden & DIY', icon: 'fas fa-seedling' },
    { slug: 'books-music', label: 'Books & Music', icon: 'fas fa-book-open' },
    { slug: 'pets', label: 'Pets', icon: 'fas fa-paw' },
    { slug: 'auto', label: 'Auto', icon: 'fas fa-car' }
  ],

  // South Africa's nine provinces, as used for delivery addresses
  PROVINCES: [
    'Eastern Cape',
    'Free State',
    'Gauteng',
    'KwaZulu-Natal',
    'Limpopo',
    'Mpumalanga',
    'Northern Cape',
    'North West',
    'Western Cape'
  ],

  // Payment methods South African shoppers actually expect
  PAYMENT_METHODS: [
    {
      id: 'card',
      label: 'Debit or credit card',
      description: 'Visa, Mastercard and American Express. Secured by 3D Secure.',
      icons: ['fab fa-cc-visa', 'fab fa-cc-mastercard', 'fab fa-cc-amex']
    },
    {
      id: 'eft',
      label: 'Instant EFT',
      description: 'Pay straight from your bank — Capitec, FNB, Absa, Nedbank or Standard Bank.',
      icons: ['fas fa-building-columns']
    },
    {
      id: 'snapscan',
      label: 'SnapScan or Zapper',
      description: 'Scan the QR code with your banking or wallet app.',
      icons: ['fas fa-qrcode']
    },
    {
      id: 'cod',
      label: 'Cash on delivery',
      description: 'Pay the driver when your parcel arrives. Available on orders under R2 000.',
      icons: ['fas fa-money-bill-wave']
    }
  ],

  // Delivery choices, priced in Rand
  DELIVERY_OPTIONS: [
    {
      id: 'standard',
      label: 'Standard courier',
      description: '2–4 business days to your door, nationwide.',
      fee: null // null = use the free-over-threshold rule
    },
    {
      id: 'express',
      label: 'Express courier',
      description: 'Next business day in the main metros.',
      fee: 149
    },
    {
      id: 'pickup',
      label: 'Pargo pickup point',
      description: 'Collect from a shop near you, whenever suits.',
      fee: 45
    }
  ],

  categoryLabel(slug) {
    const match = Marketplace.CATEGORIES.find(c => c.slug === slug);
    if (match) return match.label;
    // Unknown or legacy slug: present it as readable text rather than raw
    return String(slug || '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  },

  categoryIcon(slug) {
    const match = Marketplace.CATEGORIES.find(c => c.slug === slug);
    return match ? match.icon : 'fas fa-tag';
  },

  // <option> list for category selects
  categoryOptions(selected = '') {
    return Marketplace.CATEGORIES
      .map(c => `<option value="${c.slug}"${c.slug === selected ? ' selected' : ''}>${c.label}</option>`)
      .join('');
  },

  provinceOptions(selected = '') {
    return Marketplace.PROVINCES
      .map(p => `<option value="${p}"${p === selected ? ' selected' : ''}>${p}</option>`)
      .join('');
  },

  // South African postal codes are exactly four digits
  isValidPostalCode(value) {
    return /^\d{4}$/.test(String(value || '').trim());
  },

  /**
   * Accepts 0XX XXX XXXX or +27 XX XXX XXXX, with or without spaces.
   */
  isValidPhone(value) {
    const digits = String(value || '').replace(/[\s()-]/g, '');
    return /^(\+27|0)\d{9}$/.test(digits);
  },

  // Store phone numbers in a consistent +27 form
  normalisePhone(value) {
    const digits = String(value || '').replace(/[\s()-]/g, '');
    if (/^0\d{9}$/.test(digits)) return '+27' + digits.slice(1);
    return digits;
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Marketplace;
}
