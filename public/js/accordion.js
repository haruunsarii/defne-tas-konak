/**
 * accordion.js
 * SSS bölümü için erişilebilir ve klavye destekli accordion kontrolü.
 */

export function initAccordion() {
  const triggers = Array.from(document.querySelectorAll('.accordion__trigger'));
  if (!triggers.length) return;

  function setPanelState(trigger, isOpen) {
    const panelId = trigger.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    trigger.setAttribute('aria-expanded', String(isOpen));
    if (panel) {
      panel.setAttribute('data-open', String(isOpen));
    }
  }

  triggers.forEach((trigger, index) => {
    trigger.addEventListener('click', () => {
      const currentlyOpen = trigger.getAttribute('aria-expanded') === 'true';
      triggers.forEach((other) => {
        if (other !== trigger) setPanelState(other, false);
      });
      setPanelState(trigger, !currentlyOpen);
    });

    trigger.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowDown') {
        nextIndex = (index + 1) % triggers.length;
      } else if (event.key === 'ArrowUp') {
        nextIndex = (index - 1 + triggers.length) % triggers.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = triggers.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        triggers[nextIndex].focus();
      }
    });
  });
}
