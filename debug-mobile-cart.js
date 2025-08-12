// Debug script to identify mobile navigation and cart issues

console.log('=== DEBUG SCRIPT LOADED ===');

// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM Content Loaded');
    
    // Check if all required elements exist
    setTimeout(() => {
        console.log('=== CHECKING DOM ELEMENTS ===');
        
        const mobileToggle = document.querySelector('.mobile-nav-toggle');
        const navMenu = document.querySelector('.nav-menu');
        const cartIcon = document.querySelector('.fa-shopping-cart');
        const cartCount = document.querySelector('.cart-count');
        
        console.log('Mobile toggle button:', mobileToggle);
        console.log('Nav menu:', navMenu);
        console.log('Cart icon:', cartIcon);
        console.log('Cart count:', cartCount);
        
        // Check if managers are initialized
        console.log('=== CHECKING MANAGERS ===');
        console.log('mobileNavigationManager:', window.mobileNavigationManager);
        console.log('cartManager:', window.cartManager);
        console.log('enhancedCartModal:', window.enhancedCartModal);
        console.log('notificationManager:', window.notificationManager);
        
        // Test mobile navigation
        if (mobileToggle && window.mobileNavigationManager) {
            console.log('=== TESTING MOBILE NAVIGATION ===');
            
            // Add click listener to debug
            mobileToggle.addEventListener('click', function(e) {
                console.log('Mobile toggle clicked!', e);
                console.log('Current menu classes:', navMenu.className);
                console.log('Manager isMenuOpen:', window.mobileNavigationManager.isMenuOpen);
            });
            
            // Test the toggle function directly
            console.log('Testing mobile menu toggle...');
            try {
                window.mobileNavigationManager.toggleMobileMenu();
                console.log('Mobile menu toggle successful');
                console.log('Menu classes after toggle:', navMenu.className);
                
                // Toggle back
                setTimeout(() => {
                    window.mobileNavigationManager.toggleMobileMenu();
                    console.log('Menu classes after second toggle:', navMenu.className);
                }, 1000);
            } catch (error) {
                console.error('Error testing mobile menu:', error);
            }
        }
        
        // Test cart functionality
        if (cartIcon && window.cartManager && window.enhancedCartModal) {
            console.log('=== TESTING CART FUNCTIONALITY ===');
            
            // Add click listener to debug
            cartIcon.addEventListener('click', function(e) {
                console.log('Cart icon clicked!', e);
                console.log('Cart items:', window.cartManager.getItems());
                console.log('Cart count:', window.cartManager.getItemCount());
            });
            
            // Add test items to cart
            console.log('Adding test items to cart...');
            try {
                const testItems = [
                    {
                        id: 1,
                        name: 'Neural Interface',
                        price: 299.99,
                        icon: 'fas fa-microchip',
                        description: 'Advanced neural processing unit',
                        inventory: 10,
                        quantity: 1
                    },
                    {
                        id: 2,
                        name: 'Cyber Assistant',
                        price: 599.99,
                        icon: 'fas fa-robot',
                        description: 'AI-powered personal assistant',
                        inventory: 5,
                        quantity: 1
                    }
                ];
                
                // Add items directly to cart for testing
                window.cartManager.cart = testItems;
                window.cartManager.updateCartDisplay();
                
                console.log('Test items added to cart');
                console.log('Cart contents:', window.cartManager.getItems());
                console.log('Cart total:', window.cartManager.getTotal());
                
                // Test opening cart modal
                setTimeout(() => {
                    console.log('Testing cart modal...');
                    try {
                        window.enhancedCartModal.show();
                        console.log('Cart modal opened successfully');
                    } catch (error) {
                        console.error('Error opening cart modal:', error);
                    }
                }, 2000);
                
            } catch (error) {
                console.error('Error testing cart:', error);
            }
        }
        
        // Check CSS styles
        console.log('=== CHECKING CSS STYLES ===');
        const computedToggleStyle = window.getComputedStyle(mobileToggle);
        console.log('Mobile toggle display:', computedToggleStyle.display);
        console.log('Mobile toggle visibility:', computedToggleStyle.visibility);
        
        const computedMenuStyle = window.getComputedStyle(navMenu);
        console.log('Nav menu display:', computedMenuStyle.display);
        console.log('Nav menu visibility:', computedMenuStyle.visibility);
        
    }, 2000); // Wait 2 seconds for everything to initialize
});

// Listen for errors
window.addEventListener('error', function(e) {
    console.error('JavaScript Error:', e.error);
    console.error('Error message:', e.message);
    console.error('Error filename:', e.filename);
    console.error('Error line:', e.lineno);
});

// Listen for unhandled promise rejections
window.addEventListener('unhandledrejection', function(e) {
    console.error('Unhandled Promise Rejection:', e.reason);
});

console.log('=== DEBUG SCRIPT SETUP COMPLETE ===');