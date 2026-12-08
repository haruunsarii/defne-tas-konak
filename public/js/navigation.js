/**
 * navigation.js
 * Mobil menü erişilebilirliği, yumuşak kaydırma ve mobil sabit CTA görünürlüğü.
 */

const DESKTOP_BREAKPOINT = 960;

export function initNavigation() {
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const mobileMenu = document.querySelector('#mobile-menu');
  const menuClose = document.querySelector('[data-menu-close]');
  const mobileLinks = document.querySelectorAll('.mobile-menu__link, [data-mobile-menu-cta]');
  const mobileCta = document.querySelector('#mobile-cta');
  const heroCta = document.querySelector('#hero-cta');
  const reservationSection = document.querySelector('#rezervasyon');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // --- Mobil Menü Yönetimi ---
  function openMenu() {
    if (!mobileMenu || !menuToggle) return;
    mobileMenu.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    if (menuClose) {
      menuClose.focus();
    }
  }

  function closeMenu({ restoreFocus = true } = {}) {
    if (!mobileMenu || !menuToggle || mobileMenu.hidden) return;
    mobileMenu.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    if (restoreFocus) {
      menuToggle.focus();
    }
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
      if (isExpanded) {
        closeMenu();
      } else {
        openMenu();
      }
    });
  }

  if (menuClose) {
    menuClose.addEventListener('click', () => closeMenu());
  }

  mobileLinks.forEach((link) => {
    link.addEventListener('click', () => closeMenu({ restoreFocus: false }));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileMenu && !mobileMenu.hidden) {
      closeMenu();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= DESKTOP_BREAKPOINT && mobileMenu && !mobileMenu.hidden) {
      closeMenu({ restoreFocus: false });
    }
  });

  // --- Yumuşak Kaydırma (Anchor Bağlantıları) ---
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      event.preventDefault();
      targetEl.scrollIntoView({
        behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  });

  // --- Mobil Sabit Rezervasyon Çubuğu Görünürlüğü ---
  if (mobileCta && 'IntersectionObserver' in window) {
    let heroCtaVisible = true;
    let reservationVisible = false;

    const syncMobileCta = () => {
      const shouldHide = heroCtaVisible || reservationVisible;
      mobileCta.classList.toggle('is-hidden', shouldHide);
      if (shouldHide) {
        mobileCta.setAttribute('inert', '');
      } else {
        mobileCta.removeAttribute('inert');
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.target === heroCta) {
            heroCtaVisible = entry.isIntersecting;
          } else if (entry.target === reservationSection) {
            reservationVisible = entry.isIntersecting;
          }
        });
        syncMobileCta();
      },
      { threshold: 0.08 }
    );

    if (heroCta) observer.observe(heroCta);
    if (reservationSection) observer.observe(reservationSection);
    syncMobileCta();
  }
}
