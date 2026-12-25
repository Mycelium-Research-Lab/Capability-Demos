/**
 * GovCon operator helpers for the hub and Demos 01-04.
 * Reference IDs, UTC stamps, empty/error states, and destructive confirms.
 */
(function () {
  const IDLE_MS = 15 * 60 * 1000;

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function formatUtc(value) {
    if (!value) return '—';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return (
      date.getUTCFullYear() +
      '-' +
      pad(date.getUTCMonth() + 1) +
      '-' +
      pad(date.getUTCDate()) +
      ' ' +
      pad(date.getUTCHours()) +
      ':' +
      pad(date.getUTCMinutes()) +
      ' UTC'
    );
  }

  function refId(prefix) {
    const rand = Math.floor(Math.random() * 0xffff)
      .toString(16)
      .toUpperCase()
      .padStart(4, '0');
    return 'REF-' + String(prefix || 'DEMO') + '-' + rand;
  }

  function stampSync() {
    const el = document.getElementById('sync-status');
    if (!el) return;
    el.textContent = 'Offline-ready · Last synced ' + formatUtc(new Date());
  }

  function showError(container, message, prefix) {
    const host = typeof container === 'string' ? document.getElementById(container) : container;
    if (!host) return '';
    const id = refId(prefix);
    host.hidden = false;
    host.classList.add('error-banner');
    host.setAttribute('role', 'alert');
    host.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = 'The sample snapshot did not load.';
    const p = document.createElement('p');
    p.textContent = message;
    const code = document.createElement('p');
    code.className = 'ref-id';
    code.textContent = 'Reference ID ' + id;
    host.append(strong, p, code);
    return id;
  }

  function emptyState(container, options) {
    const host = typeof container === 'string' ? document.getElementById(container) : container;
    if (!host) return;
    const wrap = document.createElement('div');
    wrap.className = 'empty-state';
    wrap.setAttribute('role', 'status');
    const title = document.createElement('h3');
    title.textContent = options.title || 'No rows to show';
    const body = document.createElement('p');
    body.textContent = options.body || 'Nothing matched this view.';
    wrap.append(title, body);
    if (options.actionLabel && typeof options.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = options.actionLabel;
      btn.addEventListener('click', options.onAction);
      wrap.append(btn);
    }
    if (host.tagName === 'TBODY') {
      host.replaceChildren();
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      const table = host.closest('table');
      td.colSpan = (table && table.querySelectorAll('thead th').length) || 4;
      td.append(wrap);
      tr.append(td);
      host.append(tr);
      return;
    }
    host.replaceChildren();
    host.append(wrap);
  }

  function fillSkeleton(tbody, columns, rows) {
    if (!tbody) return;
    tbody.replaceChildren();
    const count = rows || 4;
    const cols = columns || 4;
    for (let i = 0; i < count; i += 1) {
      const tr = document.createElement('tr');
      tr.setAttribute('aria-hidden', 'true');
      for (let c = 0; c < cols; c += 1) {
        const td = document.createElement('td');
        const line = document.createElement('span');
        line.className = 'skeleton-line';
        td.append(line);
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  function ensureDialog() {
    let dialog = document.getElementById('govcon-confirm');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'govcon-confirm';
    dialog.className = 'govcon-dialog';
    dialog.innerHTML =
      '<h2 id="govcon-confirm-title"></h2>' +
      '<p id="govcon-confirm-body"></p>' +
      '<p>In production this action is audit-logged.</p>' +
      '<div class="dialog-actions">' +
      '<button type="button" id="govcon-confirm-cancel">Cancel</button>' +
      '<button type="button" id="govcon-confirm-ok" class="btn-primary">Continue</button>' +
      '</div>';
    document.body.append(dialog);
    return dialog;
  }

  function confirmDestructive(options) {
    const dialog = ensureDialog();
    const title = options && options.title ? options.title : 'Confirm action';
    const body =
      options && options.body
        ? options.body
        : 'This resets the sample snapshot on this page.';
    const confirmLabel = options && options.confirmLabel ? options.confirmLabel : 'Continue';
    document.getElementById('govcon-confirm-title').textContent = title;
    document.getElementById('govcon-confirm-body').textContent = body;
    document.getElementById('govcon-confirm-ok').textContent = confirmLabel;
    return new Promise((resolve) => {
      const ok = document.getElementById('govcon-confirm-ok');
      const cancel = document.getElementById('govcon-confirm-cancel');
      const finish = (value) => {
        ok.removeEventListener('click', onOk);
        cancel.removeEventListener('click', onCancel);
        dialog.removeEventListener('cancel', onCancel);
        dialog.close();
        resolve(value);
      };
      const onOk = () => finish(true);
      const onCancel = (event) => {
        if (event) event.preventDefault();
        finish(false);
      };
      ok.addEventListener('click', onOk);
      cancel.addEventListener('click', onCancel);
      dialog.addEventListener('cancel', onCancel);
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else finish(window.confirm(title + ' ' + body));
    });
  }

  function guardUnsaved() {
    window.addEventListener('beforeunload', (event) => {
      const dirty = Array.from(document.querySelectorAll('[data-govcon-unsaved]')).some(
        (el) => String(el.value || '').trim() !== String(el.defaultValue || '').trim()
      );
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }

  function startIdleWatch() {
    if (!document.querySelector('form textarea, form input:not([type="hidden"])')) return;
    let timer;
    const warn = async () => {
      await confirmDestructive({
        title: 'Simulated session idle',
        body: 'This simulated operator session has been idle for 15 minutes. Continue to stay on the page. In production a timeout is audit-logged.',
        confirmLabel: 'Continue working'
      });
      arm();
    };
    const arm = () => {
      clearTimeout(timer);
      timer = window.setTimeout(warn, IDLE_MS);
    };
    ['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, arm, { passive: true }));
    arm();
  }

  function boot() {
    stampSync();
    startIdleWatch();
    guardUnsaved();
  }

  window.MyceliumGovCon = {
    formatUtc,
    refId,
    stampSync,
    showError,
    emptyState,
    fillSkeleton,
    confirmDestructive
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
