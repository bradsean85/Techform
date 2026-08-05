class ProductManager {
  constructor(apiClient) {
    this.apiClient = apiClient;
    this.products = [];
    this.filteredProducts = [];
    this.currentFilters = {};
    this.searchQuery = '';
    this.isLoading = false;
    
    // DOM elements
    this.productGrid = document.getElementById('productGrid');
    this.searchInput = null;
    this.filterContainer = null;
    
    this.init();
  }

  init() {
    this.setupSearchUI();
    this.setupFilterUI();
    this.loadProducts();
  }

  // Setup search UI. The header carries a permanent search field on pages
  // that have one; older pages fall back to the icon-toggled input.
  setupSearchUI() {
    const headerSearch = document.getElementById('siteSearch');

    if (headerSearch) {
      this.searchInput = headerSearch;

      headerSearch.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.debounceSearch();
      });

      headerSearch.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.performSearch();
          this.scrollToResults();
        }
      });

      const button = document.getElementById('siteSearchBtn');
      if (button) {
        button.addEventListener('click', () => {
          this.performSearch();
          this.scrollToResults();
        });
      }
      return;
    }

    const searchIcon = document.querySelector('.fa-search');
    if (searchIcon) {
      searchIcon.addEventListener('click', () => {
        this.toggleSearchInput();
      });
    }
  }

  // Bring the grid into view after a search from the header
  scrollToResults() {
    const products = document.getElementById('products');
    if (products) {
      products.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Filter to a category from outside the filter strip (e.g. the nav)
  selectCategory(category) {
    this.currentFilters.category = category === 'all' ? null : category;
    this.createFilterButtons();
    this.applyFilters();
    this.scrollToResults();
  }

  // Toggle search input visibility
  toggleSearchInput() {
    if (!this.searchInput) {
      this.createSearchInput();
    } else {
      this.removeSearchInput();
    }
  }

  // Create search input element
  createSearchInput() {
    const navIcons = document.querySelector('.nav-icons');
    
    this.searchInput = document.createElement('input');
    this.searchInput.type = 'text';
    this.searchInput.placeholder = 'Search products...';
    this.searchInput.className = 'search-input';
    this.searchInput.setAttribute('aria-label', 'Search products');

    // Add event listeners
    this.searchInput.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.debounceSearch();
    });

    this.searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.performSearch();
      }
    });

    this.searchInput.addEventListener('blur', () => {
      setTimeout(() => this.removeSearchInput(), 200);
    });

    navIcons.insertBefore(this.searchInput, navIcons.firstChild);
    this.searchInput.focus();
  }

  // Remove search input
  removeSearchInput() {
    if (this.searchInput) {
      this.searchInput.remove();
      this.searchInput = null;
    }
  }

  // Debounced search
  debounceSearch() {
    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.performSearch();
    }, 300);
  }

  // Setup filter UI
  setupFilterUI() {
    // Create filter container if it doesn't exist
    const productsSection = document.getElementById('products');
    if (!productsSection) return;

    const container = productsSection.querySelector('.container');

    if (!this.filterContainer) {
      this.filterContainer = document.createElement('div');
      this.filterContainer.className = 'filter-container';
      this.filterContainer.setAttribute('role', 'group');
      this.filterContainer.setAttribute('aria-label', 'Filter products by category');

      container.insertBefore(this.filterContainer, this.productGrid);
      this.createFilterButtons();
    }
  }

  // Build the category filters from the categories actually in the catalogue
  createFilterButtons() {
    if (!this.filterContainer) return;

    const fromProducts = [...new Set(
      this.products.map(product => (product.category || '').toLowerCase()).filter(Boolean)
    )].sort();

    const categories = ['all', ...fromProducts];
    const activeCategory = this.currentFilters.category || 'all';

    this.filterContainer.innerHTML = '';

    categories.forEach(category => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = category === 'all'
        ? 'Everything'
        : Marketplace.categoryLabel(category);
      button.className = 'filter-button';
      button.dataset.category = category;

      if (category === activeCategory) {
        button.classList.add('active');
      }

      button.addEventListener('click', () => {
        this.setActiveFilter(button, category);
      });

      this.filterContainer.appendChild(button);
    });
  }

  // Set active filter
  setActiveFilter(activeButton, category) {
    this.filterContainer.querySelectorAll('.filter-button').forEach(btn => {
      btn.classList.remove('active');
    });

    activeButton.classList.add('active');

    // Apply filter
    this.currentFilters.category = category === 'all' ? null : category;
    this.applyFilters();
  }

  // Escape user-supplied values before they reach innerHTML.
  // Product copy comes from third-party merchants, so it is never trusted.
  escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // First uploaded image for a product, if it has one
  getPrimaryImage(product) {
    const images = Array.isArray(product.images) ? product.images : [];
    return images.length > 0 ? images[0] : null;
  }

  // Visual shown when a product has no usable photograph.
  // Catalogue entries store either a Font Awesome class or a bare emoji.
  iconMarkup(product) {
    const icon = (product.icon || '').trim();
    if (/^fa[a-z]?\s/.test(icon)) {
      return `<i class="${this.escapeHtml(icon)}"></i>`;
    }
    if (icon) {
      return `<span class="product-emoji">${this.escapeHtml(icon)}</span>`;
    }
    return '<i class="fas fa-cube"></i>';
  }

  // Fall back to the icon if the product photo fails to load
  watchImage(scope, product) {
    const img = scope.querySelector('img');
    if (!img) return;

    img.addEventListener('error', () => {
      img.insertAdjacentHTML('afterend', this.iconMarkup(product));
      img.remove();
    }, { once: true });
  }

  // Load products from API or fallback data
  async loadProducts(filters = {}) {
    this.showLoading(true);
    
    try {
      // Try to load from API first
      if (this.apiClient) {
        const response = await this.apiClient.get('/products', { params: filters });
        if (!response.success) {
          throw new Error('API request failed');
        }

        // The API wraps the collection as { data: { products, pagination } };
        // older builds returned the array directly, so accept both.
        const payload = response.data;
        this.products = Array.isArray(payload) ? payload : (payload.products || []);
      } else {
        throw new Error('No API client available');
      }
    } catch (error) {
      console.warn('Failed to load products from API, using fallback data:', error);
      // Fallback to hardcoded products
      this.products = this.getFallbackProducts();
    }
    
    this.filteredProducts = [...this.products];
    this.createFilterButtons();
    this.renderProducts();
    this.showLoading(false);
  }

  // Offline fallback so the grid is never empty if the API is unreachable
  getFallbackProducts() {
    return [
      {
        id: 1,
        name: "Handwoven Mohair Throw",
        description: "Loomed in the Karoo from Eastern Cape mohair. Warm, light and made to outlast a few winters.",
        price: 1450,
        icon: "fas fa-couch",
        category: "home-living",
        inventory: 15,
        isActive: true
      },
      {
        id: 2,
        name: "Rooibos & Honeybush Sampler",
        description: "Six single-estate blends from Clanwilliam, packed the week they were harvested.",
        price: 285,
        icon: "fas fa-mug-hot",
        category: "food-drink",
        inventory: 40,
        isActive: true
      },
      {
        id: 3,
        name: "Beaded Ndebele Wall Piece",
        description: "Glass-bead panel made by a collective outside Mpumalanga. Every piece is one of one.",
        price: 2100,
        icon: "fas fa-palette",
        category: "art-craft",
        inventory: 4,
        isActive: true
      },
      {
        id: 4,
        name: "Leather Veldskoen — Tan",
        description: "Full-grain leather, stitched sole, broken in by about the third wear.",
        price: 1290,
        icon: "fas fa-shirt",
        category: "fashion",
        inventory: 22,
        isActive: true
      },
      {
        id: 5,
        name: "Marula & Baobab Body Oil",
        description: "Cold-pressed marula with baobab, bottled in Limpopo. Unscented and vegan.",
        price: 340,
        icon: "fas fa-spa",
        category: "beauty-wellness",
        inventory: 60,
        isActive: true
      },
      {
        id: 6,
        name: "Braai Grid & Tongs Set",
        description: "Stainless hinged grid with hardwood-handled tongs. Fits most standard braai stands.",
        price: 690,
        icon: "fas fa-fire",
        category: "sport-outdoor",
        inventory: 18,
        isActive: true
      }
    ];
  }

  // Search products
  async searchProducts(query) {
    this.searchQuery = query;
    this.performSearch();
  }

  // Perform search
  performSearch() {
    if (!this.searchQuery.trim()) {
      this.filteredProducts = [...this.products];
    } else {
      const query = this.searchQuery.toLowerCase();
      this.filteredProducts = this.products.filter(product =>
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        (product.category && product.category.toLowerCase().includes(query))
      );
    }
    
    this.applyFilters();
  }

  // Apply current filters
  applyFilters() {
    let filtered = [...this.products];

    // Apply search filter
    if (this.searchQuery.trim()) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(product =>
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        (product.category && product.category.toLowerCase().includes(query))
      );
    }

    // Apply category filter
    if (this.currentFilters.category) {
      filtered = filtered.filter(product =>
        product.category && product.category.toLowerCase().includes(this.currentFilters.category)
      );
    }

    this.filteredProducts = filtered;
    this.renderProducts();
  }

  // Render products
  renderProducts() {
    if (!this.productGrid) return;

    this.productGrid.innerHTML = '';

    if (this.filteredProducts.length === 0) {
      this.showNoResults();
      return;
    }

    this.filteredProducts.forEach(product => {
      const productCard = this.createProductCard(product);
      this.productGrid.appendChild(productCard);
    });
  }

  // Create product card
  createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.productId = product.id;

    const isOutOfStock = product.inventory <= 0;
    const isLowStock = product.inventory > 0 && product.inventory <= 5;
    const image = this.getPrimaryImage(product);
    const name = this.escapeHtml(product.name);

    card.innerHTML = `
      <div class="product-image">
        ${image
          ? `<img src="${this.escapeHtml(image)}" alt="${name}" loading="lazy">`
          : this.iconMarkup(product)}
        ${isOutOfStock ? '<div class="stock-overlay">Out of stock</div>' : ''}
        ${isLowStock ? '<div class="stock-indicator">Low stock</div>' : ''}
      </div>
      <h3>${name}</h3>
      <p>${this.escapeHtml(product.description)}</p>
      <div class="product-meta">
        <span class="product-price">${Money.format(Number(product.price))}</span>
        ${product.merchantName
          ? `<span class="product-seller">by <strong>${this.escapeHtml(product.merchantName)}</strong></span>`
          : ''}
      </div>
      <div class="product-actions">
        <button class="add-to-cart touch-friendly"
                onclick="window.productManager.addToCart(${product.id})"
                ${isOutOfStock ? 'disabled' : ''}>
          <span>${isOutOfStock ? 'Out of stock' : 'Add to cart'}</span>
        </button>
        <button class="view-details touch-friendly" onclick="window.productManager.showProductDetails(${product.id})">
          Details
        </button>
      </div>
    `;

    this.watchImage(card.querySelector('.product-image'), product);

    // Add click handler for card
    card.addEventListener('click', (e) => {
      if (!e.target.closest('button')) {
        this.showProductDetails(product.id);
      }
    });

    return card;
  }

  // Show no results message
  showNoResults() {
    this.productGrid.innerHTML = `
      <div class="no-results">
        <i class="fas fa-search" style="font-size: 4rem; color: var(--neon-cyan); margin-bottom: 1rem;"></i>
        <h3 style="color: var(--neon-cyan); margin-bottom: 1rem;">No Products Found</h3>
        <p style="color: #ccc;">Try adjusting your search or filters</p>
        <button onclick="window.productManager.clearFilters()" 
                style="margin-top: 1rem; background: var(--neon-pink); border: 1px solid var(--neon-pink); color: white; padding: 10px 20px; cursor: pointer;">
          Clear Filters
        </button>
      </div>
    `;
  }

  // Clear all filters
  clearFilters() {
    this.searchQuery = '';
    this.currentFilters = {};
    
    // Reset filter buttons
    this.filterContainer.querySelectorAll('.filter-button').forEach(btn => {
      btn.classList.remove('active');
      btn.style.background = 'transparent';
      btn.style.color = 'var(--neon-cyan)';
      btn.style.boxShadow = 'none';
    });

    // Set "All" as active
    const allButton = this.filterContainer.querySelector('[data-category="all"]');
    if (allButton) {
      allButton.classList.add('active');
      allButton.style.background = 'var(--neon-cyan)';
      allButton.style.color = 'var(--dark-bg)';
    }

    this.filteredProducts = [...this.products];
    this.renderProducts();
  }

  // Add to cart
  async addToCart(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    if (product.inventory <= 0) {
      this.showNotification('Product is out of stock', 'error');
      return;
    }

    try {
      // Dispatch event for cart manager to handle
      window.dispatchEvent(new CustomEvent('addToCart', {
        detail: { productId, quantity: 1 }
      }));
      
      this.showNotification(`${product.name} added to cart!`, 'success');
    } catch (error) {
      console.error('Failed to add item to cart:', error);
      this.showNotification('Failed to add item to cart', 'error');
    }
  }

  // Show product details modal
  showProductDetails(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    this.createProductModal(product);
  }

  // Create product details modal
  createProductModal(product) {
    // Remove existing modal
    const existingModal = document.querySelector('.product-modal');
    if (existingModal) {
      existingModal.remove();
    }

    const image = this.getPrimaryImage(product);
    const name = this.escapeHtml(product.name);
    const isOutOfStock = product.inventory <= 0;
    const specs = product.specifications && typeof product.specifications === 'object'
      ? Object.entries(product.specifications)
      : [];

    const modal = document.createElement('div');
    modal.className = 'product-modal modal-overlay';
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h2>${name}</h2>
          <button class="modal-close" aria-label="Close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="modal-image">
            ${image
              ? `<img src="${this.escapeHtml(image)}" alt="${name}">`
              : this.iconMarkup(product)}
          </div>
          <div class="modal-price">${Money.format(Number(product.price))}</div>
          ${product.merchantName
            ? `<p class="product-seller">Sold by <strong>${this.escapeHtml(product.merchantName)}</strong></p>`
            : ''}
          <p class="modal-description">${this.escapeHtml(product.description)}</p>
          <div class="modal-details">
            <div class="info-row">
              <span>Availability</span>
              <span class="modal-stock">
                <span class="inventory-status ${isOutOfStock ? 'out-of-stock' : product.inventory <= 5 ? 'low-stock' : 'in-stock'}">
                  ${isOutOfStock ? 'Out of stock' : `${product.inventory} in stock`}
                </span>
              </span>
            </div>
            ${product.category ? `
              <div class="info-row">
                <span>Category</span>
                <span>${this.escapeHtml(product.category)}</span>
              </div>` : ''}
            ${specs.map(([key, value]) => `
              <div class="info-row">
                <span>${this.escapeHtml(key)}</span>
                <span>${this.escapeHtml(value)}</span>
              </div>`).join('')}
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary btn-block"
                    onclick="window.productManager.addToCart(${product.id})"
                    ${isOutOfStock ? 'disabled' : ''}>
              <span>${isOutOfStock ? 'Out of stock' : 'Add to cart'}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    // Close on button, backdrop click, or Escape
    const close = () => {
      modal.remove();
      document.removeEventListener('keydown', onKeydown);
    };

    const onKeydown = (e) => {
      if (e.key === 'Escape') close();
    };

    this.watchImage(modal.querySelector('.modal-image'), product);

    modal.querySelector('.modal-close').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', onKeydown);

    document.body.appendChild(modal);
  }

  // Show loading state
  showLoading(show) {
    this.isLoading = show;
    
    if (show) {
      this.productGrid.innerHTML = `
        <div class="loading-container">
          <div class="loading-spinner"></div>
          <p>Loading products...</p>
        </div>
      `;
    }
  }

  // Show notification through the shared manager when one is available
  showNotification(message, type = 'info') {
    if (window.notificationManager) {
      window.notificationManager.show(message, type);
      return;
    }
    console.log(`[${type}] ${message}`);
  }

  // Get product by ID
  getProduct(productId) {
    return this.products.find(p => p.id === productId);
  }

  // Refresh products
  async refresh() {
    await this.loadProducts();
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ProductManager;
}