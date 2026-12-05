// Row visibility is a per-user browser preference, never a change to habit data.
(() => {
  const user = document.currentScript.dataset.userId;
  if (!user) return;
  const key = `planner:hidden-habits:${user}`;
  const decode = (value) => {
    try {
      const ids = JSON.parse(value);
      // Include creation time: SQLite can reuse a deleted habit's numeric ID.
      return new Set(Array.isArray(ids) ? ids.filter((id) =>
        typeof id === 'string' && id.length <= 80 && /^[1-9]\d*:[0-9T:.+Z-]+$/.test(id)
      ) : []);
    } catch { return new Set(); }
  };
  let hidden = new Set();
  try { hidden = decode(localStorage.getItem(key)); } catch {}

  // Installed in <head>: saved rows stay invisible during parsing and HTMX replacement.
  const style = document.createElement('style');
  document.head.append(style);
  function syncStyle() {
    style.textContent = [...hidden].map((id) =>
      `[data-habit-visibility] [data-reorder] > [data-visibility-key="${id}"] { display: none !important; }`
    ).join('\n');
  }
  syncStyle();

  function refresh() {
    document.querySelectorAll('[data-habit-visibility]').forEach((category) => {
      const rows = [...category.querySelectorAll('[data-reorder] > [data-visibility-key]')];
      for (const row of rows) {
        row.hidden = hidden.has(row.dataset.visibilityKey);
        row.querySelectorAll('[data-hide-habit]').forEach((button) => { button.hidden = false; });
      }
      const count = rows.filter((row) => row.hidden).length;
      const restore = category.querySelector('[data-show-habits]');
      restore.hidden = count === 0;
      restore.parentElement.hidden = count === 0;
      restore.querySelector('[data-hidden-count]').textContent = t('Show hidden ({n})', { n: count });
    });
  }
  function save() {
    syncStyle();
    try { localStorage.setItem(key, JSON.stringify([...hidden])); } catch {}
    refresh();
  }
  document.addEventListener('DOMContentLoaded', refresh);
  document.addEventListener('htmx:afterSwap', refresh);
  document.addEventListener('click', (event) => {
    const hide = event.target.closest('[data-hide-habit]');
    const restore = event.target.closest('[data-show-habits]');
    const category = (hide || restore)?.closest('[data-habit-visibility]');
    if (!category) return;
    if (hide) {
      hidden.add(hide.closest('[data-visibility-key]').dataset.visibilityKey);
      save();
      category.querySelector('[data-show-habits]').focus({ preventScroll: event.detail !== 0 });
    } else {
      const rows = [...category.querySelectorAll('[data-reorder] > [data-visibility-key]')];
      const first = rows.find((row) => hidden.has(row.dataset.visibilityKey));
      rows.forEach((row) => hidden.delete(row.dataset.visibilityKey));
      save();
      [...(first?.querySelectorAll('[data-hide-habit]') || [])]
        .find((button) => button.getClientRects().length)?.focus({ preventScroll: event.detail !== 0 });
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return;
    hidden = decode(event.newValue);
    syncStyle();
    refresh();
  });
})();
