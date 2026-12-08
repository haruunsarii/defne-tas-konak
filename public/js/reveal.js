/**
 * reveal.js
 * IntersectionObserver ile hafif bölüm girişleri ve picture-develops anı.
 * prefers-reduced-motion etkinse tüm öğeler anında son durumunda gösterilir.
 */

export function initReveal() {
  const revealItems = document.querySelectorAll('.reveal');
  const developItems = document.querySelectorAll('.photo-develop');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const showAll = () => {
    revealItems.forEach((el) => el.classList.add('is-visible'));
    developItems.forEach((el) => el.classList.add('is-developed'));
  };

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    showAll();
    return;
  }

  const revealObserver = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
  );

  revealItems.forEach((el) => revealObserver.observe(el));

  const developObserver = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-developed');
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.2 }
  );

  developItems.forEach((el) => developObserver.observe(el));
}
