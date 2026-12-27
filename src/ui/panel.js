import gsap from 'gsap';
import {
  clock,
  words,
  hmsFromSec,
  secFromHms,
  todayKey,
  parseDateKey,
  shiftDateKey,
  formatLongDate,
  formatShortDate,
} from './format.js';
import { selected, dayTotals, savedDateKeys } from '../state/store.js';
import { getTheme } from '../scene/themes.js';

const REDUCED_MOTION = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTimeOfNightLabel(v) {
  if (v < 0.22) return `Dusk Opal (${Math.round(v * 100)}%)`;
  if (v < 0.4) return `Evening (${Math.round(v * 100)}%)`;
  if (v <= 0.65) return `Midnight Pearl (${Math.round(v * 100)}%)`;
  if (v < 0.85) return `Late Night (${Math.round(v * 100)}%)`;
  return `Dawn Nacre (${Math.round(v * 100)}%)`;
}

export function createPanel({ store, settings, callbacks = {} }) {
  const panelEl = document.getElementById('side-panel');
  const collapseBtn = document.getElementById('panel-collapse-btn');
  const reopenBtn = document.getElementById('panel-reopen-btn');
  const sheetHandle = document.getElementById('sheet-handle');
  const ledgerTab = document.getElementById('tab-panel-ledger');
  const ledgerContainer = document.getElementById('ledger-body');
  const envContainer = document.getElementById('tab-panel-env');
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const themeBtns = Array.from(document.querySelectorAll('[data-theme-pick]'));
  const viewModeBtns = Array.from(document.querySelectorAll('[data-view-mode]'));
  const watermarkTagEl = document.getElementById('stage-watermark-tag');
  const subtitleEl = document.getElementById('panel-subtitle');
  const announcerEl = document.getElementById('sr-announcer');

  function syncThemeUI(themeId, viewMode = settings.get().viewMode) {
    const theme = getTheme(themeId);
    document.documentElement.dataset.theme = theme.id;
    document.documentElement.dataset.viewMode = viewMode;
    document.title = `Watch Town — ${theme.label}`;
    if (watermarkTagEl) {
      watermarkTagEl.textContent =
        viewMode === 'lofi'
          ? `${theme.tag} · LOFI STUDY`
          : theme.id === 'stormwind'
            ? 'STORMWIND CITY · CANAL DISTRICT'
            : theme.tag;
    }
    if (subtitleEl) subtitleEl.textContent = theme.subtitle;
    themeBtns.forEach((btn) => {
      const active = btn.dataset.themePick === theme.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    viewModeBtns.forEach((btn) => {
      const active = btn.dataset.viewMode === viewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  let activeTab = 'ledger';
  let envDirty = false;

  themeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTheme = btn.dataset.themePick;
      if (nextTheme === settings.get().theme) return;
      const theme = getTheme(nextTheme);
      const currentView = settings.get().viewMode || 'lofi';
      const nextCamera =
        theme.defaultCamera && theme.defaultCamera !== 'lofi'
          ? theme.defaultCamera
          : 'street';
      const nextFog = theme.defaultFog ?? 0.36;
      syncThemeUI(theme.id, currentView);
      settings.update({
        theme: theme.id,
        weather: theme.defaultWeather,
        lampWarmth: theme.defaultWarmth,
        cameraPreset: nextCamera,
        fog: nextFog,
      });
      if (activeTab === 'env') {
        requestAnimationFrame(() => renderEnvironment());
      } else {
        envDirty = true;
      }
      announce(`Switched to ${theme.label} theme`);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('theme', theme.id);
        url.searchParams.set('view', currentView);
        window.history.replaceState({}, '', url);
      } catch {
        // Ignore in sandboxed iframes
      }
    });
  });

  viewModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextView = btn.dataset.viewMode;
      const cur = settings.get();
      if (nextView === cur.viewMode) return;
      syncThemeUI(cur.theme, nextView);
      settings.set('viewMode', nextView);
      if (activeTab === 'env') {
        requestAnimationFrame(() => renderEnvironment());
      } else {
        envDirty = true;
      }
      announce(nextView === 'lofi' ? 'Switched to Lofi Study view' : 'Switched to 3D Town view');
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('theme', cur.theme);
        url.searchParams.set('view', nextView);
        window.history.replaceState({}, '', url);
      } catch {
        // Ignore in sandboxed iframes
      }
    });
  });

  syncThemeUI(settings.get().theme, settings.get().viewMode);

  let collapsed = false;
  let formMode = null;
  let confirmRemoveId = null;
  let calendarOpen = false;
  let calendarViewYear = null;
  let calendarViewMonth = null;
  let prevCardProgress = new Map();
  let prevDayAllDone = false;
  let prevDateKey = null;
  let deductDraft = { h: '', m: '', s: '', note: '' };
  const resetDeductDraft = () => {
    deductDraft = { h: '', m: '', s: '', note: '' };
  };

  const CAL_MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  function buildCalendarHtml(state) {
    if (!calendarOpen) return '';
    const selDate = parseDateKey(state.currentDate);
    if (calendarViewYear == null || calendarViewMonth == null) {
      calendarViewYear = selDate.getFullYear();
      calendarViewMonth = selDate.getMonth();
    }
    const year = calendarViewYear;
    const month = calendarViewMonth;
    const firstOfMonth = new Date(year, month, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
    const todayStr = todayKey();
    const daysMap = state.data?.days || {};

    let cellsHtml = '';
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(year, month, 1 - startWeekday + i);
      const key = todayKey(cellDate);
      const isOutside = cellDate.getMonth() !== month;
      const isSelected = key === state.currentDate;
      const isToday = key === todayStr;
      const dayRec = daysMap[key];
      const vids = dayRec?.videos || [];
      const hasVideos = vids.length > 0;
      const allDone =
        hasVideos &&
        vids.every((v) => {
          const w = (v.entries || []).reduce((acc, e) => acc + (e.sec || 0), 0);
          return w >= v.total && v.total > 0;
        });

      const classes = ['cal-day'];
      if (isOutside) classes.push('is-outside');
      if (isSelected) classes.push('is-selected');
      if (isToday) classes.push('is-today');
      if (hasVideos) classes.push(allDone ? 'is-complete' : 'has-videos');

      const statusNote = allDone
        ? ` — All ${vids.length} ${vids.length === 1 ? 'video' : 'videos'} complete`
        : hasVideos
          ? ` — ${vids.length} ${vids.length === 1 ? 'video' : 'videos'}`
          : '';

      cellsHtml += `
        <button
          type="button"
          class="${classes.join(' ')}"
          data-cal-date="${key}"
          aria-label="${escapeHtml(formatLongDate(key))}${statusNote}"
          aria-pressed="${isSelected ? 'true' : 'false'}"
          ${isToday ? 'aria-current="date"' : ''}
          title="${escapeHtml(formatShortDate(key))}${statusNote}"
        >
          <span class="cal-day-num">${cellDate.getDate()}</span>
          ${hasVideos ? '<span class="cal-day-dot" aria-hidden="true"></span>' : ''}
        </button>
      `;
    }

    return `
      <div id="calendar-popover" class="calendar-popover" role="dialog" aria-label="Choose a date">
        <div class="cal-header">
          <button type="button" id="cal-prev-month" class="cal-nav-btn" aria-label="Previous month" title="Previous month">‹</button>
          <span class="cal-month-label">${CAL_MONTHS[month]} ${year}</span>
          <button type="button" id="cal-next-month" class="cal-nav-btn" aria-label="Next month" title="Next month">›</button>
        </div>
        <div class="cal-weekdays" aria-hidden="true">
          <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
        </div>
        <div class="cal-grid">
          ${cellsHtml}
        </div>
        <div class="cal-footer">
          <button type="button" id="cal-today-btn" class="link-btn">Today</button>
          <span class="cal-legend" aria-hidden="true">
            <span class="cal-legend-item"><i class="cal-dot-sample is-active"></i>active</span>
            <span class="cal-legend-item"><i class="cal-dot-sample is-done"></i>done</span>
          </span>
          <button type="button" id="cal-close-btn" class="link-btn">Close</button>
        </div>
      </div>
    `;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && calendarOpen) {
      calendarOpen = false;
      renderLedger(store.getState());
      document.getElementById('btn-date-picker')?.focus();
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (!calendarOpen) return;
    const pop = document.getElementById('calendar-popover');
    const trigger = document.getElementById('btn-date-picker');
    const addBtn = document.getElementById('btn-add-date');
    if (
      pop?.contains(e.target) ||
      trigger?.contains(e.target) ||
      addBtn?.contains(e.target)
    ) {
      return;
    }
    calendarOpen = false;
    renderLedger(store.getState());
  });

  function announce(text) {
    if (!announcerEl) return;
    announcerEl.textContent = '';
    requestAnimationFrame(() => {
      announcerEl.textContent = text;
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      if (target === activeTab) return;
      activeTab = target;
      tabBtns.forEach((b) => {
        const active = b.dataset.tab === activeTab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      ledgerTab.hidden = activeTab !== 'ledger';
      envContainer.hidden = activeTab !== 'env';
      if (activeTab === 'env' && envDirty) {
        envDirty = false;
        renderEnvironment();
      }
    });
  });

  function setCollapsed(next) {
    collapsed = next;
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    reopenBtn.setAttribute('aria-expanded', String(!collapsed));
    callbacks.onPanelToggle?.(collapsed);
    const dur = REDUCED_MOTION() ? 0 : 0.34;
    if (collapsed) {
      gsap.to(panelEl, {
        xPercent: 102,
        duration: dur,
        ease: 'power2.inOut',
        onComplete: () => {
          reopenBtn.hidden = false;
        },
      });
    } else {
      reopenBtn.hidden = true;
      gsap.to(panelEl, {
        xPercent: 0,
        duration: dur,
        ease: 'power2.out',
      });
    }
  }

  collapseBtn.addEventListener('click', () => setCollapsed(true));
  reopenBtn.addEventListener('click', () => setCollapsed(false));

  const SHEET_SNAPS = { full: 0, half: 46, peek: 84 };
  let sheetState = 'half';
  const isMobileLayout = () => window.innerWidth <= 760;

  function snapSheet(nextState, animate = true) {
    sheetState = nextState;
    panelEl.dataset.sheetState = sheetState;
    if (!isMobileLayout()) {
      gsap.set(panelEl, { clearProps: 'yPercent' });
      return;
    }
    const targetY = SHEET_SNAPS[sheetState] ?? SHEET_SNAPS.half;
    const dur = animate && !REDUCED_MOTION() ? 0.3 : 0;
    gsap.to(panelEl, { yPercent: targetY, duration: dur, ease: 'power2.out' });
  }

  let dragActive = false;
  let dragMoved = false;
  let dragStartY = 0;
  let dragStartPercent = SHEET_SNAPS.half;

  sheetHandle.addEventListener('pointerdown', (e) => {
    if (!isMobileLayout()) return;
    dragActive = true;
    dragMoved = false;
    dragStartY = e.clientY;
    dragStartPercent = SHEET_SNAPS[sheetState];
    sheetHandle.setPointerCapture(e.pointerId);
  });

  sheetHandle.addEventListener('pointermove', (e) => {
    if (!dragActive) return;
    const dy = e.clientY - dragStartY;
    if (Math.abs(dy) > 5) dragMoved = true;
    const panelH = panelEl.offsetHeight || window.innerHeight * 0.88;
    const clamped = Math.max(0, Math.min(88, dragStartPercent + (dy / panelH) * 100));
    gsap.set(panelEl, { yPercent: clamped });
  });

  function finishSheetDrag(e) {
    if (!dragActive) return;
    dragActive = false;
    if (!dragMoved) {
      const order = ['peek', 'half', 'full'];
      snapSheet(order[(order.indexOf(sheetState) + 1) % order.length], true);
      return;
    }
    const panelH = panelEl.offsetHeight || window.innerHeight * 0.88;
    const dy = e.clientY - dragStartY;
    const current = Math.max(0, Math.min(88, dragStartPercent + (dy / panelH) * 100));
    let closest = 'half';
    let bestDist = Infinity;
    for (const [name, pct] of Object.entries(SHEET_SNAPS)) {
      const dist = Math.abs(current - pct);
      if (dist < bestDist) {
        bestDist = dist;
        closest = name;
      }
    }
    snapSheet(closest, true);
  }

  sheetHandle.addEventListener('pointerup', finishSheetDrag);
  sheetHandle.addEventListener('pointercancel', finishSheetDrag);

  window.addEventListener('resize', () => {
    if (isMobileLayout()) {
      gsap.set(panelEl, { xPercent: 0 });
      reopenBtn.hidden = true;
      snapSheet(sheetState, false);
    } else {
      gsap.set(panelEl, { clearProps: 'yPercent' });
      if (collapsed) {
        gsap.set(panelEl, { xPercent: 102 });
        reopenBtn.hidden = false;
      }
    }
  });

  if (isMobileLayout()) snapSheet('half', false);

  function attachHmsKeyBehavior(input, maxVal, onUpdate) {
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      const cur = Math.max(0, parseInt(input.value, 10) || 0);
      let next = e.key === 'ArrowUp' ? cur + step : cur - step;
      if (maxVal != null && next > maxVal) next = maxVal;
      if (next < 0) next = 0;
      input.value = String(next);
      onUpdate?.();
    });
  }

  function renderLedger(state) {
    const sel = selected(state);
    const day = dayTotals(state);
    const dateKeys = savedDateKeys(state);

    if (confirmRemoveId && (!sel || sel.id !== confirmRemoveId)) {
      confirmRemoveId = null;
    }

    if (state.lastAction?.type === 'deduct' && sel) {
      announce(sel.done ? `${sel.title} finished. Bravo!` : `${words(sel.left)} left`);
    } else if (state.lastAction?.type === 'undo' && sel) {
      announce(`Undid last section. ${words(sel.left)} left`);
    }

    const chipsHtml = dateKeys
      .map((k) => {
        const count = state.data.days[k]?.videos?.length || 0;
        const active = k === state.currentDate;
        return `
          <button type="button" class="date-chip ${active ? 'is-active' : ''}"
            data-date-chip="${k}" aria-current="${active ? 'date' : 'false'}">
            <span>${escapeHtml(formatShortDate(k))}</span>
            <span class="date-chip-count">${count}</span>
          </button>
        `;
      })
      .join('');

    const cardsHtml = day.videos
      .map((v) => {
        const isSel = sel && sel.id === v.id;
        const pct = Math.round(v.progress * 100);
        const oldPct = prevCardProgress.has(v.id) ? prevCardProgress.get(v.id) : pct;
        const timeLabel = v.done ? 'Bravo' : clock(v.left);
        return `
          <button type="button"
            class="video-card ${isSel ? 'is-selected' : ''} ${v.done ? 'is-done' : ''}"
            data-video-id="${escapeHtml(v.id)}" data-old-pct="${oldPct}" data-new-pct="${pct}"
            aria-pressed="${isSel ? 'true' : 'false'}">
            <svg class="card-border-svg" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
              <rect class="card-border-track" x="1.5" y="1.5" width="197" height="97" rx="6" pathLength="100" />
              <rect class="card-border-progress" x="1.5" y="1.5" width="197" height="97" rx="6" pathLength="100"
                stroke-dasharray="${oldPct} 100" />
              ${isSel ? '<rect class="card-border-runner" x="1.5" y="1.5" width="197" height="97" rx="6" pathLength="100" />' : ''}
            </svg>
            <span class="video-card-title">${escapeHtml(v.title)}</span>
            <span class="video-card-meta">
              <span class="video-card-time">${timeLabel}</span>
              <span class="video-card-pct">${pct}%</span>
            </span>
          </button>
        `;
      })
      .join('');

    let formHtml = '';
    if (formMode) {
      const isEdit = formMode.type === 'edit';
      const editTarget = isEdit ? day.videos.find((v) => v.id === formMode.videoId) : null;
      const initTitle = editTarget ? editTarget.title : '';
      const initHms = editTarget ? hmsFromSec(editTarget.total) : { h: '', m: '', s: '' };
      const initTotal = editTarget ? secFromHms(initHms.h, initHms.m, initHms.s) : 0;
      formHtml = `
        <form id="video-meta-form" class="inline-form-card" autocomplete="off" novalidate>
          <p class="inline-form-title">${isEdit ? 'Edit video' : 'Add a video to the bill'}</p>
          <div class="field-group">
            <label class="field-label" for="vf-title">Title</label>
            <input id="vf-title" class="text-input" type="text" autocomplete="off"
              placeholder="e.g. Lecture 4 — Shaders & Atmosphere"
              value="${escapeHtml(initTitle)}" required />
          </div>
          <div class="hms-row">
            <div class="hms-field">
              <label for="vf-h">Hours</label>
              <input id="vf-h" class="hms-input" type="number" inputmode="numeric" autocomplete="off" min="0" max="99" placeholder="0" value="${initHms.h}" />
            </div>
            <div class="hms-field">
              <label for="vf-m">Minutes</label>
              <input id="vf-m" class="hms-input" type="number" inputmode="numeric" autocomplete="off" min="0" max="59" placeholder="0" value="${initHms.m}" />
            </div>
            <div class="hms-field">
              <label for="vf-s">Seconds</label>
              <input id="vf-s" class="hms-input" type="number" inputmode="numeric" autocomplete="off" min="0" max="59" placeholder="0" value="${initHms.s}" />
            </div>
          </div>
          <p id="vf-runtime-preview" class="runtime-preview">
            Runtime ${clock(initTotal)} · ${words(initTotal)}
          </p>
          <div class="form-actions">
            <button type="submit" class="primary-btn">${isEdit ? 'Save changes' : 'Add video'}</button>
            <button type="button" id="vf-cancel" class="link-btn">Cancel</button>
          </div>
        </form>
      `;
    }

    let selectedHtml = '';
    if (sel) {
      let runningCursor = 0;
      const entriesHtml =
        sel.entries.length > 0
          ? `<ul class="entries-list">
              ${sel.entries
                .map((entry, idx) => {
                  const start = runningCursor;
                  runningCursor += entry.sec;
                  return `
                    <li class="entry-item">
                      <div>
                        <div class="entry-range">${clock(start)} → ${clock(runningCursor)}</div>
                        ${entry.note ? `<div class="entry-note">${escapeHtml(entry.note)}</div>` : ''}
                      </div>
                      <span class="entry-len">${clock(entry.sec)}</span>
                      <button type="button" class="entry-del-btn" data-remove-entry="${idx}"
                        aria-label="Remove section ${idx + 1} (${clock(entry.sec)})" title="Remove section">×</button>
                    </li>
                  `;
                })
                .join('')}
            </ul>`
          : `<p class="entries-empty">No sections watched yet. Deduct your first stretch above.</p>`;

      const confirmHtml =
        confirmRemoveId === sel.id
          ? `
            <div class="inline-confirm" role="alert">
              <p>Remove <em>${escapeHtml(sel.title)}</em> and its watched sections?</p>
              <div class="inline-confirm-actions">
                <button type="button" id="confirm-remove-yes" class="danger-btn">Remove video</button>
                <button type="button" id="confirm-remove-no" class="link-btn">Keep it</button>
              </div>
            </div>
          `
          : '';

      selectedHtml = `
        <div class="selected-header">
          <h2 class="selected-title">${escapeHtml(sel.title)}</h2>
          <span class="selected-remaining ${sel.done ? 'is-done' : ''}">
            ${sel.done ? 'Bravo' : `${clock(sel.left)} left`}
          </span>
        </div>
        <p class="selected-sub">
          ${clock(sel.watched)} watched of ${clock(sel.total)} (${Math.round(sel.progress * 100)}%)
        </p>

        <div class="section-label"><span>Deduct a watched section</span></div>

        <form id="deduct-form" class="deduct-form" autocomplete="off" novalidate>
          <div class="hms-row">
            <div class="hms-field">
              <label for="df-h">Hours</label>
              <input id="df-h" class="hms-input" type="number" inputmode="numeric" autocomplete="off" min="0" max="99" placeholder="0" value="${deductDraft.h}" ${sel.done ? 'disabled' : ''} />
            </div>
            <div class="hms-field">
              <label for="df-m">Minutes</label>
              <input id="df-m" class="hms-input" type="number" inputmode="numeric" autocomplete="off" min="0" max="59" placeholder="0" value="${deductDraft.m}" ${sel.done ? 'disabled' : ''} />
            </div>
            <div class="hms-field">
              <label for="df-s">Seconds</label>
              <input id="df-s" class="hms-input" type="number" inputmode="numeric" autocomplete="off" min="0" max="59" placeholder="0" value="${deductDraft.s}" ${sel.done ? 'disabled' : ''} />
            </div>
          </div>

          <div class="deduct-submit-row">
            <label class="sr-only" for="df-note">Section note</label>
            <input id="df-note" class="text-input" type="text" autocomplete="off" placeholder="Section note (optional)"
              value="${escapeHtml(deductDraft.note)}" ${sel.done ? 'disabled' : ''} />
            <button type="submit" class="primary-btn" ${sel.done ? 'disabled' : ''}>Deduct</button>
          </div>

          <div class="quick-deduct-row" role="group" aria-label="Quick deduct presets">
            <button type="button" class="quick-btn" data-quick-min="5" aria-label="Deduct 5 minutes" ${sel.done ? 'disabled' : ''}>−5 min</button>
            <button type="button" class="quick-btn" data-quick-min="10" aria-label="Deduct 10 minutes" ${sel.done ? 'disabled' : ''}>−10 min</button>
            <button type="button" class="quick-btn" data-quick-min="15" aria-label="Deduct 15 minutes" ${sel.done ? 'disabled' : ''}>−15 min</button>
            <button type="button" class="quick-btn" data-quick-min="30" aria-label="Deduct 30 minutes" ${sel.done ? 'disabled' : ''}>−30 min</button>
          </div>
        </form>

        <div class="section-label">
          <span>Sections watched</span>
          <span>${sel.entries.length}</span>
        </div>

        ${entriesHtml}

        <div class="video-actions-bar">
          <button type="button" id="btn-undo-last" class="link-btn" ${sel.entries.length === 0 ? 'disabled' : ''}>Undo last</button>
          <button type="button" id="btn-edit-video" class="link-btn">Edit video</button>
          <button type="button" id="btn-remove-video" class="link-btn is-danger">Remove video</button>
        </div>

        ${confirmHtml}
      `;
    } else if (!formMode) {
      selectedHtml = `
        <div class="empty-day-box">
          No videos scheduled for ${escapeHtml(formatLongDate(state.currentDate))}.
          Bartholomew is dozing on the pearl bench until the evening bill begins.
        </div>
      `;
    }

    const encoreHtml = day.allDone
      ? `
        <div id="encore-card" class="encore-card" role="status">
          <h3 class="encore-heading">Encore</h3>
          <p class="encore-text">
            Every video on ${escapeHtml(formatLongDate(state.currentDate))} is watched —
            ${day.totalCount} ${day.totalCount === 1 ? 'video' : 'videos'}, ${clock(day.total)} in all.
          </p>
        </div>
      `
      : '';

    const exampleBannerHtml = day.example
      ? `
        <div class="example-banner" role="note">
          <span>These are example videos.</span>
          <button type="button" id="btn-clear-example" class="link-btn">Clear and start my day</button>
        </div>
      `
      : '';

    ledgerContainer.innerHTML = `
      ${exampleBannerHtml}

      <div class="date-bar-wrap">
        <div class="date-bar">
          <button type="button" id="btn-prev-date" class="date-nav-btn" aria-label="Previous day">‹ Prev</button>
          <div class="date-trigger-wrap">
            <button
              type="button"
              id="btn-date-picker"
              class="date-title-btn ${calendarOpen ? 'is-open' : ''}"
              title="Open calendar"
              aria-expanded="${calendarOpen ? 'true' : 'false'}"
              aria-haspopup="dialog"
              aria-label="Current date: ${escapeHtml(formatLongDate(state.currentDate))}. Activate to open calendar."
            >
              <svg class="date-cal-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <rect x="1.5" y="2.8" width="13" height="11.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.25" />
                <line x1="1.5" y1="6.3" x2="14.5" y2="6.3" stroke="currentColor" stroke-width="1.15" />
                <line x1="5" y1="1.4" x2="5" y2="4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
                <line x1="11" y1="1.4" x2="11" y2="4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
              </svg>
              <span>${escapeHtml(formatLongDate(state.currentDate))}</span>
              <span class="date-caret" aria-hidden="true">${calendarOpen ? '▴' : '▾'}</span>
            </button>
          </div>
          <button type="button" id="btn-next-date" class="date-nav-btn" aria-label="Next day">Next ›</button>
        </div>
        ${buildCalendarHtml(state)}
      </div>
      <p id="date-memory-note" class="date-memory-note"></p>

      <div class="date-chips" role="list" aria-label="Saved dates">
        ${chipsHtml}
        <button type="button" id="btn-add-date" class="date-chip is-add">+ Add date</button>
      </div>

      <div class="section-label">
        <span>Tonight's Program</span>
        <span>${day.doneCount} / ${day.totalCount} complete</span>
      </div>

      <div class="program-grid">
        ${cardsHtml}
        <button type="button" id="btn-add-video" class="add-video-card">
          <span aria-hidden="true">+</span>
          <span>Add video</span>
        </button>
      </div>

      ${formHtml}
      ${selectedHtml}

      <div class="day-summary">
        <span>Day left: <strong>${clock(day.left)}</strong></span>
        <span><strong>${day.doneCount}</strong> of ${day.totalCount} complete</span>
      </div>

      ${encoreHtml}
    `;

    const cards = ledgerContainer.querySelectorAll('.video-card');
    const nextProgressMap = new Map();
    cards.forEach((card) => {
      const vid = card.dataset.videoId;
      const oldPct = Number(card.dataset.oldPct) || 0;
      const newPct = Number(card.dataset.newPct) || 0;
      nextProgressMap.set(vid, newPct);
      const progRect = card.querySelector('.card-border-progress');
      if (progRect) {
        if (oldPct !== newPct && !REDUCED_MOTION()) {
          const proxy = { p: oldPct };
          gsap.to(proxy, {
            p: newPct,
            duration: 0.65,
            ease: 'power2.out',
            onUpdate: () => {
              progRect.setAttribute('stroke-dasharray', `${proxy.p.toFixed(2)} 100`);
            },
          });
        } else {
          progRect.setAttribute('stroke-dasharray', `${newPct} 100`);
        }
      }
    });
    prevCardProgress = nextProgressMap;

    const encoreEl = document.getElementById('encore-card');
    if (encoreEl && day.allDone && !prevDayAllDone && prevDateKey === state.currentDate) {
      if (!REDUCED_MOTION()) {
        gsap.from(encoreEl, { y: 18, opacity: 0, duration: 0.55, ease: 'power2.out' });
      }
      encoreEl.scrollIntoView({ behavior: REDUCED_MOTION() ? 'auto' : 'smooth', block: 'nearest' });
    }
    prevDayAllDone = day.allDone;
    prevDateKey = state.currentDate;

    bindLedgerEvents(state, sel);
    callbacks.onLedgerRendered?.(state);
  }

  function toggleCalendar(forceOpen = null) {
    const nextOpen = forceOpen === null ? !calendarOpen : Boolean(forceOpen);
    calendarOpen = nextOpen;
    if (calendarOpen) {
      const d = parseDateKey(store.getState().currentDate);
      calendarViewYear = d.getFullYear();
      calendarViewMonth = d.getMonth();
    }
    renderLedger(store.getState());
    if (calendarOpen && !REDUCED_MOTION()) {
      const pop = document.getElementById('calendar-popover');
      if (pop) {
        gsap.fromTo(
          pop,
          { opacity: 0, y: -6, scale: 0.98 },
          { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' }
        );
      }
    }
  }

  function shiftCalendarMonth(delta) {
    if (calendarViewYear == null || calendarViewMonth == null) {
      const d = parseDateKey(store.getState().currentDate);
      calendarViewYear = d.getFullYear();
      calendarViewMonth = d.getMonth();
    }
    const next = new Date(calendarViewYear, calendarViewMonth + delta, 1);
    calendarViewYear = next.getFullYear();
    calendarViewMonth = next.getMonth();
    renderLedger(store.getState());
  }

  function bindLedgerEvents(state, sel) {
    document.getElementById('btn-clear-example')?.addEventListener('click', () => {
      formMode = null;
      calendarOpen = false;
      store.clearExample();
    });
    document.getElementById('btn-prev-date')?.addEventListener('click', () => {
      formMode = null;
      confirmRemoveId = null;
      calendarOpen = false;
      resetDeductDraft();
      store.goToDate(shiftDateKey(state.currentDate, -1));
    });
    document.getElementById('btn-next-date')?.addEventListener('click', () => {
      formMode = null;
      confirmRemoveId = null;
      calendarOpen = false;
      resetDeductDraft();
      store.goToDate(shiftDateKey(state.currentDate, 1));
    });
    document.getElementById('btn-date-picker')?.addEventListener('click', () => toggleCalendar());
    document.getElementById('btn-add-date')?.addEventListener('click', () => toggleCalendar(true));

    document.getElementById('cal-prev-month')?.addEventListener('click', () => shiftCalendarMonth(-1));
    document.getElementById('cal-next-month')?.addEventListener('click', () => shiftCalendarMonth(1));
    document.getElementById('cal-today-btn')?.addEventListener('click', () => {
      formMode = null;
      confirmRemoveId = null;
      calendarOpen = false;
      resetDeductDraft();
      store.goToDate(todayKey());
    });
    document.getElementById('cal-close-btn')?.addEventListener('click', () => toggleCalendar(false));
    ledgerContainer.querySelectorAll('[data-cal-date]').forEach((dayBtn) => {
      dayBtn.addEventListener('click', () => {
        const picked = dayBtn.dataset.calDate;
        formMode = null;
        confirmRemoveId = null;
        calendarOpen = false;
        resetDeductDraft();
        store.goToDate(picked);
      });
    });

    ledgerContainer.querySelectorAll('[data-date-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        formMode = null;
        confirmRemoveId = null;
        resetDeductDraft();
        store.goToDate(chip.dataset.dateChip);
      });
    });
    ledgerContainer.querySelectorAll('.video-card').forEach((card) => {
      card.addEventListener('click', () => {
        confirmRemoveId = null;
        resetDeductDraft();
        store.selectVideo(card.dataset.videoId);
      });
    });

    document.getElementById('btn-add-video')?.addEventListener('click', () => {
      formMode = { type: 'add' };
      resetDeductDraft();
      renderLedger(store.getState());
      document.getElementById('vf-title')?.focus();
    });

    const metaForm = document.getElementById('video-meta-form');
    if (metaForm) {
      const titleInput = document.getElementById('vf-title');
      const hIn = document.getElementById('vf-h');
      const mIn = document.getElementById('vf-m');
      const sIn = document.getElementById('vf-s');
      const previewEl = document.getElementById('vf-runtime-preview');
      const updatePreview = () => {
        const total = secFromHms(hIn.value, mIn.value, sIn.value);
        previewEl.textContent = `Runtime ${clock(total)} · ${words(total)}`;
      };
      [hIn, mIn, sIn].forEach((inp) => inp.addEventListener('input', updatePreview));
      attachHmsKeyBehavior(hIn, 99, updatePreview);
      attachHmsKeyBehavior(mIn, 59, updatePreview);
      attachHmsKeyBehavior(sIn, 59, updatePreview);
      document.getElementById('vf-cancel')?.addEventListener('click', () => {
        formMode = null;
        renderLedger(store.getState());
      });
      metaForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const total = secFromHms(hIn.value, mIn.value, sIn.value);
        const title = titleInput.value.trim() || 'Untitled video';
        if (total <= 0) {
          previewEl.textContent = 'Enter a runtime greater than 0 s.';
          mIn.focus();
          return;
        }
        const mode = formMode;
        formMode = null;
        resetDeductDraft();
        if (mode?.type === 'edit') store.editVideo(mode.videoId, { title, total });
        else store.addVideo(title, total);
      });
    }

    const deductForm = document.getElementById('deduct-form');
    if (deductForm && sel) {
      const dh = document.getElementById('df-h');
      const dm = document.getElementById('df-m');
      const ds = document.getElementById('df-s');
      const dNote = document.getElementById('df-note');
      const cleanDraftNum = (val) => (val === '' ? '' : Math.max(0, parseInt(val, 10) || 0));
      const syncDraft = () => {
        deductDraft = {
          h: cleanDraftNum(dh.value),
          m: cleanDraftNum(dm.value),
          s: cleanDraftNum(ds.value),
          note: dNote.value,
        };
      };
      [dh, dm, ds, dNote].forEach((el) => el.addEventListener('input', syncDraft));
      attachHmsKeyBehavior(dh, 99, syncDraft);
      attachHmsKeyBehavior(dm, 59, syncDraft);
      attachHmsKeyBehavior(ds, 59, syncDraft);

      deductForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const sec = secFromHms(dh.value, dm.value, ds.value);
        if (sec <= 0) return;
        const note = dNote.value.trim();
        resetDeductDraft();
        store.deduct(sec, note);
      });

      deductForm.querySelectorAll('[data-quick-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mins = Number(btn.dataset.quickMin) || 0;
          if (mins <= 0) return;
          const note = dNote.value.trim();
          deductDraft.note = '';
          store.deduct(mins * 60, note);
        });
      });
    }

    ledgerContainer.querySelectorAll('[data-remove-entry]').forEach((btn) => {
      btn.addEventListener('click', () => store.removeEntry(Number(btn.dataset.removeEntry)));
    });

    document.getElementById('btn-undo-last')?.addEventListener('click', () => store.undo());
    document.getElementById('btn-edit-video')?.addEventListener('click', () => {
      if (!sel) return;
      formMode = { type: 'edit', videoId: sel.id };
      renderLedger(store.getState());
      document.getElementById('vf-title')?.focus();
    });
    document.getElementById('btn-remove-video')?.addEventListener('click', () => {
      if (!sel) return;
      confirmRemoveId = sel.id;
      renderLedger(store.getState());
    });
    document.getElementById('confirm-remove-yes')?.addEventListener('click', () => {
      if (!confirmRemoveId) return;
      const target = confirmRemoveId;
      confirmRemoveId = null;
      store.removeVideo(target);
    });
    document.getElementById('confirm-remove-no')?.addEventListener('click', () => {
      confirmRemoveId = null;
      renderLedger(store.getState());
    });
  }

  function renderEnvironment() {
    const s = settings.get();

    envContainer.innerHTML = `
      <div class="section-label"><span>Atmosphere &amp; Nacre</span></div>
      <div class="env-group">
        <div class="slider-control">
          <div class="slider-header">
            <label for="env-time">Time of night</label>
            <span id="val-time" class="slider-value">${formatTimeOfNightLabel(s.timeOfNight)}</span>
          </div>
          <input id="env-time" class="range-input" type="range" min="0" max="1" step="0.01"
            value="${s.timeOfNight}" aria-valuetext="${formatTimeOfNightLabel(s.timeOfNight)}" />
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-pearl">Pearlescent sheen</label>
            <span id="val-pearl" class="slider-value">${Math.round(s.pearlSheen * 100)}%</span>
          </div>
          <input id="env-pearl" class="range-input" type="range" min="0" max="1.8" step="0.05"
            value="${s.pearlSheen}" aria-valuetext="${Math.round(s.pearlSheen * 100)} percent iridescence" />
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-fog">Atmospheric mist</label>
            <span id="val-fog" class="slider-value">${Math.round(s.fog * 100)}%</span>
          </div>
          <input id="env-fog" class="range-input" type="range" min="0" max="1" step="0.01"
            value="${s.fog}" aria-valuetext="${Math.round(s.fog * 100)} percent" />
        </div>
      </div>

      <div class="section-label"><span>Street Lamps &amp; Marquee</span></div>
      <div class="env-group">
        <div class="field-group">
          <span class="field-label" id="lamp-mode-label">Lamp mode</span>
          <div class="segmented-control" role="group" aria-labelledby="lamp-mode-label">
            <button type="button" class="segmented-btn ${s.lampMode === 'video' ? 'is-active' : ''}"
              data-setting="lampMode" data-value="video" aria-pressed="${s.lampMode === 'video'}">Video</button>
            <button type="button" class="segmented-btn ${s.lampMode === 'day' ? 'is-active' : ''}"
              data-setting="lampMode" data-value="day" aria-pressed="${s.lampMode === 'day'}">Day</button>
          </div>
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-brightness">Lamp brightness</label>
            <span id="val-brightness" class="slider-value">${Math.round(s.lampBrightness * 100)}%</span>
          </div>
          <input id="env-brightness" class="range-input" type="range" min="0.25" max="2" step="0.05"
            value="${s.lampBrightness}" aria-valuetext="${Math.round(s.lampBrightness * 100)} percent" />
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-warmth">Lamp warmth</label>
            <span id="val-warmth" class="slider-value">${Math.round(s.lampWarmth)} K</span>
          </div>
          <input id="env-warmth" class="range-input" type="range" min="2200" max="5000" step="50"
            value="${s.lampWarmth}" aria-valuetext="${Math.round(s.lampWarmth)} Kelvin" />
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-bulb-speed">Marquee bulb speed</label>
            <span id="val-bulb-speed" class="slider-value">${s.bulbSpeed.toFixed(1)}×</span>
          </div>
          <input id="env-bulb-speed" class="range-input" type="range" min="0" max="3" step="0.1"
            value="${s.bulbSpeed}" aria-valuetext="${s.bulbSpeed.toFixed(1)} times" />
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-bloom">Bloom</label>
            <span id="val-bloom" class="slider-value">${s.bloom.toFixed(2)}</span>
          </div>
          <input id="env-bloom" class="range-input" type="range" min="0" max="1.6" step="0.05"
            value="${s.bloom}" aria-valuetext="Bloom strength ${s.bloom.toFixed(2)}" />
        </div>
      </div>

      <div class="section-label"><span>Weather</span></div>
      <div class="env-group">
        <div class="segmented-control" role="group" aria-label="Weather type">
          ${['clear', 'rain', 'snow', 'leaves']
            .map(
              (w) => `
              <button type="button" class="segmented-btn ${s.weather === w ? 'is-active' : ''}"
                data-setting="weather" data-value="${w}" aria-pressed="${s.weather === w}">
                ${w[0].toUpperCase() + w.slice(1)}
              </button>`
            )
            .join('')}
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-weather-int">Weather intensity</label>
            <span id="val-weather-int" class="slider-value">${Math.round(s.weatherIntensity * 100)}%</span>
          </div>
          <input id="env-weather-int" class="range-input" type="range" min="0.1" max="1" step="0.05"
            value="${s.weatherIntensity}" aria-valuetext="${Math.round(s.weatherIntensity * 100)} percent" />
        </div>
      </div>

      <div class="section-label"><span>Camera</span></div>
      <div class="env-group">
        <div class="preset-grid" role="group" aria-label="Camera presets">
          <button type="button" class="ghost-btn ${s.cameraPreset === 'street' ? 'is-active' : ''}"
            data-camera-preset="street" aria-pressed="${s.cameraPreset === 'street'}">Street</button>
          <button type="button" class="ghost-btn ${s.cameraPreset === 'isometric' ? 'is-active' : ''}"
            data-camera-preset="isometric" aria-pressed="${s.cameraPreset === 'isometric'}">Isometric 45°</button>
          <button type="button" class="ghost-btn ${s.cameraPreset === 'marquee' ? 'is-active' : ''}"
            data-camera-preset="marquee" aria-pressed="${s.cameraPreset === 'marquee'}">Marquee</button>
          <button type="button" class="ghost-btn ${s.cameraPreset === 'birds-eye' ? 'is-active' : ''}"
            data-camera-preset="birds-eye" aria-pressed="${s.cameraPreset === 'birds-eye'}">Bird's-eye</button>
          <button type="button" class="ghost-btn ${s.cameraPreset === 'follow' ? 'is-active' : ''}"
            data-camera-preset="follow" aria-pressed="${s.cameraPreset === 'follow'}" style="grid-column: span 2;">Follow Bartholomew</button>
        </div>

        <div class="slider-control">
          <div class="slider-header">
            <label for="env-orbit">Auto-orbit</label>
            <span id="val-orbit" class="slider-value">${s.autoOrbit === 0 ? 'Off' : `${s.autoOrbit.toFixed(1)}×`}</span>
          </div>
          <input id="env-orbit" class="range-input" type="range" min="0" max="2" step="0.1"
            value="${s.autoOrbit}" aria-valuetext="${s.autoOrbit === 0 ? 'Off' : `${s.autoOrbit.toFixed(1)} speed`}" />
        </div>
      </div>

      <div class="section-label"><span>Stage Actions</span></div>
      <div class="env-group">
        <div class="env-action-row">
          <button type="button" id="btn-preview-video" class="ghost-btn">Preview: Video</button>
          <button type="button" id="btn-preview-day" class="ghost-btn">Preview: Day</button>
        </div>
        <div class="env-action-row">
          <button type="button" id="btn-lights-test" class="ghost-btn">Lights test</button>
          <button type="button" id="btn-screenshot" class="ghost-btn">Screenshot</button>
        </div>
        <div class="env-action-single">
          <button type="button" id="btn-reset-env" class="link-btn">Reset environment to defaults</button>
        </div>
      </div>
    `;

    bindEnvironmentEvents();
  }

  function bindSlider(id, valId, key, formatDisplay, formatAria) {
    const input = document.getElementById(id);
    const valEl = document.getElementById(valId);
    if (!input || !valEl) return;
    input.addEventListener('input', () => {
      const num = parseFloat(input.value);
      valEl.textContent = formatDisplay(num);
      input.setAttribute('aria-valuetext', formatAria(num));
      settings.set(key, num);
    });
  }

  function bindEnvironmentEvents() {
    bindSlider('env-time', 'val-time', 'timeOfNight', formatTimeOfNightLabel, formatTimeOfNightLabel);
    bindSlider('env-pearl', 'val-pearl', 'pearlSheen', (v) => `${Math.round(v * 100)}%`, (v) => `${Math.round(v * 100)} percent iridescence`);
    bindSlider('env-fog', 'val-fog', 'fog', (v) => `${Math.round(v * 100)}%`, (v) => `${Math.round(v * 100)} percent`);
    bindSlider('env-brightness', 'val-brightness', 'lampBrightness', (v) => `${Math.round(v * 100)}%`, (v) => `${Math.round(v * 100)} percent`);
    bindSlider('env-warmth', 'val-warmth', 'lampWarmth', (v) => `${Math.round(v)} K`, (v) => `${Math.round(v)} Kelvin`);
    bindSlider('env-bulb-speed', 'val-bulb-speed', 'bulbSpeed', (v) => `${v.toFixed(1)}×`, (v) => `${v.toFixed(1)} times`);
    bindSlider('env-bloom', 'val-bloom', 'bloom', (v) => v.toFixed(2), (v) => `Bloom strength ${v.toFixed(2)}`);
    bindSlider('env-weather-int', 'val-weather-int', 'weatherIntensity', (v) => `${Math.round(v * 100)}%`, (v) => `${Math.round(v * 100)} percent`);
    bindSlider('env-orbit', 'val-orbit', 'autoOrbit', (v) => (v === 0 ? 'Off' : `${v.toFixed(1)}×`), (v) => (v === 0 ? 'Off' : `${v.toFixed(1)} speed`));

    envContainer.querySelectorAll('[data-setting]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.setting;
        const val = btn.dataset.value;
        settings.set(key, val);
        envContainer.querySelectorAll(`[data-setting="${key}"]`).forEach((sib) => {
          const active = sib.dataset.value === val;
          sib.classList.toggle('is-active', active);
          sib.setAttribute('aria-pressed', String(active));
        });
      });
    });

    envContainer.querySelectorAll('[data-camera-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.cameraPreset;
        const cur = settings.get();
        if (cur.viewMode !== 'town') {
          syncThemeUI(cur.theme, 'town');
          settings.update({ viewMode: 'town', cameraPreset: preset });
        } else {
          settings.set('cameraPreset', preset);
          callbacks.onCameraPreset?.(preset);
        }
        envContainer.querySelectorAll('[data-camera-preset]').forEach((sib) => {
          const active = sib.dataset.cameraPreset === preset;
          sib.classList.toggle('is-active', active);
          sib.setAttribute('aria-pressed', String(active));
        });
      });
    });

    document.getElementById('btn-lights-test')?.addEventListener('click', () => callbacks.onLightsTest?.());
    document.getElementById('btn-preview-video')?.addEventListener('click', () => callbacks.onPreviewCelebration?.('video'));
    document.getElementById('btn-preview-day')?.addEventListener('click', () => callbacks.onPreviewCelebration?.('day'));
    document.getElementById('btn-screenshot')?.addEventListener('click', () => callbacks.onScreenshot?.());
    document.getElementById('btn-reset-env')?.addEventListener('click', () => {
      settings.reset();
      const sNow = settings.get();
      syncThemeUI(sNow.theme, sNow.viewMode);
      renderEnvironment();
      callbacks.onResetEnvironment?.();
    });
  }

  renderEnvironment();

  return {
    render: renderLedger,
    syncEnvironmentUI: renderEnvironment,
    announce,
  };
}
