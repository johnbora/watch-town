// The "Cloud memory" part of the Ledger tab (sync.js does the work). It has its
// own container so that the ledger above can redraw without touching a
// passphrase someone is typing.

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const timeAgo = (ms) => {
  if (!ms) return '';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

export function mountMemoryPanel(container, memory, { announce = () => {}, getDate = () => null } = {}) {
  let shown = '';

  const field = (name, label, auto) => `
    <div class="field-group">
      <label class="field-label" for="mem-${name}">${label}</label>
      <input id="mem-${name}" class="text-input" type="password" name="${name}" autocomplete="${auto}" minlength="8" required />
    </div>`;

  function render(st) {
    let html;
    switch (st.state) {
      case 'checking':
        html = '<p class="memory-note">Checking your cloud memory…</p>';
        break;
      case 'unavailable':
        html = '<p class="memory-note">Cloud memory can’t be reached from this address right now. Your ledger is still saved in this browser.</p>';
        break;
      case 'needs-setup':
        html = `<p class="memory-note">Keep every date safe and the same on all your devices. Choose a passphrase (at least 8 characters); you’ll enter it once on each device.</p>
          <form class="memory-form inline-form-card" data-memory-form="create" novalidate>
            ${field('pass', 'Passphrase', 'new-password')}
            ${field('pass2', 'Passphrase again', 'new-password')}
            <div class="form-actions"><button class="primary-btn" type="submit">Create memory</button></div>
            <p class="memory-error" role="alert"></p>
          </form>`;
        break;
      case 'needs-pass':
        html = `<p class="memory-note">${esc(st.message || 'Your memory is set up. Enter its passphrase to connect this device; dates already here are merged in, not replaced.')}</p>
          <form class="memory-form inline-form-card" data-memory-form="connect" novalidate>
            ${field('pass', 'Passphrase', 'current-password')}
            <div class="form-actions"><button class="primary-btn" type="submit">Connect</button></div>
            <p class="memory-error" role="alert"></p>
          </form>`;
        break;
      default: {
        const line =
          st.state === 'offline'
            ? 'Offline · changes are kept here and saved when you’re back online'
            : st.state === 'error'
              ? `Couldn’t save just now${st.message ? ` (${esc(st.message)})` : ''} · it will try again`
              : st.state === 'syncing'
                ? 'Saving…'
                : `Saved · ${st.count} ${st.count === 1 ? 'date' : 'dates'} in memory${st.lastSync ? ` · ${timeAgo(st.lastSync)}` : ''}`;
        html = `<p class="memory-status" data-state="${st.state}"><span class="memory-dot" aria-hidden="true"></span>${line}</p>
          <div class="memory-links">
            <button class="link-btn" type="button" data-memory-action="sync">Sync now</button>
            <button class="link-btn" type="button" data-memory-action="forget">Forget on this device</button>
          </div>`;
      }
    }
    // A status tick that changes nothing must not wipe a half-typed passphrase.
    if (html === shown) return;
    const typing = container.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
    if (typing && st.state === 'syncing') return;
    shown = html;
    container.innerHTML = `<div class="section-label"><span>Cloud memory</span></div>${html}`;
  }

  /** " · in memory" beside the date, when this date is saved there. */
  function refreshDateNote(date = getDate()) {
    const note = document.getElementById('date-memory-note');
    if (!note) return;
    const s = memory.dateState(date);
    note.textContent = s === 'saved' ? 'In memory' : s === 'saving' ? 'Saving…' : '';
    note.dataset.state = s || '';
  }

  container.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-memory-form]');
    if (!form) return;
    e.preventDefault();
    const err = form.querySelector('.memory-error');
    const pass = form.elements.pass.value;
    const create = form.dataset.memoryForm === 'create';
    if (pass.trim().length < 8) {
      err.textContent = 'Use at least 8 characters.';
      return form.elements.pass.focus();
    }
    if (create && pass !== form.elements.pass2.value) {
      err.textContent = 'The two passphrases don’t match.';
      return form.elements.pass2.focus();
    }
    form.querySelector('button[type="submit"]').disabled = true;
    err.textContent = '';
    form.elements.pass.blur();
    const res = await memory.connect(pass, { create });
    if (res.ok) announce('Cloud memory connected. Every date is saved there now.');
    else {
      // The form may have been redrawn; report on whichever is showing.
      const live = container.querySelector('.memory-error');
      if (live) live.textContent = res.message || 'That didn’t work.';
      container.querySelector('button[type="submit"]')?.removeAttribute('disabled');
      announce(res.message || 'Cloud memory didn’t connect.');
    }
  });

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-memory-action]');
    if (!btn) return;
    if (btn.dataset.memoryAction === 'sync') {
      memory.syncNow();
      announce('Syncing with your cloud memory.');
    } else {
      memory.forget();
      announce('This device no longer saves to the cloud memory. Your ledger stays here.');
    }
  });

  let lastStatus = null;
  memory.onStatus((st) => {
    lastStatus = st;
    render(st);
    refreshDateNote();
  });

  // Keep relative "just now / N min ago" labels fresh between sync polls.
  setInterval(() => {
    if (lastStatus?.state === 'synced' && lastStatus.lastSync && document.visibilityState === 'visible') {
      render(lastStatus);
    }
  }, 30_000);

  return { refreshDateNote };
}
