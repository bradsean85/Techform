/**
 * CheckoutManager - Handles checkout process and order management
 */
class CheckoutManager {
  constructor(apiClient, cartManager, userManager, notificationManager) {
    this.apiClient = apiClient;
    this.cartManager = cartManager;
    this.userManager = userManager;
    this.notificationManager = notificationManager;
    this.currentStep = 1;
    // Standard courier unless the shopper picks otherwise
    this.deliveryOption = 'standard';
    this.orderData = {
      deliveryOption: 'standard',
      shippingAddress: {},
      paymentMethod: null,
      items: []
    };
  }

  /**
   * Initialize checkout process
   */
  async initializeCheckout() {
    try {
      // Check if user is logged in
      const currentUser = this.userManager.getCurrentUser();
      if (!currentUser) {
        this.notificationManager.show('Please log in to proceed with checkout', 'warning');
        return false;
      }

      // Get cart items
      const cartItems = this.cartManager.getItems();
      if (!cartItems || cartItems.length === 0) {
        this.notificationManager.show('Your cart is empty', 'warning');
        return false;
      }

      // Prepare order items
      this.orderData.items = cartItems.map(item => ({
        productId: item.id,
        quantity: item.quantity
      }));

      // Show checkout modal
      this.showCheckoutModal();
      return true;

    } catch (error) {
      console.error('Checkout initialization error:', error);
      this.notificationManager.show('Failed to initialize checkout', 'error');
      return false;
    }
  }

  /**
   * Show checkout modal
   */
  showCheckoutModal() {
    const modal = this.createCheckoutModal();
    document.body.appendChild(modal);
    
    // Show modal with animation
    setTimeout(() => {
      modal.classList.add('show');
    }, 10);

    // Focus first input
    const firstInput = modal.querySelector('input');
    if (firstInput) {
      firstInput.focus();
    }
  }

  /**
   * Create checkout modal HTML
   */
  createCheckoutModal() {
    const modal = document.createElement('div');
    modal.className = 'checkout-modal mobile-optimized';
    modal.innerHTML = `
      <div class="checkout-modal-content">
        <div class="checkout-header">
          <h2>Checkout</h2>
          <button class="close-btn touch-friendly" onclick="this.closest('.checkout-modal').remove()" aria-label="Close checkout">
            <i class="fas fa-times"></i>
          </button>
        </div>
        
        <div class="checkout-progress">
          <div class="progress-step ${this.currentStep >= 1 ? 'active' : ''}" data-step="1">
            <div class="step-number">1</div>
            <div class="step-label">Shipping</div>
          </div>
          <div class="progress-step ${this.currentStep >= 2 ? 'active' : ''}" data-step="2">
            <div class="step-number">2</div>
            <div class="step-label">Payment</div>
          </div>
          <div class="progress-step ${this.currentStep >= 3 ? 'active' : ''}" data-step="3">
            <div class="step-number">3</div>
            <div class="step-label">Review</div>
          </div>
        </div>

        <div class="checkout-content">
          ${this.renderCurrentStep()}
        </div>

        <div class="checkout-actions mobile-actions">
          ${this.renderStepActions()}
        </div>
      </div>
    `;

    // Add event listeners
    this.addCheckoutEventListeners(modal);
    
    return modal;
  }

  /**
   * Render current checkout step
   */
  renderCurrentStep() {
    switch (this.currentStep) {
      case 1:
        return this.renderShippingStep();
      case 2:
        return this.renderPaymentStep();
      case 3:
        return this.renderReviewStep();
      default:
        return this.renderShippingStep();
    }
  }

  /**
   * Render shipping address step
   */
  renderShippingStep() {
    const currentUser = this.userManager.getCurrentUser();
    const savedAddress = this.orderData.shippingAddress;

    const subtotal = this.cartManager.getSubtotal();

    return `
      <div class="checkout-step shipping-step">
        <h3>Delivery Address</h3>
        <form class="shipping-form">
          <div class="form-row">
            <div class="form-group">
              <label for="firstName">First Name *</label>
              <input type="text" id="firstName" name="firstName"
                     value="${savedAddress.firstName || currentUser?.firstName || ''}" required>
            </div>
            <div class="form-group">
              <label for="lastName">Last Name *</label>
              <input type="text" id="lastName" name="lastName"
                     value="${savedAddress.lastName || currentUser?.lastName || ''}" required>
            </div>
          </div>

          <div class="form-group">
            <label for="street">Street Address *</label>
            <input type="text" id="street" name="street" placeholder="12 Long Street"
                   value="${savedAddress.street || ''}" required>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="suburb">Suburb</label>
              <input type="text" id="suburb" name="suburb" placeholder="Gardens"
                     value="${savedAddress.suburb || ''}">
            </div>
            <div class="form-group">
              <label for="city">City / Town *</label>
              <input type="text" id="city" name="city" placeholder="Cape Town"
                     value="${savedAddress.city || ''}" required>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="state">Province *</label>
              <select id="state" name="state" required>
                <option value="">Choose a province</option>
                ${Marketplace.provinceOptions(savedAddress.state || '')}
              </select>
            </div>
            <div class="form-group">
              <label for="zipCode">Postal Code *</label>
              <input type="text" id="zipCode" name="zipCode" inputmode="numeric"
                     maxlength="4" placeholder="8001"
                     value="${savedAddress.zipCode || ''}" required>
            </div>
          </div>

          <div class="form-group">
            <label for="phone">Mobile Number *</label>
            <input type="tel" id="phone" name="phone" placeholder="082 123 4567"
                   value="${savedAddress.phone || currentUser?.phone || ''}" required>
            <span class="form-hint">The courier will SMS you before delivery.</span>
          </div>

          <input type="hidden" id="country" name="country" value="ZA">

          <h4 style="margin: 26px 0 14px; font-size: 1rem;">Delivery Option</h4>
          <div class="payment-methods">
            ${Marketplace.DELIVERY_OPTIONS.map((option, index) => {
              const fee = option.fee === null ? Money.deliveryFee(subtotal) : option.fee;
              const selected = (this.orderData.deliveryOption || 'standard') === option.id;
              return `
                <div class="payment-method ${selected ? 'selected' : ''}" data-delivery="${option.id}">
                  <div class="payment-method-header">
                    <input type="radio" id="delivery_${option.id}" name="deliveryOption"
                           value="${option.id}" ${selected ? 'checked' : ''}>
                    <label for="delivery_${option.id}">${option.label}</label>
                    <span class="item-total">${fee === 0 ? 'FREE' : Money.format(fee)}</span>
                  </div>
                  <p class="form-hint" style="margin-left: 24px;">${option.description}</p>
                </div>
              `;
            }).join('')}
          </div>
        </form>
      </div>
    `;
  }

  /**
   * Delivery fee for the selected option. Standard delivery follows the
   * free-over-threshold rule; the others are flat rates.
   */
  getDeliveryFee(subtotal) {
    const option = Marketplace.DELIVERY_OPTIONS
      .find(o => o.id === (this.orderData.deliveryOption || 'standard'));

    if (!option || option.fee === null) {
      return Money.deliveryFee(subtotal);
    }
    return option.fee;
  }

  getDeliveryLabel() {
    const option = Marketplace.DELIVERY_OPTIONS
      .find(o => o.id === (this.orderData.deliveryOption || 'standard'));
    return option ? option.label : 'Standard courier';
  }

  getPaymentMethodLabel(id) {
    const method = Marketplace.PAYMENT_METHODS.find(m => m.id === id);
    return method ? method.label : 'Debit or credit card';
  }

  /**
   * Render payment method step
   */
  renderPaymentStep() {
    const selectedMethod = this.orderData.paymentMethod || 'card';

    // Only card payments collect details inline; the rest hand off elsewhere
    const detailsFor = (id) => {
      if (id === 'card') {
        return `
          <div class="form-group">
            <label for="cardNumber">Card Number *</label>
            <input type="text" id="cardNumber" name="cardNumber"
                   placeholder="1234 5678 9012 3456" maxlength="19" inputmode="numeric">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="expiryDate">Expiry Date *</label>
              <input type="text" id="expiryDate" name="expiryDate"
                     placeholder="MM/YY" maxlength="5" inputmode="numeric">
            </div>
            <div class="form-group">
              <label for="cvv">CVV *</label>
              <input type="text" id="cvv" name="cvv"
                     placeholder="123" maxlength="4" inputmode="numeric">
            </div>
          </div>
          <div class="form-group">
            <label for="cardName">Name on Card *</label>
            <input type="text" id="cardName" name="cardName">
          </div>
        `;
      }
      if (id === 'eft') {
        return '<p>You will be redirected to your bank to approve the payment. Funds clear immediately.</p>';
      }
      if (id === 'snapscan') {
        return '<p>A QR code appears on the next screen. Scan it with SnapScan or Zapper to pay.</p>';
      }
      return '<p>Have the exact amount ready. The driver cannot give change for notes over R200.</p>';
    };

    return `
      <div class="checkout-step payment-step">
        <h3>Payment Method</h3>
        <div class="payment-methods">
          ${Marketplace.PAYMENT_METHODS.map(method => `
            <div class="payment-method ${selectedMethod === method.id ? 'selected' : ''}"
                 data-method="${method.id}">
              <div class="payment-method-header">
                <input type="radio" name="paymentMethod" value="${method.id}"
                       id="pay_${method.id}" ${selectedMethod === method.id ? 'checked' : ''}>
                <label for="pay_${method.id}">${method.label}</label>
                <div class="card-icons">
                  ${method.icons.map(icon => `<i class="${icon}"></i>`).join('')}
                </div>
              </div>
              <div class="payment-method-details">
                <p class="form-hint" style="margin-bottom: 14px;">${method.description}</p>
                ${detailsFor(method.id)}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  /**
   * Render order review step
   */
  renderReviewStep() {
    const cartItems = this.cartManager.getItems();
    const subtotal = this.cartManager.getSubtotal();
    // Catalogue prices include VAT, so VAT is broken out of the total
    const totals = Money.breakdown(subtotal, this.getDeliveryFee(subtotal));

    const itemsHtml = cartItems.map(item => `
      <div class="review-item">
        <div class="item-image">
          <i class="${item.icon}"></i>
        </div>
        <div class="item-details">
          <div class="item-name">${item.name}</div>
          <div class="item-quantity">Qty: ${item.quantity}</div>
        </div>
        <div class="item-price">${Money.format((item.price * item.quantity))}</div>
      </div>
    `).join('');

    return `
      <div class="checkout-step review-step">
        <h3>Order Review</h3>
        
        <div class="review-section">
          <h4>Delivery Address</h4>
          <div class="address-summary">
            ${this.orderData.shippingAddress.firstName} ${this.orderData.shippingAddress.lastName}<br>
            ${this.orderData.shippingAddress.street}<br>
            ${this.orderData.shippingAddress.suburb ? `${this.orderData.shippingAddress.suburb}<br>` : ''}
            ${this.orderData.shippingAddress.city}, ${this.orderData.shippingAddress.state} ${this.orderData.shippingAddress.zipCode}<br>
            South Africa
            ${this.orderData.shippingAddress.phone ? `<br>Phone: ${this.orderData.shippingAddress.phone}` : ''}
          </div>
        </div>

        <div class="review-section">
          <h4>Payment Method</h4>
          <div class="payment-summary">
            ${this.getPaymentMethodLabel(this.orderData.paymentMethod)}
          </div>
        </div>

        <div class="review-section">
          <h4>Order Items</h4>
          <div class="review-items">
            ${itemsHtml}
          </div>
        </div>

        <div class="review-section">
          <h4>Order Summary</h4>
          <div class="order-summary">
            <div class="summary-row">
              <span>Subtotal:</span>
              <span>${Money.format(totals.subtotal)}</span>
            </div>
            <div class="summary-row">
              <span>Delivery (${this.getDeliveryLabel()}):</span>
              <span>${totals.freeDelivery ? 'FREE' : Money.format(totals.delivery)}</span>
            </div>
            <div class="summary-row total">
              <span>Total:</span>
              <span>${Money.format(totals.total)}</span>
            </div>
            <div class="summary-row">
              <span>Includes VAT (${(Money.VAT_RATE * 100).toFixed(0)}%):</span>
              <span>${Money.format(totals.vat)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render step action buttons
   */
  renderStepActions() {
    const backButton = this.currentStep > 1 ? 
      `<button class="btn btn-secondary back-btn touch-friendly">
        <i class="fas fa-arrow-left"></i> Back
      </button>` : '';
    
    const nextButton = this.currentStep < 3 ? 
      `<button class="btn btn-primary next-btn touch-friendly">
        Next <i class="fas fa-arrow-right"></i>
      </button>` : 
      `<button class="btn btn-primary place-order-btn touch-friendly">
        <i class="fas fa-credit-card"></i> Place Order
      </button>`;

    return `
      ${backButton}
      ${nextButton}
    `;
  }

  /**
   * Add event listeners to checkout modal
   */
  addCheckoutEventListeners(modal) {
    // Back button
    const backBtn = modal.querySelector('.back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => this.goToPreviousStep(modal));
    }

    // Next button
    const nextBtn = modal.querySelector('.next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => this.goToNextStep(modal));
    }

    // Place order button
    const placeOrderBtn = modal.querySelector('.place-order-btn');
    if (placeOrderBtn) {
      placeOrderBtn.addEventListener('click', () => this.placeOrder(modal));
    }

    // Radio-card selection. Payment methods and delivery options share the
    // same card markup, so each group is scoped to its own step.
    ['.payment-step .payment-method', '.shipping-step .payment-method'].forEach(selector => {
      const cards = modal.querySelectorAll(selector);
      cards.forEach(card => {
        card.addEventListener('click', () => {
          cards.forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          const radio = card.querySelector('input[type="radio"]');
          if (radio) radio.checked = true;
        });
      });
    });

    // Card number formatting
    const cardNumberInput = modal.querySelector('#cardNumber');
    if (cardNumberInput) {
      cardNumberInput.addEventListener('input', this.formatCardNumber);
    }

    // Expiry date formatting
    const expiryInput = modal.querySelector('#expiryDate');
    if (expiryInput) {
      expiryInput.addEventListener('input', this.formatExpiryDate);
    }
  }

  /**
   * Go to previous step
   */
  goToPreviousStep(modal) {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.updateModalContent(modal);
    }
  }

  /**
   * Go to next step
   */
  async goToNextStep(modal) {
    if (await this.validateCurrentStep(modal)) {
      this.currentStep++;
      this.updateModalContent(modal);
    }
  }

  /**
   * Update modal content for current step
   */
  updateModalContent(modal) {
    const content = modal.querySelector('.checkout-content');
    const actions = modal.querySelector('.checkout-actions');
    const progressSteps = modal.querySelectorAll('.progress-step');

    // Update progress indicators
    progressSteps.forEach((step, index) => {
      if (index + 1 <= this.currentStep) {
        step.classList.add('active');
      } else {
        step.classList.remove('active');
      }
    });

    // Update content
    content.innerHTML = this.renderCurrentStep();
    actions.innerHTML = this.renderStepActions();

    // Re-add event listeners
    this.addCheckoutEventListeners(modal);
  }

  /**
   * Validate current step
   */
  async validateCurrentStep(modal) {
    switch (this.currentStep) {
      case 1:
        return this.validateShippingStep(modal);
      case 2:
        return this.validatePaymentStep(modal);
      default:
        return true;
    }
  }

  /**
   * Validate shipping step
   */
  validateShippingStep(modal) {
    const form = modal.querySelector('.shipping-form');
    const formData = new FormData(form);
    const shippingData = {};

    // Collect form data
    for (const [key, value] of formData.entries()) {
      shippingData[key] = value.trim();
    }

    // Validate required fields
    const labels = {
      firstName: 'First name', lastName: 'Last name', street: 'Street address',
      city: 'City or town', state: 'Province', zipCode: 'Postal code', phone: 'Mobile number'
    };
    const requiredFields = ['firstName', 'lastName', 'street', 'city', 'state', 'zipCode', 'phone'];
    for (const field of requiredFields) {
      if (!shippingData[field]) {
        this.notificationManager.show(`${labels[field]} is required`, 'error');
        return false;
      }
    }

    // South African postal codes are four digits
    if (!Marketplace.isValidPostalCode(shippingData.zipCode)) {
      this.notificationManager.show('Postal code must be 4 digits, for example 8001', 'error');
      return false;
    }

    if (!Marketplace.isValidPhone(shippingData.phone)) {
      this.notificationManager.show('Enter a valid SA mobile number, for example 082 123 4567', 'error');
      return false;
    }

    shippingData.phone = Marketplace.normalisePhone(shippingData.phone);
    shippingData.country = 'ZA';

    // Remember the chosen delivery option
    const delivery = form.querySelector('input[name="deliveryOption"]:checked');
    this.orderData.deliveryOption = delivery ? delivery.value : 'standard';

    // Save shipping data
    this.orderData.shippingAddress = shippingData;
    return true;
  }

  /**
   * Validate payment step
   */
  validatePaymentStep(modal) {
    const selectedMethod = modal.querySelector('input[name="paymentMethod"]:checked');
    if (!selectedMethod) {
      this.notificationManager.show('Please select a payment method', 'error');
      return false;
    }

    this.orderData.paymentMethod = selectedMethod.value;

    // Cash on delivery is capped for driver safety
    if (selectedMethod.value === 'cod') {
      const subtotal = this.cartManager.getSubtotal();
      if (Money.breakdown(subtotal, this.getDeliveryFee(subtotal)).total > 2000) {
        this.notificationManager.show('Cash on delivery is only available on orders under R2 000', 'error');
        return false;
      }
    }

    // Validate card details if selected
    if (selectedMethod.value === 'card') {
      const cardNumber = modal.querySelector('#cardNumber').value.replace(/\s/g, '');
      const expiryDate = modal.querySelector('#expiryDate').value;
      const cvv = modal.querySelector('#cvv').value;
      const cardName = modal.querySelector('#cardName').value.trim();

      if (!cardNumber || cardNumber.length < 13) {
        this.notificationManager.show('Please enter a valid card number', 'error');
        return false;
      }

      if (!expiryDate || !/^\d{2}\/\d{2}$/.test(expiryDate)) {
        this.notificationManager.show('Please enter a valid expiry date (MM/YY)', 'error');
        return false;
      }

      if (!cvv || cvv.length < 3) {
        this.notificationManager.show('Please enter a valid CVV', 'error');
        return false;
      }

      if (!cardName) {
        this.notificationManager.show('Please enter the name on card', 'error');
        return false;
      }

      // Save payment details (in real app, these would be tokenized)
      this.orderData.paymentDetails = {
        cardNumber: cardNumber.slice(-4), // Only store last 4 digits
        expiryDate,
        cardName
      };
    }

    return true;
  }

  /**
   * Place order
   */
  async placeOrder(modal) {
    try {
      const placeOrderBtn = modal.querySelector('.place-order-btn');
      placeOrderBtn.disabled = true;
      placeOrderBtn.textContent = 'Processing...';

      // Create order
      const response = await this.apiClient.post('/orders', {
        shippingAddress: this.orderData.shippingAddress,
        paymentMethod: this.orderData.paymentMethod,
        items: this.orderData.items
      });

      if (response.success) {
        // Show success message
        this.showOrderConfirmation(response.data.order, modal);
        
        // Clear cart
        this.cartManager.clearCart();
        
        this.notificationManager.show('Order placed successfully!', 'success');
      } else {
        throw new Error(response.error?.message || 'Failed to place order');
      }

    } catch (error) {
      console.error('Place order error:', error);
      this.notificationManager.show(error.message || 'Failed to place order', 'error');
      
      // Re-enable button
      const placeOrderBtn = modal.querySelector('.place-order-btn');
      placeOrderBtn.disabled = false;
      placeOrderBtn.textContent = 'Place Order';
    }
  }

  /**
   * Show order confirmation
   */
  showOrderConfirmation(order, modal) {
    const content = modal.querySelector('.checkout-content');
    const actions = modal.querySelector('.checkout-actions');

    content.innerHTML = `
      <div class="order-confirmation">
        <div class="confirmation-icon">
          <i class="fas fa-check-circle"></i>
        </div>
        <h3>Order Confirmed!</h3>
        <p>Thank you for your order. Your order number is:</p>
        <div class="order-number">#${order.id}</div>
        <p>You will receive an email confirmation shortly.</p>
        <div class="order-details">
          <h4>Order Summary</h4>
          <div class="summary-row">
            <span>Total Amount:</span>
            <span>${Money.format(order.totalAmount)}</span>
          </div>
          <div class="summary-row">
            <span>Status:</span>
            <span class="status-badge ${order.status}">${order.status.toUpperCase()}</span>
          </div>
        </div>
      </div>
    `;

    actions.innerHTML = `
      <button class="btn btn-primary" onclick="this.closest('.checkout-modal').remove()">
        Continue Shopping
      </button>
      <button class="btn btn-secondary" onclick="window.checkoutManager.viewOrderHistory()">
        View Orders
      </button>
    `;
  }

  /**
   * View order history
   */
  async viewOrderHistory() {
    try {
      // Close checkout modal if open
      const checkoutModal = document.querySelector('.checkout-modal');
      if (checkoutModal) {
        checkoutModal.remove();
      }

      // Show order history modal
      this.showOrderHistoryModal();

    } catch (error) {
      console.error('View order history error:', error);
      this.notificationManager.show('Failed to load order history', 'error');
    }
  }

  /**
   * Show order history modal
   */
  async showOrderHistoryModal() {
    try {
      const response = await this.apiClient.get('/orders');
      
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to fetch orders');
      }

      const orders = response.data.orders;
      const modal = this.createOrderHistoryModal(orders);
      document.body.appendChild(modal);
      
      setTimeout(() => {
        modal.classList.add('show');
      }, 10);

    } catch (error) {
      console.error('Show order history error:', error);
      this.notificationManager.show(error.message || 'Failed to load order history', 'error');
    }
  }

  /**
   * Create order history modal
   */
  createOrderHistoryModal(orders) {
    const modal = document.createElement('div');
    modal.className = 'order-history-modal';
    
    const ordersHtml = orders.length > 0 ? orders.map(order => `
      <div class="order-item" data-order-id="${order.id}">
        <div class="order-header">
          <div class="order-number">Order #${order.id}</div>
          <div class="order-date">${new Date(order.createdAt).toLocaleDateString()}</div>
          <div class="order-status">
            <span class="status-badge ${order.status}">${order.status.toUpperCase()}</span>
          </div>
        </div>
        <div class="order-details">
          <div class="order-total">${Money.format(order.totalAmount)}</div>
          <div class="order-items-count">${order.items.length} item${order.items.length !== 1 ? 's' : ''}</div>
          ${order.trackingNumber ? `<div class="tracking-number">Tracking: ${order.trackingNumber}</div>` : ''}
        </div>
        <div class="order-actions">
          <button class="btn btn-sm btn-secondary view-order-btn" data-order-id="${order.id}">
            View Details
          </button>
          ${order.status === 'pending' ? `
            <button class="btn btn-sm btn-danger cancel-order-btn" data-order-id="${order.id}">
              Cancel
            </button>
          ` : ''}
        </div>
      </div>
    `).join('') : '<div class="no-orders">No orders found</div>';

    modal.innerHTML = `
      <div class="order-history-modal-content">
        <div class="modal-header">
          <h2>Order History</h2>
          <button class="close-btn" onclick="this.closest('.order-history-modal').remove()">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <div class="orders-list">
          ${ordersHtml}
        </div>
      </div>
    `;

    // Add event listeners
    this.addOrderHistoryEventListeners(modal);
    
    return modal;
  }

  /**
   * Add event listeners to order history modal
   */
  addOrderHistoryEventListeners(modal) {
    // View order details
    const viewOrderBtns = modal.querySelectorAll('.view-order-btn');
    viewOrderBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const orderId = e.target.dataset.orderId;
        this.viewOrderDetails(orderId);
      });
    });

    // Cancel order
    const cancelOrderBtns = modal.querySelectorAll('.cancel-order-btn');
    cancelOrderBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const orderId = e.target.dataset.orderId;
        this.cancelOrder(orderId, modal);
      });
    });
  }

  /**
   * View order details
   */
  async viewOrderDetails(orderId) {
    try {
      const response = await this.apiClient.get(`/orders/${orderId}`);
      
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to fetch order details');
      }

      const order = response.data.order;
      this.showOrderDetailsModal(order);

    } catch (error) {
      console.error('View order details error:', error);
      this.notificationManager.show(error.message || 'Failed to load order details', 'error');
    }
  }

  /**
   * Show order details modal
   */
  showOrderDetailsModal(order) {
    const modal = document.createElement('div');
    modal.className = 'order-details-modal';
    
    const itemsHtml = order.items.map(item => `
      <div class="order-detail-item">
        <div class="item-image">
          <i class="${item.product.icon || 'fas fa-cube'}"></i>
        </div>
        <div class="item-info">
          <div class="item-name">${item.product.name}</div>
          <div class="item-quantity">Quantity: ${item.quantity}</div>
          <div class="item-price">${Money.format(item.price)} each</div>
        </div>
        <div class="item-total">${Money.format((item.price * item.quantity))}</div>
      </div>
    `).join('');

    modal.innerHTML = `
      <div class="order-details-modal-content">
        <div class="modal-header">
          <h2>Order #${order.id}</h2>
          <button class="close-btn" onclick="this.closest('.order-details-modal').remove()">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <div class="order-info">
          <div class="info-section">
            <h3>Order Information</h3>
            <div class="info-row">
              <span>Order Date:</span>
              <span>${new Date(order.createdAt).toLocaleDateString()}</span>
            </div>
            <div class="info-row">
              <span>Status:</span>
              <span class="status-badge ${order.status}">${order.status.toUpperCase()}</span>
            </div>
            <div class="info-row">
              <span>Payment Status:</span>
              <span class="status-badge ${order.paymentStatus}">${order.paymentStatus.toUpperCase()}</span>
            </div>
            ${order.trackingNumber ? `
              <div class="info-row">
                <span>Tracking Number:</span>
                <span>${order.trackingNumber}</span>
              </div>
            ` : ''}
          </div>
          
          <div class="info-section">
            <h3>Shipping Address</h3>
            <div class="address">
              ${order.shippingAddress.firstName} ${order.shippingAddress.lastName}<br>
              ${order.shippingAddress.street}<br>
              ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.zipCode}<br>
              ${order.shippingAddress.country}
            </div>
          </div>
          
          <div class="info-section">
            <h3>Order Items</h3>
            <div class="order-items">
              ${itemsHtml}
            </div>
          </div>
          
          <div class="info-section">
            <h3>Order Total</h3>
            <div class="total-amount">${Money.format(order.totalAmount)}</div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    
    setTimeout(() => {
      modal.classList.add('show');
    }, 10);
  }

  /**
   * Cancel order
   */
  async cancelOrder(orderId, modal) {
    try {
      if (!confirm('Are you sure you want to cancel this order?')) {
        return;
      }

      const response = await this.apiClient.put(`/orders/${orderId}/cancel`);
      
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to cancel order');
      }

      this.notificationManager.show('Order cancelled successfully', 'success');
      
      // Refresh order history
      modal.remove();
      this.showOrderHistoryModal();

    } catch (error) {
      console.error('Cancel order error:', error);
      this.notificationManager.show(error.message || 'Failed to cancel order', 'error');
    }
  }

  /**
   * Format card number input
   */
  formatCardNumber(e) {
    let value = e.target.value.replace(/\s/g, '').replace(/[^0-9]/gi, '');
    let formattedValue = value.match(/.{1,4}/g)?.join(' ') || value;
    e.target.value = formattedValue;
  }

  /**
   * Format expiry date input
   */
  formatExpiryDate(e) {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length >= 2) {
      value = value.substring(0, 2) + '/' + value.substring(2, 4);
    }
    e.target.value = value;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CheckoutManager;
}