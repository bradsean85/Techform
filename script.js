// Global managers
let apiClient;
let notificationManager;
let productManager;
let cartManager;
let userManager;
let enhancedCartModal;
let checkoutManager;
let mobileNavigationManager;
let swipeGestureManager;
let mobileFormOptimizer;

// Initialize the website
document.addEventListener('DOMContentLoaded', function() {
    initializeManagers();
    setupGlobalEventListeners();
    setupSmoothScrolling();
    renderCategoryNavigation();
});

// Render the header category strip and the landing-page category tiles
// from the shared marketplace taxonomy.
function renderCategoryNavigation() {
    if (typeof Marketplace === 'undefined') return;

    const bar = document.getElementById('categoryBar');
    if (bar) {
        bar.innerHTML = `
            <a href="#products" class="category-link is-active" data-category="all">
                <i class="fas fa-grip"></i> Everything
            </a>
            ${Marketplace.CATEGORIES.map(category => `
                <a href="#products" class="category-link" data-category="${category.slug}">
                    <i class="${category.icon}"></i> ${category.label}
                </a>
            `).join('')}
        `;

        bar.querySelectorAll('.category-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                bar.querySelectorAll('.category-link').forEach(l => l.classList.remove('is-active'));
                link.classList.add('is-active');
                if (window.productManager) {
                    window.productManager.selectCategory(link.dataset.category);
                }
            });
        });
    }

    const grid = document.getElementById('categoryGrid');
    if (grid) {
        grid.innerHTML = Marketplace.CATEGORIES.map(category => `
            <a href="#products" class="category-tile" data-category="${category.slug}">
                <i class="${category.icon}"></i>
                <span>${category.label}</span>
            </a>
        `).join('');

        grid.querySelectorAll('.category-tile').forEach(tile => {
            tile.addEventListener('click', (e) => {
                e.preventDefault();
                if (window.productManager) {
                    window.productManager.selectCategory(tile.dataset.category);
                }
                // Keep the header strip in step with the tile selection
                document.querySelectorAll('#categoryBar .category-link').forEach(link => {
                    link.classList.toggle('is-active', link.dataset.category === tile.dataset.category);
                });
            });
        });
    }

    // The strip was empty when SiteMotion measured it, so re-evaluate the
    // scroll affordance now that the links exist.
    if (window.siteMotion) {
        window.siteMotion.refreshScrollHints();
    }
}

// Initialize all managers
function initializeManagers() {
    // Initialize API client
    apiClient = new ApiClient();
    
    // Initialize notification manager
    notificationManager = new NotificationManager();
    
    // Initialize user manager
    userManager = new UserManager(apiClient);
    
    // Initialize cart manager
    cartManager = new CartManager();
    
    // Initialize product manager
    productManager = new ProductManager(apiClient);
    
    // Initialize enhanced cart modal
    enhancedCartModal = new EnhancedCartModal(cartManager, userManager, notificationManager);
    
    // Initialize checkout manager
    checkoutManager = new CheckoutManager(apiClient, cartManager, userManager, notificationManager);
    
    // Initialize mobile enhancements
    mobileNavigationManager = new MobileNavigationManager();
    swipeGestureManager = new SwipeGestureManager();
    mobileFormOptimizer = new MobileFormOptimizer();
    
    // Initialize mobile optimizations
    mobileNavigationManager.initializeMobileOptimizations();
    swipeGestureManager.initialize();
    mobileFormOptimizer.initialize();
    
    // Make managers globally available
    window.apiClient = apiClient;
    window.notificationManager = notificationManager;
    window.productManager = productManager;
    window.cartManager = cartManager;
    window.userManager = userManager;
    window.enhancedCartModal = enhancedCartModal;
    window.checkoutManager = checkoutManager;
    window.mobileNavigationManager = mobileNavigationManager;
    window.swipeGestureManager = swipeGestureManager;
    window.mobileFormOptimizer = mobileFormOptimizer;
    
    // Set up authentication integration
    setupAuthIntegration();
}

// Setup authentication integration
function setupAuthIntegration() {
    // Listen for authentication events
    window.addEventListener('userAuthenticated', function(event) {
        const { user, token } = event.detail;
        
        // Update API client token
        apiClient.setToken(token);
        
        // Update cart manager authentication status
        cartManager.setAuthenticated(true, token);
        
        // Sync cart with server
        cartManager.syncWithServer();
        
        notificationManager.success(`Welcome back, ${user.firstName}!`);
    });
    
    window.addEventListener('userLoggedOut', function() {
        // Clear API client token
        apiClient.setToken(null);
        
        // Update cart manager authentication status
        cartManager.setAuthenticated(false);
        
        notificationManager.info('You have been logged out');
    });
}

// Setup global event listeners
function setupGlobalEventListeners() {
    // Listen for add to cart events from product manager
    window.addEventListener('addToCart', async function(event) {
        const { productId, quantity } = event.detail;
        
        try {
            await cartManager.addItem(productId, quantity);
            showAddToCartFeedback();
        } catch (error) {
            console.error('Failed to add item to cart:', error);
            
            // Handle specific inventory errors
            if (error.message.includes('stock') || error.message.includes('inventory')) {
                notificationManager.show(error.message, 'error');
                // Refresh product display to show updated inventory
                if (window.productManager) {
                    window.productManager.loadProducts();
                }
            } else if (error.message.includes('available')) {
                notificationManager.show('Product is no longer available', 'error');
                if (window.productManager) {
                    window.productManager.loadProducts();
                }
            } else {
                notificationManager.show('Failed to add item to cart', 'error');
            }
        }
    });
    
    // Listen for cart updates
    window.addEventListener('cartUpdated', function(event) {
        updateCartDisplay(event.detail);
    });
    
    // Shopping cart click handler
    const cartIcon = document.querySelector('.fa-shopping-cart');
    if (cartIcon) {
        cartIcon.addEventListener('click', function() {
            enhancedCartModal.show();
        });
    }
    
    // Initial cart display update
    setTimeout(() => {
        updateCartDisplay({
            items: cartManager.getItems(),
            total: cartManager.getTotal(),
            itemCount: cartManager.getItemCount()
        });
    }, 100);
    
    // Periodic cart validation for inventory changes
    setInterval(async () => {
        if (cartManager.getItemCount() > 0) {
            try {
                const validation = await cartManager.validateCart();
                if (!validation.isValid && validation.issues.length > 0) {
                    await cartManager.handleCartIssues(validation.issues);
                }
            } catch (error) {
                console.warn('Cart validation failed:', error);
            }
        }
    }, 60000); // Check every minute
}

// Setup smooth scrolling for navigation
function setupSmoothScrolling() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

// Update cart display
function updateCartDisplay(cartData) {
    const cartCount = document.querySelector('.cart-count');
    if (cartCount) {
        cartCount.textContent = cartData.itemCount;
        
        // Add pulse animation for updates
        cartCount.style.animation = 'none';
        setTimeout(() => {
            cartCount.style.animation = 'pulse 0.5s ease';
        }, 10);
    }
}

// Show feedback when item is added to cart
function showAddToCartFeedback() {
    const cartIcon = document.querySelector('.fa-shopping-cart');
    if (cartIcon) {
        cartIcon.style.color = '#00d4ff';
        cartIcon.style.transform = 'scale(1.2)';
        cartIcon.style.textShadow = '0 0 15px #00d4ff';
        
        setTimeout(() => {
            cartIcon.style.color = '';
            cartIcon.style.transform = '';
            cartIcon.style.textShadow = '';
        }, 500);
    }
}

// Legacy cart functions for backward compatibility
function showCart() {
    enhancedCartModal.show();
}

// Cart management functions for backward compatibility
function updateCartQuantity(productId, newQuantity) {
    // This will be handled by the enhanced cart modal
    console.warn('updateCartQuantity is deprecated. Use EnhancedCartModal instead.');
}

function removeCartItem(productId) {
    // This will be handled by the enhanced cart modal
    console.warn('removeCartItem is deprecated. Use EnhancedCartModal instead.');
}

function closeCartModal() {
    if (enhancedCartModal) {
        enhancedCartModal.close();
    }
}

function proceedToCheckout() {
    if (enhancedCartModal) {
        enhancedCartModal.proceedToCheckout();
    }
}