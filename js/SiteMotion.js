/**
 * SiteMotion - Scroll-driven presentation behaviour shared across pages.
 *
 * Handles the sticky header state, reveal-on-scroll transitions, animated
 * counters and scroll-spy nav highlighting. Everything degrades gracefully:
 * without JS (or with reduced motion enabled) content is fully visible.
 */
class SiteMotion {
  constructor() {
    this.header = document.querySelector('.header');
    this.lastScrollY = window.scrollY;
    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  initialize() {
    this.trackHeaderHeight();
    this.setupScrollHints();
    this.setupHeader();
    this.setupReveals();
    this.setupCounters();
    this.setupScrollSpy();
  }

  /**
   * Publish the header's real height as --header-total. The header wraps onto
   * extra rows on narrow screens (search bar, category strip), so content
   * below it cannot rely on a fixed offset.
   */
  trackHeaderHeight() {
    if (!this.header) return;

    const publish = () => {
      const height = Math.round(this.header.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--header-total', `${height}px`);

      // --header-rest is the at-rest height. The header collapses its category
      // strip once scrolling starts, so content offsets below the header must
      // reserve the taller measurement or they would jump as it shrinks.
      if (!this.header.classList.contains('is-scrolled')) {
        document.documentElement.style.setProperty('--header-rest', `${height}px`);
      }
    };

    publish();
    window.addEventListener('resize', publish);

    if ('ResizeObserver' in window) {
      new ResizeObserver(publish).observe(this.header);
    }
  }

  /**
   * Fade the edges of horizontal scrollers that have more content off-screen,
   * so a row of categories does not look like it simply ends.
   */
  setupScrollHints() {
    this.scrollHintUpdaters = this.scrollHintUpdaters || [];

    document.querySelectorAll('[data-scroll-hint]').forEach(el => {
      // Scrollers can be injected later; only bind each element once
      if (el.dataset.scrollHintBound) return;
      el.dataset.scrollHintBound = 'true';

      const update = () => {
        const max = el.scrollWidth - el.clientWidth;
        el.classList.toggle('can-scroll-left', el.scrollLeft > 4);
        el.classList.toggle('can-scroll-right', el.scrollLeft < max - 4);
      };

      update();
      this.scrollHintUpdaters.push(update);

      el.addEventListener('scroll', () => window.requestAnimationFrame(update), { passive: true });
      window.addEventListener('resize', update);

      if ('ResizeObserver' in window) {
        new ResizeObserver(update).observe(el);
      }
    });
  }

  /**
   * Re-evaluate the hints. Call after injecting content into a scroller —
   * adding children changes scrollWidth without resizing the element, so
   * ResizeObserver alone does not catch it.
   */
  refreshScrollHints() {
    // Pick up any scrollers added since the last pass, then re-evaluate all
    this.setupScrollHints();
    (this.scrollHintUpdaters || []).forEach(update => update());
  }

  // Solid header once the page leaves the hero; hide it when scrolling down.
  setupHeader() {
    if (!this.header) return;

    const update = () => {
      const y = window.scrollY;
      this.header.classList.toggle('is-scrolled', y > 24);

      const menuOpen = document.querySelector('.nav-menu.mobile-open');
      const scrollingDown = y > this.lastScrollY && y > 320;
      this.header.classList.toggle('is-hidden', scrollingDown && !menuOpen);

      this.lastScrollY = y;
    };

    update();
    window.addEventListener('scroll', () => {
      window.requestAnimationFrame(update);
    }, { passive: true });
  }

  // Fade and lift elements into place the first time they enter the viewport.
  setupReveals() {
    const targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length) return;

    if (this.prefersReducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

    targets.forEach(el => observer.observe(el));

    // Safety net: content is hidden until revealed, so if the observer never
    // reports anything in view, show everything rather than leave a blank page.
    window.setTimeout(() => {
      const inView = Array.from(targets).filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.top < window.innerHeight && rect.bottom > 0;
      });

      if (inView.length > 0 && document.querySelectorAll('[data-reveal].is-visible').length === 0) {
        targets.forEach(el => el.classList.add('is-visible'));
        observer.disconnect();
      }
    }, 2500);
  }

  // Count numeric stat blocks up from zero when they scroll into view.
  setupCounters() {
    const counters = document.querySelectorAll('[data-count-to]');
    if (!counters.length) return;

    const render = (el, value) => {
      const suffix = el.dataset.countSuffix || '';
      el.textContent = `${Math.round(value).toLocaleString()}${suffix}`;
    };

    if (this.prefersReducedMotion || !('IntersectionObserver' in window)) {
      counters.forEach(el => render(el, parseFloat(el.dataset.countTo) || 0));
      return;
    }

    const run = (el) => {
      const target = parseFloat(el.dataset.countTo) || 0;
      const duration = 1500;
      const start = performance.now();

      const step = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        // Ease-out cubic keeps the tail of the count from feeling linear
        render(el, target * (1 - Math.pow(1 - progress, 3)));
        if (progress < 1) window.requestAnimationFrame(step);
      };

      window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        run(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.4 });

    counters.forEach(el => observer.observe(el));
  }

  // Mark the nav link matching the section currently in view.
  setupScrollSpy() {
    const links = Array.from(document.querySelectorAll('.nav-menu a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;

    const sections = links
      .map(link => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    if (!sections.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(link => {
          link.classList.toggle('is-active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      });
    }, { threshold: 0.5, rootMargin: '-20% 0px -40% 0px' });

    sections.forEach(section => observer.observe(section));
  }
}

// Self-initialise so pages only need the script tag
document.addEventListener('DOMContentLoaded', () => {
  window.siteMotion = new SiteMotion();
  window.siteMotion.initialize();
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SiteMotion;
}
