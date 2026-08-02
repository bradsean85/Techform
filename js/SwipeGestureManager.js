/**
 * SwipeGestureManager - Handles swipe gestures for product image galleries
 */
class SwipeGestureManager {
    constructor() {
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.touchEndX = 0;
        this.touchEndY = 0;
        this.swipeThreshold = 50;
        this.currentImageIndex = 0;
        this.images = [];
        this.activeGallery = null;
        this.init();
    }

    /**
     * Initialize swipe gesture handling
     */
    init() {
        this.setupProductImageGalleries();
        this.setupModalImageGalleries();
    }

    /**
     * Setup swipe gestures for product card images
     */
    setupProductImageGalleries() {
        // This will be called when product cards are rendered
        document.addEventListener('DOMContentLoaded', () => {
            this.enhanceProductImages();
        });
    }

    /**
     * Enhance product images with swipe functionality
     */
    enhanceProductImages() {
        const productCards = document.querySelectorAll('.product-card');
        
        productCards.forEach((card, index) => {
            const productImage = card.querySelector('.product-image');
            if (!productImage) return;

            // Add multiple images for demo (in real app, this would come from product data)
            const productImages = this.generateProductImages(index);
            
            if (productImages.length > 1) {
                this.setupImageGallery(productImage, productImages, `product-${index}`);
            }
        });
    }

    /**
     * Generate multiple images for a product (demo purposes)
     */
    generateProductImages(productIndex) {
        const iconSets = [
            ['fas fa-microchip', 'fas fa-cpu', 'fas fa-memory'],
            ['fas fa-vr-cardboard', 'fas fa-glasses', 'fas fa-eye'],
            ['fas fa-robot', 'fas fa-cog', 'fas fa-bolt'],
            ['fas fa-satellite', 'fas fa-broadcast-tower', 'fas fa-wifi'],
            ['fas fa-brain', 'fas fa-head-side-brain', 'fas fa-mind-share']
        ];
        
        const icons = iconSets[productIndex % iconSets.length] || iconSets[0];
        return icons.map(icon => ({ type: 'icon', value: icon }));
    }

    /**
     * Setup image gallery with swipe support
     */
    setupImageGallery(container, images, galleryId) {
        if (images.length <= 1) return;

        container.classList.add('swipeable-gallery');
        container.dataset.galleryId = galleryId;
        
        // Create gallery structure
        const galleryWrapper = document.createElement('div');
        galleryWrapper.className = 'gallery-wrapper';
        
        const imageContainer = document.createElement('div');
        imageContainer.className = 'gallery-images';
        
        // Add images
        images.forEach((image, index) => {
            const imageElement = document.createElement('div');
            imageElement.className = `gallery-image ${index === 0 ? 'active' : ''}`;
            
            if (image.type === 'icon') {
                imageElement.innerHTML = `<i class="${image.value}"></i>`;
            } else {
                imageElement.innerHTML = `<img src="${image.value}" alt="Product image ${index + 1}">`;
            }
            
            imageContainer.appendChild(imageElement);
        });
        
        // Add navigation dots
        const dotsContainer = document.createElement('div');
        dotsContainer.className = 'gallery-dots';
        
        images.forEach((_, index) => {
            const dot = document.createElement('button');
            dot.className = `gallery-dot ${index === 0 ? 'active' : ''}`;
            dot.setAttribute('aria-label', `View image ${index + 1}`);
            dot.addEventListener('click', () => this.goToImage(galleryId, index));
            dotsContainer.appendChild(dot);
        });
        
        // Add navigation arrows (for larger screens)
        const prevButton = document.createElement('button');
        prevButton.className = 'gallery-nav gallery-prev';
        prevButton.innerHTML = '<i class="fas fa-chevron-left"></i>';
        prevButton.setAttribute('aria-label', 'Previous image');
        prevButton.addEventListener('click', () => this.previousImage(galleryId));
        
        const nextButton = document.createElement('button');
        nextButton.className = 'gallery-nav gallery-next';
        nextButton.innerHTML = '<i class="fas fa-chevron-right"></i>';
        nextButton.setAttribute('aria-label', 'Next image');
        nextButton.addEventListener('click', () => this.nextImage(galleryId));
        
        // Clear container and add gallery
        container.innerHTML = '';
        galleryWrapper.appendChild(imageContainer);
        galleryWrapper.appendChild(dotsContainer);
        galleryWrapper.appendChild(prevButton);
        galleryWrapper.appendChild(nextButton);
        container.appendChild(galleryWrapper);
        
        // Setup touch events
        this.setupTouchEvents(container, galleryId, images);
        
        // Store gallery data
        container.galleryData = {
            images,
            currentIndex: 0,
            galleryId
        };
    }

    /**
     * Setup touch events for swipe gestures
     */
    setupTouchEvents(container, galleryId, images) {
        let startX = 0;
        let startY = 0;
        let isDragging = false;
        let startTime = 0;

        container.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            startTime = Date.now();
            isDragging = true;
            
            // Add visual feedback
            container.style.transform = 'scale(0.98)';
        }, { passive: true });

        container.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            
            const currentX = e.touches[0].clientX;
            const deltaX = currentX - startX;
            
            // Provide visual feedback during swipe
            if (Math.abs(deltaX) > 10) {
                const imageContainer = container.querySelector('.gallery-images');
                const currentIndex = container.galleryData.currentIndex;
                const translateX = (currentIndex * -100) + (deltaX / container.offsetWidth * 100);
                imageContainer.style.transform = `translateX(${translateX}%)`;
            }
        }, { passive: true });

        container.addEventListener('touchend', (e) => {
            if (!isDragging) return;
            isDragging = false;
            
            const endX = e.changedTouches[0].clientX;
            const endY = e.changedTouches[0].clientY;
            const deltaX = endX - startX;
            const deltaY = endY - startY;
            const deltaTime = Date.now() - startTime;
            
            // Reset visual feedback
            container.style.transform = '';
            
            // Check if it's a swipe (horizontal movement > vertical movement)
            if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > this.swipeThreshold) {
                // Fast swipe or significant distance
                if (deltaTime < 300 || Math.abs(deltaX) > 100) {
                    if (deltaX > 0) {
                        this.previousImage(galleryId);
                    } else {
                        this.nextImage(galleryId);
                    }
                } else {
                    // Reset position if swipe wasn't strong enough
                    this.resetImagePosition(container);
                }
            } else {
                // Reset position for non-swipe gestures
                this.resetImagePosition(container);
            }
        }, { passive: true });

        // Handle touch cancel
        container.addEventListener('touchcancel', () => {
            isDragging = false;
            container.style.transform = '';
            this.resetImagePosition(container);
        }, { passive: true });
    }

    /**
     * Reset image position
     */
    resetImagePosition(container) {
        const imageContainer = container.querySelector('.gallery-images');
        const currentIndex = container.galleryData.currentIndex;
        imageContainer.style.transform = `translateX(${currentIndex * -100}%)`;
    }

    /**
     * Go to specific image
     */
    goToImage(galleryId, index) {
        const container = document.querySelector(`[data-gallery-id="${galleryId}"]`);
        if (!container || !container.galleryData) return;

        const { images } = container.galleryData;
        if (index < 0 || index >= images.length) return;

        container.galleryData.currentIndex = index;
        this.updateGalleryDisplay(container);
    }

    /**
     * Go to next image
     */
    nextImage(galleryId) {
        const container = document.querySelector(`[data-gallery-id="${galleryId}"]`);
        if (!container || !container.galleryData) return;

        const { images, currentIndex } = container.galleryData;
        const nextIndex = (currentIndex + 1) % images.length;
        this.goToImage(galleryId, nextIndex);
    }

    /**
     * Go to previous image
     */
    previousImage(galleryId) {
        const container = document.querySelector(`[data-gallery-id="${galleryId}"]`);
        if (!container || !container.galleryData) return;

        const { images, currentIndex } = container.galleryData;
        const prevIndex = currentIndex === 0 ? images.length - 1 : currentIndex - 1;
        this.goToImage(galleryId, prevIndex);
    }

    /**
     * Update gallery display
     */
    updateGalleryDisplay(container) {
        const { currentIndex } = container.galleryData;
        const imageContainer = container.querySelector('.gallery-images');
        const dots = container.querySelectorAll('.gallery-dot');
        const images = container.querySelectorAll('.gallery-image');

        // Update image position
        imageContainer.style.transform = `translateX(${currentIndex * -100}%)`;

        // Update active states
        images.forEach((img, index) => {
            img.classList.toggle('active', index === currentIndex);
        });

        dots.forEach((dot, index) => {
            dot.classList.toggle('active', index === currentIndex);
        });
    }

    /**
     * Setup modal image galleries (for product detail modals)
     */
    setupModalImageGalleries() {
        // This will be called when product detail modals are opened
        document.addEventListener('productModalOpened', (e) => {
            const modal = e.detail.modal;
            const productImages = e.detail.images;
            
            if (productImages && productImages.length > 1) {
                const imageContainer = modal.querySelector('.modal-product-image');
                if (imageContainer) {
                    this.setupImageGallery(imageContainer, productImages, `modal-${Date.now()}`);
                }
            }
        });
    }

    /**
     * Add swipe gesture styles
     */
    addSwipeStyles() {
        if (document.querySelector('#swipe-gesture-styles')) return;

        const styles = document.createElement('style');
        styles.id = 'swipe-gesture-styles';
        styles.textContent = `
            .swipeable-gallery {
                position: relative;
                overflow: hidden;
                touch-action: pan-y;
                user-select: none;
            }

            .gallery-wrapper {
                position: relative;
                width: 100%;
                height: 100%;
            }

            .gallery-images {
                display: flex;
                width: 100%;
                height: 100%;
                transition: transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
            }

            .gallery-image {
                flex: 0 0 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: inherit;
                color: inherit;
            }

            .gallery-image img {
                max-width: 100%;
                max-height: 100%;
                object-fit: contain;
            }

            .gallery-dots {
                position: absolute;
                bottom: 10px;
                left: 50%;
                transform: translateX(-50%);
                display: flex;
                gap: 8px;
                z-index: 2;
            }

            .gallery-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                border: none;
                background: rgba(255, 255, 255, 0.4);
                cursor: pointer;
                transition: all 0.3s ease;
            }

            .gallery-dot.active {
                background: var(--neon-cyan);
                box-shadow: 0 0 8px var(--neon-cyan);
            }

            .gallery-nav {
                position: absolute;
                top: 50%;
                transform: translateY(-50%);
                background: rgba(0, 0, 0, 0.5);
                border: 1px solid var(--neon-cyan);
                color: var(--neon-cyan);
                width: 40px;
                height: 40px;
                border-radius: 50%;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.3s ease;
                z-index: 2;
                opacity: 0;
            }

            .gallery-nav:hover {
                background: var(--neon-cyan);
                color: var(--dark-bg);
                box-shadow: 0 0 15px var(--neon-cyan);
            }

            .gallery-prev {
                left: 10px;
            }

            .gallery-next {
                right: 10px;
            }

            .swipeable-gallery:hover .gallery-nav {
                opacity: 1;
            }

            /* Mobile-specific styles */
            @media (max-width: 768px) {
                .gallery-nav {
                    display: none;
                }

                .gallery-dots {
                    bottom: 5px;
                }

                .gallery-dot {
                    width: 10px;
                    height: 10px;
                }

                .swipeable-gallery {
                    touch-action: pan-y;
                }
            }

            /* Accessibility */
            @media (prefers-reduced-motion: reduce) {
                .gallery-images {
                    transition: none;
                }
            }
        `;

        document.head.appendChild(styles);
    }

    /**
     * Initialize swipe gestures
     */
    initialize() {
        this.addSwipeStyles();
        this.enhanceProductImages();
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SwipeGestureManager;
}