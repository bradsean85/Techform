/**
 * MobileFormOptimizer - Optimizes forms for mobile devices
 */
class MobileFormOptimizer {
    constructor() {
        this.init();
    }

    /**
     * Initialize mobile form optimizations
     */
    init() {
        this.optimizeInputTypes();
        this.setupFormValidation();
        this.setupKeyboardOptimizations();
        this.setupTouchOptimizations();
        this.setupAccessibility();
    }

    /**
     * Optimize input types for mobile keyboards
     */
    optimizeInputTypes() {
        // Email inputs
        const emailInputs = document.querySelectorAll('input[type="email"], input[name*="email"]');
        emailInputs.forEach(input => {
            input.type = 'email';
            input.autocomplete = 'email';
            input.inputMode = 'email';
        });

        // Phone inputs
        const phoneInputs = document.querySelectorAll('input[type="tel"], input[name*="phone"]');
        phoneInputs.forEach(input => {
            input.type = 'tel';
            input.autocomplete = 'tel';
            input.inputMode = 'tel';
        });

        // Numeric inputs
        const numericInputs = document.querySelectorAll('input[name*="zip"], input[name*="postal"], input[name*="cvv"]');
        numericInputs.forEach(input => {
            input.inputMode = 'numeric';
            input.pattern = '[0-9]*';
        });

        // Credit card inputs
        const cardInputs = document.querySelectorAll('input[name*="card"]');
        cardInputs.forEach(input => {
            input.inputMode = 'numeric';
            input.autocomplete = 'cc-number';
        });

        // Name inputs
        const nameInputs = document.querySelectorAll('input[name*="name"]');
        nameInputs.forEach(input => {
            input.autocomplete = input.name.includes('first') ? 'given-name' : 
                               input.name.includes('last') ? 'family-name' : 'name';
        });

        // Address inputs
        const addressInputs = document.querySelectorAll('input[name*="street"], input[name*="address"]');
        addressInputs.forEach(input => {
            input.autocomplete = 'street-address';
        });

        const cityInputs = document.querySelectorAll('input[name*="city"]');
        cityInputs.forEach(input => {
            input.autocomplete = 'address-level2';
        });

        const stateInputs = document.querySelectorAll('input[name*="state"]');
        stateInputs.forEach(input => {
            input.autocomplete = 'address-level1';
        });

        const countryInputs = document.querySelectorAll('select[name*="country"]');
        countryInputs.forEach(input => {
            input.autocomplete = 'country';
        });
    }

    /**
     * Setup enhanced form validation for mobile
     */
    setupFormValidation() {
        const forms = document.querySelectorAll('form');
        
        forms.forEach(form => {
            // Real-time validation
            const inputs = form.querySelectorAll('input, select, textarea');
            
            inputs.forEach(input => {
                // Validate on blur (when user moves to next field)
                input.addEventListener('blur', () => {
                    this.validateField(input);
                });

                // Clear validation on focus
                input.addEventListener('focus', () => {
                    this.clearFieldValidation(input);
                });

                // Real-time validation for specific fields
                if (input.type === 'email' || input.name.includes('email')) {
                    input.addEventListener('input', this.debounce(() => {
                        this.validateEmail(input);
                    }, 500));
                }

                if (input.name.includes('card')) {
                    input.addEventListener('input', () => {
                        this.formatCardNumber(input);
                    });
                }

                if (input.name.includes('expiry')) {
                    input.addEventListener('input', () => {
                        this.formatExpiryDate(input);
                    });
                }

                if (input.name.includes('phone')) {
                    input.addEventListener('input', () => {
                        this.formatPhoneNumber(input);
                    });
                }
            });

            // Form submission validation
            form.addEventListener('submit', (e) => {
                if (!this.validateForm(form)) {
                    e.preventDefault();
                    this.focusFirstInvalidField(form);
                }
            });
        });
    }

    /**
     * Validate individual field
     */
    validateField(input) {
        const value = input.value.trim();
        let isValid = true;
        let message = '';

        // Required field validation
        if (input.required && !value) {
            isValid = false;
            message = 'This field is required';
        }
        // Email validation
        else if (input.type === 'email' && value) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                isValid = false;
                message = 'Please enter a valid email address';
            }
        }
        // Phone validation
        else if (input.type === 'tel' && value) {
            const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
            if (!phoneRegex.test(value.replace(/\D/g, ''))) {
                isValid = false;
                message = 'Please enter a valid phone number';
            }
        }
        // Credit card validation
        else if (input.name.includes('card') && value) {
            const cardNumber = value.replace(/\s/g, '');
            if (cardNumber.length < 13 || cardNumber.length > 19) {
                isValid = false;
                message = 'Please enter a valid card number';
            }
        }
        // CVV validation
        else if (input.name.includes('cvv') && value) {
            if (value.length < 3 || value.length > 4) {
                isValid = false;
                message = 'Please enter a valid CVV';
            }
        }
        // ZIP code validation
        else if (input.name.includes('zip') && value) {
            const zipRegex = /^\d{5}(-\d{4})?$/;
            if (!zipRegex.test(value)) {
                isValid = false;
                message = 'Please enter a valid ZIP code';
            }
        }

        this.showFieldValidation(input, isValid, message);
        return isValid;
    }

    /**
     * Show field validation result
     */
    showFieldValidation(input, isValid, message) {
        // Remove existing validation
        this.clearFieldValidation(input);

        if (!isValid) {
            input.classList.add('invalid');
            input.setAttribute('aria-invalid', 'true');

            // Create error message
            const errorElement = document.createElement('div');
            errorElement.className = 'field-error';
            errorElement.textContent = message;
            errorElement.id = `${input.name || input.id}-error`;
            
            input.setAttribute('aria-describedby', errorElement.id);
            input.parentNode.appendChild(errorElement);

            // Add haptic feedback on mobile
            if ('vibrate' in navigator) {
                navigator.vibrate(100);
            }
        } else {
            input.classList.add('valid');
            input.setAttribute('aria-invalid', 'false');
        }
    }

    /**
     * Clear field validation
     */
    clearFieldValidation(input) {
        input.classList.remove('invalid', 'valid');
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');

        const existingError = input.parentNode.querySelector('.field-error');
        if (existingError) {
            existingError.remove();
        }
    }

    /**
     * Validate entire form
     */
    validateForm(form) {
        const inputs = form.querySelectorAll('input[required], select[required], textarea[required]');
        let isValid = true;

        inputs.forEach(input => {
            if (!this.validateField(input)) {
                isValid = false;
            }
        });

        return isValid;
    }

    /**
     * Focus first invalid field
     */
    focusFirstInvalidField(form) {
        const firstInvalid = form.querySelector('.invalid');
        if (firstInvalid) {
            firstInvalid.focus();
            firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    /**
     * Format card number input
     */
    formatCardNumber(input) {
        let value = input.value.replace(/\s/g, '').replace(/[^0-9]/gi, '');
        let formattedValue = value.match(/.{1,4}/g)?.join(' ') || value;
        
        // Limit to 19 characters (16 digits + 3 spaces)
        if (formattedValue.length > 19) {
            formattedValue = formattedValue.substring(0, 19);
        }
        
        input.value = formattedValue;
    }

    /**
     * Format expiry date input
     */
    formatExpiryDate(input) {
        let value = input.value.replace(/\D/g, '');
        if (value.length >= 2) {
            value = value.substring(0, 2) + '/' + value.substring(2, 4);
        }
        input.value = value;
    }

    /**
     * Format phone number input
     */
    formatPhoneNumber(input) {
        let value = input.value.replace(/\D/g, '');
        
        if (value.length >= 6) {
            value = `(${value.substring(0, 3)}) ${value.substring(3, 6)}-${value.substring(6, 10)}`;
        } else if (value.length >= 3) {
            value = `(${value.substring(0, 3)}) ${value.substring(3)}`;
        }
        
        input.value = value;
    }

    /**
     * Validate email format
     */
    validateEmail(input) {
        const email = input.value.trim();
        if (email) {
            const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
            this.showFieldValidation(input, isValid, isValid ? '' : 'Please enter a valid email address');
        }
    }

    /**
     * Setup keyboard optimizations
     */
    setupKeyboardOptimizations() {
        // Prevent zoom on input focus for iOS
        const inputs = document.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            if (input.style.fontSize === '' || parseFloat(input.style.fontSize) < 16) {
                input.style.fontSize = '16px';
            }
        });

        // Handle virtual keyboard
        if ('visualViewport' in window) {
            window.visualViewport.addEventListener('resize', () => {
                this.handleVirtualKeyboard();
            });
        }
    }

    /**
     * Handle virtual keyboard appearance
     */
    handleVirtualKeyboard() {
        const viewport = window.visualViewport;
        const activeElement = document.activeElement;
        
        if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
            // Adjust layout when keyboard appears
            if (viewport.height < window.innerHeight * 0.75) {
                document.body.classList.add('keyboard-open');
                
                // Scroll active element into view
                setTimeout(() => {
                    activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 100);
            } else {
                document.body.classList.remove('keyboard-open');
            }
        }
    }

    /**
     * Setup touch optimizations
     */
    setupTouchOptimizations() {
        // Add touch feedback to form elements
        const formElements = document.querySelectorAll('input, select, textarea, button');
        
        formElements.forEach(element => {
            element.addEventListener('touchstart', () => {
                element.classList.add('touch-active');
            }, { passive: true });

            element.addEventListener('touchend', () => {
                setTimeout(() => {
                    element.classList.remove('touch-active');
                }, 150);
            }, { passive: true });

            element.addEventListener('touchcancel', () => {
                element.classList.remove('touch-active');
            }, { passive: true });
        });
    }

    /**
     * Setup accessibility enhancements
     */
    setupAccessibility() {
        // Add proper labels and ARIA attributes
        const inputs = document.querySelectorAll('input, select, textarea');
        
        inputs.forEach(input => {
            // Ensure proper labeling
            if (!input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby')) {
                const label = input.parentNode.querySelector('label');
                if (label && !label.getAttribute('for')) {
                    const id = input.id || `input-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                    input.id = id;
                    label.setAttribute('for', id);
                }
            }

            // Add role for better screen reader support
            if (input.type === 'search') {
                input.setAttribute('role', 'searchbox');
            }
        });

        // Enhance form submission feedback
        const forms = document.querySelectorAll('form');
        forms.forEach(form => {
            form.addEventListener('submit', () => {
                const submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
                if (submitButton) {
                    submitButton.setAttribute('aria-busy', 'true');
                    submitButton.disabled = true;
                }
            });
        });
    }

    /**
     * Add mobile form styles
     */
    addMobileFormStyles() {
        if (document.querySelector('#mobile-form-styles')) return;

        const styles = document.createElement('style');
        styles.id = 'mobile-form-styles';
        styles.textContent = `
            /* Mobile form optimizations */
            @media (max-width: 768px) {
                input, select, textarea {
                    font-size: 16px !important;
                    padding: 16px 20px;
                    border-radius: 8px;
                    transition: all 0.3s ease;
                }

                input:focus, select:focus, textarea:focus {
                    transform: scale(1.02);
                    box-shadow: 0 0 20px rgba(0, 229, 255, 0.3);
                }

                .touch-active {
                    transform: scale(0.98);
                    opacity: 0.8;
                }

                .field-error {
                    color: var(--neon-red);
                    font-size: 0.9rem;
                    margin-top: 0.5rem;
                    padding: 0.5rem;
                    background: rgba(255, 61, 0, 0.1);
                    border: 1px solid rgba(255, 61, 0, 0.3);
                    border-radius: 4px;
                    animation: shake 0.5s ease-in-out;
                }

                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    25% { transform: translateX(-5px); }
                    75% { transform: translateX(5px); }
                }

                input.invalid {
                    border-color: var(--neon-red);
                    box-shadow: 0 0 15px rgba(255, 61, 0, 0.3);
                }

                input.valid {
                    border-color: #4CAF50;
                    box-shadow: 0 0 15px rgba(76, 175, 80, 0.3);
                }

                .keyboard-open {
                    padding-bottom: 0;
                }

                .keyboard-open .modal-content {
                    max-height: 75vh;
                }

                /* Touch-friendly buttons */
                button, .btn {
                    min-height: 48px;
                    min-width: 48px;
                    padding: 12px 24px;
                    font-size: 16px;
                    border-radius: 8px;
                    touch-action: manipulation;
                }

                /* Form groups spacing */
                .form-group {
                    margin-bottom: 1.5rem;
                }

                .form-row {
                    gap: 1rem;
                }

                /* Select dropdowns */
                select {
                    appearance: none;
                    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2300E5FF' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6,9 12,15 18,9'%3e%3c/polyline%3e%3c/svg%3e");
                    background-repeat: no-repeat;
                    background-position: right 1rem center;
                    background-size: 1rem;
                    padding-right: 3rem;
                }
            }

            /* Extra small screens */
            @media (max-width: 480px) {
                input, select, textarea {
                    padding: 18px 16px;
                }

                .form-row {
                    grid-template-columns: 1fr;
                }

                button, .btn {
                    width: 100%;
                    padding: 16px 20px;
                    font-size: 18px;
                }
            }
        `;

        document.head.appendChild(styles);
    }

    /**
     * Debounce function for performance
     */
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    /**
     * Initialize all mobile form optimizations
     */
    initialize() {
        this.addMobileFormStyles();
        
        // Re-run optimizations when new forms are added
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList') {
                    mutation.addedNodes.forEach((node) => {
                        if (node.nodeType === 1) { // Element node
                            const forms = node.querySelectorAll ? node.querySelectorAll('form') : [];
                            const inputs = node.querySelectorAll ? node.querySelectorAll('input, select, textarea') : [];
                            
                            if (forms.length > 0 || inputs.length > 0) {
                                setTimeout(() => {
                                    this.optimizeInputTypes();
                                    this.setupFormValidation();
                                    this.setupTouchOptimizations();
                                }, 100);
                            }
                        }
                    });
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MobileFormOptimizer;
}