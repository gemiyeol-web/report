
(function() {
  const CHEV_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"></path></svg>';
  let yearMenuEl = null;
  let isSyncingTabs = false;
  let tabObserver = null;

  function setAttr(el, k, v) {
    if (el && el.getAttribute(k) !== v) el.setAttribute(k, v);
  }

  function isDarkMode() {
    const de = document.documentElement;
    return de.classList.contains('dark') ||
           de.classList.contains('zalnet-dark') ||
           de.getAttribute('data-theme') === 'dark' ||
           (document.body && document.body.classList.contains('dark'));
  }

  function getState() {
    try {
      if (typeof STATE !== 'undefined' && STATE) return STATE;
    } catch (e) {}
    return null;
  }

  function cleanBtn(btn) {
    if (!btn) return;
    if (btn.hasAttribute('data-z-v93-role')) btn.removeAttribute('data-z-v93-role');
    setAttr(btn, 'data-z-v93-ignore', '1');
    if (btn.style && btn.style.length > 0) {
      ['background', 'background-color', 'border', 'border-color', 'color', 'box-shadow', 'font-weight'].forEach(function(p) {
        if (btn.style.getPropertyValue(p)) btn.style.removeProperty(p);
      });
    }
  }

  /* 1) 헤더: VAT별도 기준(V4.6 같은 라인) & 데이터 기준일(엑셀 업로드 왼쪽, 규격 일치) */
  function syncHeaderBadges() {
    const outer = document.getElementById('zalnet-fullbleed-header-shell') ||
                  document.querySelector('body > header') ||
                  document.querySelector('header');
    if (!outer) return;

    /* 1-A. VAT별도 기준 -> V4.6 배지 바로 옆 같은 라인으로 이동 */
    let verEl = null;
    let vatEl = null;
    const candidates = outer.querySelectorAll('span, small, em, div');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.closest('button, nav, label, #z-v916-filter-bar')) continue;
      if (el.children.length > 0) continue;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!verEl && /^v\d+(?:\.\d+)*$/i.test(t)) verEl = el;
      else if (!vatEl && /^VAT\s*별도/i.test(t)) vatEl = el;
    }

    if (verEl && vatEl) {
      const oldParent = vatEl.parentElement;
      if (verEl.nextElementSibling !== vatEl) {
        verEl.insertAdjacentElement('afterend', vatEl);
      }
      setAttr(vatEl, 'data-z-v916-vat', '1');
      if (verEl.parentElement) {
        setAttr(verEl.parentElement, 'data-z-v916-ver-line', '1');
      }
      if (oldParent && oldParent !== verEl.parentElement &&
          !oldParent.querySelector('h1, button, label, input, select, #headerRefDateBadge') &&
          (oldParent.textContent || '').trim() === '') {
        setAttr(oldParent, 'data-z-v916-empty', '1');
      }
    }

    /* 1-B. 데이터 기준일(#headerRefDateBadge) -> ERP 엑셀 업로드 버튼 왼쪽 부착 & 규격 1:1 통일 */
    const refDate = document.getElementById('headerRefDateBadge');
    const fileInp = document.getElementById('inputMainExcel');
    let uploadBtn = fileInp ? fileInp.closest('label, button') : null;
    if (!uploadBtn) {
      const btns = outer.querySelectorAll('label, button');
      for (let i = 0; i < btns.length; i++) {
        if (/ERP\s*엑셀\s*업로드|엑셀\s*업로드/.test((btns[i].textContent || '').replace(/\s+/g, ' '))) {
          uploadBtn = btns[i];
          break;
        }
      }
    }

    if (refDate && uploadBtn && uploadBtn.parentElement && !refDate.closest('.sd-label')) {
      const oldRefParent = refDate.parentElement;
      const actionRow = uploadBtn.parentElement;
      if (refDate.parentElement !== actionRow || refDate.nextElementSibling !== uploadBtn) {
        actionRow.insertBefore(refDate, uploadBtn);
      }
      setAttr(refDate, 'data-z-v916-refdate', '1');

      const uRect = uploadBtn.getBoundingClientRect();
      const uCs = window.getComputedStyle(uploadBtn);
      if (uRect.height >= 26 && uRect.height <= 44) {
        const hPx = Math.round(uRect.height) + 'px';
        document.documentElement.style.setProperty('--z-v916-ref-h', hPx);
      }
      if (uCs.borderRadius && uCs.borderRadius !== '0px') {
        document.documentElement.style.setProperty('--z-v916-ref-r', uCs.borderRadius);
      }
      if (uCs.fontSize) {
        document.documentElement.style.setProperty('--z-v916-ref-fs', uCs.fontSize);
      }

      if (oldRefParent && oldRefParent !== actionRow &&
          !oldRefParent.querySelector('h1, button, label, input, select') &&
          (oldRefParent.textContent || '').trim() === '') {
        setAttr(oldRefParent, 'data-z-v916-empty', '1');
      }
    }
  }

  /* 2) 메인 메뉴 탭 (.tab-btn) — 시그니처 컬러(#6366f1) + .active 강제 동기화 */
  function syncTabs() {
    if (isSyncingTabs) return;
    isSyncingTabs = true;
    try {
      const st = getState();
      const activeTab = st && st.activeTab ? String(st.activeTab) : null;
      const dark = isDarkMode();
      const tabs = document.querySelectorAll('nav button.tab-btn[data-tab], header button.tab-btn[data-tab], #zalnet-fullbleed-header-shell button.tab-btn[data-tab]');

      for (let i = 0; i < tabs.length; i++) {
        const b = tabs[i];
        const act = activeTab
          ? (b.getAttribute('data-tab') === activeTab)
          : (b.classList.contains('border-blue-600') || b.classList.contains('text-blue-600') || b.classList.contains('active'));

        if (act) {
          if (!b.classList.contains('active')) b.classList.add('active');
        } else {
          if (b.classList.contains('active')) b.classList.remove('active');
        }

        setAttr(b, 'data-z-v93-tab', '1');
        setAttr(b, 'data-z-v93-tab-active', act ? '1' : '0');
        setAttr(b, 'data-z-v916-tab', act ? '1' : '0');

        /* v10.6-css-tabs */ ['background','background-color','border','border-color','color','font-weight','box-shadow'].forEach(function(p){if(b.style.getPropertyValue(p))b.style.removeProperty(p);}); b.querySelectorAll('span, svg, i').forEach(function(ch){if(ch.style.getPropertyValue('color'))ch.style.removeProperty('color');});
      }
    } finally {
      if (tabObserver) tabObserver.takeRecords();
      isSyncingTabs = false;
    }
  }

  /* 3) 월별 필터 (전체 월 + 1~12월) */
  function syncMonths() {
    const st = getState();
    const selList = (st && Array.isArray(st.selectedMonths)) ? st.selectedMonths : null;
    const selSet = selList ? new Set(selList.map(function(m) { return String(m).trim().padStart(2, '0'); })) : null;

    const allBtn = document.getElementById('btnAllMonthsPill');
    if (allBtn) {
      cleanBtn(allBtn);
      const isAll = selSet ? (selSet.size === 0) : allBtn.classList.contains('btn-indigo');
      setAttr(allBtn, 'data-z-v916-m', isAll ? 'on' : 'off');
    }

    const cont = document.getElementById('monthPillsContainer');
    if (cont) {
      const btns = cont.querySelectorAll('button');
      for (let i = 0; i < btns.length; i++) {
        const b = btns[i];
        cleanBtn(b);
        const mm = (b.getAttribute('data-mm') || '').trim().padStart(2, '0');
        const isAct = selSet ? (!!mm && selSet.has(mm)) : b.classList.contains('btn-indigo');
        setAttr(b, 'data-z-v916-m', isAct ? 'on' : 'off');
      }
    }
  }

  /* 4) 연도 선택 드롭다운 (#yearPillsContainer 바깥 고정) */
  function closeYearMenu() {
    if (yearMenuEl) yearMenuEl.classList.remove('open');
    const btn = document.getElementById('z-v916-year-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function renderYearMenu() {
    if (!yearMenuEl) {
      yearMenuEl = document.createElement('div');
      yearMenuEl.id = 'z-v916-year-menu';
      yearMenuEl.setAttribute('role', 'listbox');
      document.body.appendChild(yearMenuEl);
    }
    const yearCont = document.getElementById('yearPillsContainer');
    const st = getState();
    const curYear = st && st.selectedYear ? String(st.selectedYear) : 'ALL';
    const origBtns = yearCont ? Array.from(yearCont.querySelectorAll('.year-pill')) : [];

    yearMenuEl.innerHTML = '';
    if (origBtns.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding:8px 10px;font-size:11.5px;color:#94a3b8;';
      empty.textContent = '전체 누적 (엑셀 업로드 후 연도 표시)';
      yearMenuEl.appendChild(empty);
      return;
    }

    origBtns.forEach(function(orig) {
      const val = String(orig.getAttribute('data-year') || 'ALL');
      const label = (orig.textContent || '').trim() || (val === 'ALL' ? '전체 누적' : val + '년');
      const active = (val === curYear) || orig.classList.contains('btn-primary');

      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'z-v916-yr-item' + (active ? ' active' : '');
      item.innerHTML = '<span>' + label + '</span>' + (active ? '<span>✓</span>' : '');
      item.addEventListener('click', function(e) {
        e.stopPropagation();
        orig.click();
        closeYearMenu();
        syncAll();
      });
      yearMenuEl.appendChild(item);
    });
  }

  function syncYearDropdown() {
    const yearCont = document.getElementById('yearPillsContainer');
    if (!yearCont || !yearCont.parentElement) return;

    let wrap = document.getElementById('z-v916-year-wrap');
    let btn = document.getElementById('z-v916-year-btn');
    if (!wrap || !btn) {
      wrap = document.createElement('div');
      wrap.id = 'z-v916-year-wrap';
      btn = document.createElement('button');
      btn.id = 'z-v916-year-btn';
      btn.type = 'button';
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('data-z-v93-ignore', '1');
      btn.innerHTML = '<span class="z-yr-dot"></span><span id="z-v916-year-lbl">전체 누적</span><span class="z-yr-chev">' + CHEV_SVG + '</span>';
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (yearMenuEl && yearMenuEl.classList.contains('open')) {
          closeYearMenu();
          return;
        }
        renderYearMenu();
        yearMenuEl.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        const r = btn.getBoundingClientRect();
        yearMenuEl.style.left = Math.max(8, Math.round(r.left)) + 'px';
        yearMenuEl.style.top = Math.round(r.bottom + 4) + 'px';
      });
      wrap.appendChild(btn);
      yearCont.parentElement.insertBefore(wrap, yearCont);
    }

    const st = getState();
    const sel = st && st.selectedYear ? String(st.selectedYear) : 'ALL';
    const lbl = document.getElementById('z-v916-year-lbl');
    if (lbl) {
      const nextText = (sel === 'ALL') ? '전체 누적' : (sel + '년');
      if (lbl.textContent !== nextText) lbl.textContent = nextText;
    }
    if (yearMenuEl && yearMenuEl.classList.contains('open')) {
      renderYearMenu();
    }
  }

  /* 5) 목표 설정 버튼 높이 고정 */
  function lockGoalButtons() {
    const btns = document.querySelectorAll('.btn-quick-edit-goal, #btnOpenModalGoal');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (b.closest('.modal-overlay, .modal-backdrop, [role="dialog"]')) continue;
      const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (/목표\s*설정/.test(txt) && txt.length <= 24) {
        setAttr(b, 'data-z-v916-goal-btn', '1');
      }
    }
  }

  /* 6) 이월제외 · 전년도 비교 상태 동기화 */
  function syncOptions() {
    const st = getState();
    const carryMode = st && st.carryoverMode ? String(st.carryoverMode) : null;
    const compareYoy = st && typeof st.compareYoy === 'boolean' ? st.compareYoy : null;

    document.querySelectorAll('.carryover-mode-btn').forEach(function(b) {
      cleanBtn(b);
      const cm = b.getAttribute('data-cmode') || '';
      const isAct = carryMode ? (cm === carryMode) : b.classList.contains('bg-white');
      if (isAct) {
        setAttr(b, 'data-z-v916-carry', cm === 'ONLY_CARRY' ? 'only' : (cm === 'EXCLUDE_ZERO' ? 'exclude' : 'all-active'));
      } else {
        setAttr(b, 'data-z-v916-carry', 'all');
      }
    });

    const bar = document.getElementById('z-v916-filter-bar');
    if (bar) {
      bar.querySelectorAll('button').forEach(function(b) {
        if (b.id === 'btnAllMonthsPill' || b.id === 'z-v916-year-btn' || b.classList.contains('month-pill') || b.classList.contains('year-pill')) return;
        setAttr(b, 'data-z-v916-opt', '1');
        const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
        if (/이월|반출/.test(txt) && txt.length <= 28) {
          cleanBtn(b);
          const m = carryMode || (/이월·?반출만/.test(txt) ? 'ONLY_CARRY' : (/전체\s*포함|이월\s*포함/.test(txt) ? 'ALL' : 'EXCLUDE_ZERO'));
          setAttr(b, 'data-z-v916-carry', m === 'ONLY_CARRY' ? 'only' : (m === 'EXCLUDE_ZERO' ? 'exclude' : 'all'));
        }
      });
    }

    ['btnToggleYoyLabel', 'btnExpandToggleYoyLabel'].forEach(function(id) {
      const lbl = document.getElementById(id);
      const b = lbl && lbl.closest('button');
      if (!b) return;
      cleanBtn(b);
      const isOn = compareYoy !== null ? compareYoy : /:\s*ON\b/.test(lbl.textContent || '');
      setAttr(b, 'data-z-v916-yoy', isOn ? 'on' : 'off');
    });
  }

  function syncAll() {
    syncHeaderBadges();
    syncTabs();
    syncYearDropdown();
    syncMonths();
    syncOptions();
    lockGoalButtons();
  }

  /* 7) 필터 바 추출 & 0ms innerHTML 훅 설치 */
  function setupStructure() {
    const shell = document.getElementById('zalnet-fullbleed-header-shell');
    const hdr = document.querySelector('body > header') || document.querySelector('header');
    const outer = shell || hdr;
    if (!outer) return;

    const anchor = document.getElementById('yearPillsContainer') || document.getElementById('btnAllMonthsPill');
    if (anchor && outer.contains(anchor)) {
      let row = anchor.parentElement;
      while (row && row.parentElement && row.parentElement !== hdr && row.parentElement !== outer) {
        if (row.parentElement.querySelector('h1, nav, .tab-btn')) break;
        row = row.parentElement;
      }
      if (row && !row.querySelector('h1, nav, .tab-btn')) {
        let bar = document.getElementById('z-v916-filter-bar');
        let inner = document.getElementById('z-v916-filter-inner');
        if (!bar) {
          bar = document.createElement('div');
          bar.id = 'z-v916-filter-bar';
          inner = document.createElement('div');
          inner.id = 'z-v916-filter-inner';
          bar.appendChild(inner);
          outer.insertAdjacentElement('afterend', bar);
        }
        setAttr(row, 'data-z-v916-row', '1');
        inner.appendChild(row);
      }
    }

    const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (desc && desc.set) {
      ['yearPillsContainer', 'monthPillsContainer'].forEach(function(id) {
        const el = document.getElementById(id);
        if (!el || el._zV916Hooked) return;
        try {
          Object.defineProperty(el, 'innerHTML', {
            configurable: true,
            get: function() { return desc.get.call(this); },
            set: function(v) {
              desc.set.call(this, v);
              if (id === 'yearPillsContainer') syncYearDropdown();
              else syncMonths();
            }
          });
          el._zV916Hooked = true;
        } catch (e) {}
      });
    }
  }

  function initV916() {
    setupStructure();
    syncAll();

    /* V5 / V9.11 비동기 헤더 빌드 완료 시점에 맞춰 헤더 배지·규격 재동기화 */
    setTimeout(syncAll, 120);
    setTimeout(syncAll, 360);
    setTimeout(syncAll, 800);

    document.addEventListener('change', function(e) {
      if (e.target && e.target.id === 'quickPeriodSelect') {
        scheduleUiSync();
      }
    }, true);

    let syncFrame = 0;
    function scheduleUiSync() {
      if (!syncFrame) syncFrame = requestAnimationFrame(() => { syncFrame = 0; syncAll(); });
    }
    document.addEventListener('click', function(e) {
      const btn = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      scheduleUiSync();
    }, false);

    /* <nav> 탭 바 감시: switchTab()이 .active 제거하거나 V9.3가 비활성화하면 즉시 복구 */
    const navEl = document.querySelector('header nav, #zalnet-fullbleed-header-shell nav, nav');
    if (navEl && typeof MutationObserver !== 'undefined') {
      tabObserver = new MutationObserver(function() {
        if (!isSyncingTabs) syncTabs();
      });
      tabObserver.observe(navEl, {
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-z-v93-tab-active', 'style']
      });
    }

    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(function() {
        syncTabs();
        syncHeaderBadges();
      }).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme']
      });
    }

    document.addEventListener('mousedown', function(e) {
      if (yearMenuEl && yearMenuEl.classList.contains('open')) {
        const btn = document.getElementById('z-v916-year-btn');
        if (!yearMenuEl.contains(e.target) && (!btn || !btn.contains(e.target))) {
          closeYearMenu();
        }
      }
    }, true);

    window.addEventListener('resize', function() {
      closeYearMenu();
      syncHeaderBadges();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV916);
  else initV916();
})();
