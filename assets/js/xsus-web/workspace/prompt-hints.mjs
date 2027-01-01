// Display-only onboarding examples. Never write into the textarea or draft store.
const examples = {
  en: [
    'e.g. Create an elegant restaurant website with a menu and reservations…',
    'e.g. Build a photography portfolio with a responsive gallery…',
    'e.g. Create an online shop with a product catalogue…',
    'e.g. Build a service website with an appointment request form…'
  ],
  sq: [
    'P.sh. Krijo një website elegant për restorant me menu dhe rezervime…',
    'P.sh. Krijo një portofol fotografie me galeri që përshtatet me ekranin…',
    'P.sh. Krijo një dyqan online me katalog produktesh…',
    'P.sh. Krijo një website shërbimesh me kërkesa për takime…'
  ],
  fr: [
    'Ex. Créez un site de restaurant élégant avec menu et réservations…',
    'Ex. Créez un portfolio photo avec une galerie responsive…',
    'Ex. Créez une boutique en ligne avec un catalogue de produits…',
    'Ex. Créez un site de services avec des demandes de rendez-vous…'
  ]
};

export function mountPromptHints({document, prompt}) {
  const view = document.defaultView;
  const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
  let locale = 'en', base = '', landing = false, disposed = false;
  let index = -1, timer = null, wasEligible = false;
  const delay = 6000;
  function cancel() {
    if (timer !== null) view.clearTimeout(timer);
    timer = null;
  }
  function eligible() {
    return !disposed && landing && prompt.isConnected && !prompt.disabled &&
      prompt.value === '' && document.activeElement !== prompt && !document.hidden &&
      motion?.matches === false;
  }
  function sync() {
    const active = eligible();
    if (!active) {
      cancel();
      index = -1;
      wasEligible = false;
      prompt.placeholder = base;
      return;
    }
    if (!wasEligible) index = -1;
    wasEligible = true;
    const items = examples[locale];
    prompt.placeholder = index < 0 || index >= items.length ? base : items[index];
    // One finite tour: return to the ordinary instruction, then stay still.
    if (timer === null && index < items.length) {
      timer = view.setTimeout(() => {
        timer = null;
        if (eligible()) index += 1;
        sync();
      }, delay);
    }
  }
  const events = ['focus', 'blur', 'input'];
  for (const event of events) prompt.addEventListener(event, sync);
  document.addEventListener('visibilitychange', sync);
  motion?.addEventListener?.('change', sync);
  return Object.freeze({
    update(next) {
      if (disposed) return;
      const nextLocale = Object.hasOwn(examples, next.locale) ? next.locale : 'en';
      if (nextLocale !== locale || next.base !== base || next.landing !== landing) {
        cancel();
        index = -1;
        wasEligible = false;
      }
      locale = nextLocale;
      base = next.base;
      landing = next.landing;
      sync();
    },
    dispose() {
      disposed = true;
      cancel();
      for (const event of events) prompt.removeEventListener(event, sync);
      document.removeEventListener('visibilitychange', sync);
      motion?.removeEventListener?.('change', sync);
      prompt.placeholder = base;
    }
  });
}
