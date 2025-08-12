/**
 * MobileNavigationManager - Handles mobile-specific navigation patterns
 */
class MobileNavigationManager {
    constructor() {
        this.isMenuOpen = false;
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.swipeThreshold = 50;
        this.init();
    }

    /**
     * Initialize mobile navigation
     */
    init() {
        this.setupMobileMenu();
        this.setupTouchGestures();
        this.setupAccessibility();
        this.handleOrientationChange();
    }

    /**
     * Setup mobile hamburger menu
     */
    setupMobileMenu() {
        const toggleBtn = document.querySelector('.mobile-nav-toggle');
        const navMenu = document.querySelector('.nav-menu');
        
        if (!toggleBtn || !navMenu) return;

        // Toggle menu on button click
        toggleBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleMobileMenu();
        });

        // Close menu when clicking nav links
        const navLinks = navMenu.querySelectorAll('a');
        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                this.closeMobileMenu();
            });
        });

        // Close menu when clicking outside
        document.addEventListener('click', (e) => {
            if (this.isMenuOpen && 
                !toggleBtn.contains(e.target) && 
                !navMenu.contains(e.target)) {
                this.closeMobileMenu();
            }
        });

        // Handle escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isMenuOpen) {
                this.closeMobileMenu();
                toggleBtn.focus();
            }
        });
    }

    /**
     * Toggle mobile menu
     */
    toggleMobileMenu() {
        if (this.isMenuOpen) {
            this.closeMobileMenu();
        } else {
            this.openMobileMenu();
        }
    }

    /**
     * Open mobile menu
     */
    openMobileMenu() {
        const toggleBtn = document.querySelector('.mobile-nav-toggle');
        const navMenu = document.querySelector('.nav-menu');
        const toggleIcon = toggleBtn.querySelector('i');
        
        this.isMenuOpen = true;
        toggleBtn.classList.add('active');
        navMenu.classList.add('mobile-open');
        toggleIcon.className = 'fas fa-times';
        
        // Set ARIA attributes
        toggleBtn.setAttribute('aria-expanded', 'true');
        navMenu.setAttribute('aria-hidden', 'false');
        
        // Focus first menu item
        const firstLink = navMenu.querySelector('a');
        if (firstLink) {
            setTimeout(() => firstLink.focus(), 100);
        }
    }

    /**
     * Close mobile menu
     */
    closeMobileMenu() {
        const toggleBtn = document.querySelector('.mobile-nav-toggle');
        const navMenu = document.querySelector('.nav-menu');
        const toggleIcon = toggleBtn.querySelector('i');
        
        this.isMenuOpen = false;
        toggleBtn.classList.remove('active');
        navMenu.classList.remove('mobile-open');
        toggleIcon.className = 'fas fa-bars';
        
        // Set ARIA attributes
        toggleBtn.setAttribute('aria-expanded', 'false');
        navMenu.setAttribute('aria-hidden', 'true');
    }

    /**
     * Setup touch gestures for navigation
     */
    setupTouchGestures() {
        // Swipe to close menu
        document.addEventListener('touchstart', (e) => {
            this.touchStartX = e.touches[0].clientX;
            this.touchStartY = e.touches[0].clientY;
        }, { passive: true });

        document.addEventListener('touchend', (e) => {
            if (!this.isMenuOpen) return;
            
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            const deltaX = touchEndX - this.touchStartX;
            const deltaY = touchEndY - this.touchStartY;
            
            // Check if it's a horizontal swipe (more horizontal than vertical)
            if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > this.swipeThreshold) {
                // Swipe left to close menu
                if (deltaX < 0) {
                    this.closeMobileMenu();
                }
            }
        }, { passive: true });
    }

    /**
     * Setup accessibility features
     */
    setupAccessibility() {
        const toggleBtn = document.querySelector('.mobile-nav-toggle');
        const navMenu = document.querySelector('.nav-menu');
        
        if (!toggleBtn || !navMenu) return;

        // Set initial ARIA attributes
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.setAttribute('aria-controls', 'nav-menu');
        navMenu.setAttribute('id', 'nav-menu');
        navMenu.setAttribute('aria-hidden', 'true');

        // Keyboard navigation within menu
        navMenu.addEventListener('keydown', (e) => {
            if (!this.isMenuOpen) return;

            const focusableElements = navMenu.querySelectorAll('a');
            const currentIndex = Array.from(focusableElements).indexOf(document.activeElement);

            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    const nextIndex = (currentIndex + 1) % focusableElements.length;
                    focusableElements[nextIndex].focus();
                    break;
                    
                case 'ArrowUp':
                    e.preventDefault();
                    const prevIndex = currentIndex === 0 ? focusableElements.length - 1 : currentIndex - 1;
                    focusableElements[prevIndex].focus();
                    break;
                    
                case 'Home':
                    e.preventDefault();
                    focusableElements[0].focus();
                    break;
                    
                case 'End':
                    e.preventDefault();
                    focusableElements[focusableElements.length - 1].focus();
                    break;
            }
        });
    }

    /**
     * Handle orientation changes
     */
    handleOrientationChange() {
        window.addEventListener('orientationchange', () => {
            // Close menu on orientation change to prevent layout issues
            if (this.isMenuOpen) {
                setTimeout(() => {
                    this.closeMobileMenu();
                }, 100);
            }
        });

        // Also handle resize events
        window.addEventListener('resize', () => {
            // Close mobile menu if screen becomes large enough
            if (window.innerWidth > 768 && this.isMenuOpen) {
                this.closeMobileMenu();
            }
        });
    }

    /**
     * Check if device is mobile
     */
    isMobileDevice() {
        return window.innerWidth <= 768 || 
               /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }

    /**
     * Get touch-friendly element size
     */
    getTouchFriendlySize() {
        return this.isMobileDevice() ? '48px' : '40px';
    }

    /**
     * Add touch-friendly class to elements
     */
    makeTouchFriendly(elements) {
        if (!this.isMobileDevice()) return;
        
        elements.forEach(element => {
            element.classList.add('touch-friendly');
        });
    }

    /**
     * Setup smooth scrolling for mobile
     */
    setupSmoothScrolling() {
        const navLinks = document.querySelectorAll('.nav-menu a[href^="#"]');
        
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                
                const targetId = link.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);
                
                if (targetElement) {
                    // Close mobile menu first
                    this.closeMobileMenu();
                    
                    // Smooth scroll to target
                    setTimeout(() => {
                        targetElement.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start'
                        });
                    }, 300);
                }
            });
        });
    }

    /**
     * Optimize touch interactions
     */
    optimizeTouchInteractions() {
        // Add touch feedback to interactive elements
        const interactiveElements = document.querySelectorAll(
            'button, .add-to-cart, .view-details, .nav-icons i, .cta-button'
        );

        interactiveElements.forEach(element => {
            // Add touch start feedback
            element.addEventListener('touchstart', () => {
                element.style.transform = 'scale(0.95)';
            }, { passive: true });

            // Remove touch feedback
            element.addEventListener('touchend', () => {
                setTimeout(() => {
                    element.style.transform = '';
                }, 100);
            }, { passive: true });

            // Handle touch cancel
            element.addEventListener('touchcancel', () => {
                element.style.transform = '';
            }, { passive: true });
        });
    }

    /**
     * Setup viewport meta tag optimization
     */
    setupViewportOptimization() {
        // Ensure proper viewport meta tag exists
        let viewportMeta = document.querySelector('meta[name="viewport"]');
        
        if (!viewportMeta) {
            viewportMeta = document.createElement('meta');
            viewportMeta.name = 'viewport';
            document.head.appendChild(viewportMeta);
        }
        
        // Set optimal viewport settings
        viewportMeta.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes';
    }

    /**
     * Initialize all mobile optimizations
     */
    initializeMobileOptimizations() {
        this.setupSmoothScrolling();
        this.optimizeTouchInteractions();
        this.setupViewportOptimization();
        
        // Make buttons touch-friendly
        const buttons = document.querySelectorAll('button, .add-to-cart, .view-details');
        this.makeTouchFriendly(Array.from(buttons));
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MobileNavigationManager;
}