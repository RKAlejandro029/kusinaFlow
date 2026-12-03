(() => {
  const key = 'kusinaflow:theme';
  const page = document.documentElement;
  function apply(dark) {
    page.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.setAttribute('aria-pressed', String(dark));
    });
    document.dispatchEvent(new Event('kusinaflow:theme'));
  }
  try { apply(localStorage.getItem(key) === 'dark'); } catch { apply(false); }
  document.addEventListener('DOMContentLoaded', () => apply(page.dataset.theme === 'dark'), { once: true });
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    const dark = page.dataset.theme !== 'dark';
    try { localStorage.setItem(key, dark ? 'dark' : 'light'); } catch { /* Retain the choice on this page. */ }
    apply(dark);
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue === 'dark');
  });
})();
