(() => {
  'use strict';

  const dialog = document.getElementById('offer-terms');
  const title = document.getElementById('terms-title');
  const offers = {
    meter: { element: document.getElementById('terms-meter'), title: 'Условия акции «Новогодние скидки»' },
    list: { element: document.getElementById('terms-list'), title: 'Условия акции «Новогодние квартиры»' }
  };
  let trigger = null;
  const events = new Set(['quiz_start', 'results_view', 'lot_view', 'contact_open', 'demo_complete', 'offer_open', 'phone_click']);
  const eventFields = ['route', 'kind', 'lot_id', 'from', 'offer', 'matched_count', 'unknown_price_count'];
  window.dataLayer = window.dataLayer || [];
  window.addEventListener('sk62:quiz', ({ detail }) => {
    if (!detail || !events.has(detail.event)) return;
    const data = { event: 'sk62_' + detail.event, page_mode: 'approval' };
    for (const field of eventFields) {
      if (typeof detail[field] === 'string' || typeof detail[field] === 'number') data[field] = detail[field];
    }
    window.dataLayer.push(data);
  });

  document.addEventListener('click', event => {
    const opener = event.target.closest('[data-terms]');
    if (opener && Object.hasOwn(offers, opener.dataset.terms)) {
      trigger = opener;
      const selected = opener.dataset.terms;
      for (const [key, offer] of Object.entries(offers)) offer.element.hidden = key !== selected;
      title.textContent = offers[selected].title;
      dialog.querySelector('.lot-register').open = false;
      dialog.showModal();
      dialog.querySelector('.terms-body').scrollTop = 0;
      window.dispatchEvent(new CustomEvent('sk62:quiz', { detail: { event: 'offer_open', offer: selected } }));
    } else if (event.target.closest('[data-close-terms]')) {
      dialog.close();
    } else if (event.target.closest('[data-consultation]')) {
      window.dispatchEvent(new CustomEvent('sk62:quiz', { detail: { event: 'phone_click' } }));
    }
  });
  dialog.addEventListener('close', () => {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
  });
})();
