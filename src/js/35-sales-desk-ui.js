(() => {
  const sections = {
    dashboard: { label: '종합 대시보드', welcome: '매출 데이터를 불러오세요' },
    clients: { label: '거래처 분석', welcome: '거래처별 매출을 확인하세요' },
    products: { label: '제품 분석', title: '제품 · 품목그룹 분석', welcome: '제품별 매출을 확인하세요' },
    settings: { label: '설정', title: '설정 및 데이터 관리' }
  };
  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function iconButton(icon, name, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = name;
    button.setAttribute('aria-label', name);
    button.innerHTML = '<i data-lucide="' + icon + '"></i>';
    button.addEventListener('click', action);
    return button;
  }

  function setupHeader(header, nav) {
    const toolbar = document.createElement('div');
    toolbar.className = 'sd-tools';
    toolbar.innerHTML = '<div class="sd-history" role="group" aria-label="방문한 메뉴"></div>' +
      '<div class="sd-label"><h2></h2></div><div class="sd-export"></div>';
    header.after(toolbar);
    toolbar.querySelector('.sd-label').append($('#headerRefDateBadge'));
    const upload = $('#inputMainExcel').closest('label');
    toolbar.lastElementChild.append(upload, upload.nextElementSibling, $('#btnOpenPptModal'), $('#btnDownloadExcel'), $('#btnHeaderResetSales'));
    const stack = header.querySelector('.h-16');
    const brand = stack.firstElementChild;
    brand.classList.add('sd-brand');
    stack.lastElementChild.classList.add('sd-theme');
    nav.id = 'sales-navigation';
    nav.setAttribute('aria-label', '매출 분석 메뉴');
    stack.insertBefore(nav, stack.lastElementChild);
    nav.insertAdjacentHTML('afterbegin', '<span class="sd-nav-group">워크스페이스</span><div class="sd-lens" aria-hidden="true"><span></span></div>');
    const summary = document.createElement('div');
    summary.className = 'sd-data';
    summary.innerHTML = '<div class="sd-nav-group">저장된 매출</div><div class="sd-data-count"></div>';
    const dataButton = iconButton('database', '데이터 관리', () => $('#btnOpenModalData').click());
    dataButton.insertAdjacentHTML('beforeend', '<span>데이터 관리</span>');
    dataButton.className = 'sd-manage';
    $('[data-tab=settings]').before(summary, dataButton);
    const status = $('#headerDatasetStatus');
    const updateSummary = () => {
      const [years, count] = status.textContent.replace(/^저장 데이터:\s*/, '').split('|');
      const output = summary.lastElementChild;
      output.replaceChildren();
      if (!count) return;
      const total = document.createElement('strong');
      total.textContent = count.trim();
      output.append(total);
      for (const year of years.split('·')) {
        const line = document.createElement('span');
        line.textContent = year.trim().replace('(', ' (');
        output.append(line);
      }
    };
    new MutationObserver(updateSummary).observe(status, {childList:true, subtree:true, characterData:true});
    updateSummary();

    let railMotionTimer;
    const toggle = iconButton('menu', '사이드바 접기', () => {
      document.body.classList.add('sd-rail-moving');
      clearTimeout(railMotionTimer);
      railMotionTimer=setTimeout(()=>document.body.classList.remove('sd-rail-moving'),300);
      const compact = document.body.classList.toggle('sd-compact');
      toggle.setAttribute('aria-expanded', String(!compact));
      toggle.title = compact ? '사이드바 펼치기' : '사이드바 접기';
      toggle.setAttribute('aria-label', toggle.title);
    });
    toggle.id = 'sales-rail-toggle';
    toggle.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
    toggle.setAttribute('aria-controls', nav.id);
    toggle.setAttribute('aria-expanded', 'true');
    brand.append(toggle);
    for (const button of header.querySelectorAll('[data-theme-pref]')) {
      const icons = {sync:'monitor', dark:'moon', light:'sun'};
      button.title ||= '런처 또는 시스템 테마 연동';
      button.setAttribute('aria-label', button.title);
      button.innerHTML = '<i data-lucide="' + icons[button.dataset.themePref] + '"></i>';
    }
    return toolbar;
  }

  function setupNavigation(nav, toolbar) {
    const tabs = [...nav.querySelectorAll('button[data-tab]:not([data-tab=settings])')];
    const lens = nav.querySelector('.sd-lens');
    const heading = toolbar.querySelector('h2');
    const hero = $('#emptyStateHero h2');
    const visited = [];
    let index = -1;
    let active;
    for (const tab of tabs) {
      const label = sections[tab.dataset.tab].label;
      tab.title = tab.textContent.trim();
      tab.setAttribute('aria-label', label);
      tab.setAttribute('aria-controls', 'panel-' + tab.dataset.tab);
      tab.querySelector('span').textContent = label;
    }
    function move(step) {
      const target = visited[index + step];
      if (!target) return;
      const destination = index + step;
      switchTab(target.dataset.tab);
      if (STATE.activeTab !== target.dataset.tab) return;
      index = destination;
      window.scrollTo(0, 0);
      sync();
    }
    const back = iconButton('chevron-left', '뒤로 가기', () => move(-1));
    const forward = iconButton('chevron-right', '앞으로 가기', () => move(1));
    back.innerHTML = '<svg class="desk-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
    forward.innerHTML = '<svg class="desk-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
    toolbar.firstElementChild.append(back, forward);
    function align(animate) {
      if (!active) return;
      const from = lens.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop;
      const top = active.offsetTop;
      lens.getAnimations().forEach(a => a.cancel());
      lens.style.transform = 'translateY(' + top + 'px)';
      lens.style.height = active.offsetHeight + 'px';
      if (animate && !reduced.matches && Math.abs(top - from) > 1) {
        const delta = top - from;
        const overshoot = Math.sign(delta) * Math.min(Math.abs(delta)*.07, 5);
        const frame = (y,sx,sy,offset) => ({
          transform: 'translateY(' + y + 'px) scale(' + sx + ',' + sy + ')',
          offset, easing:'cubic-bezier(.29,.14,.22,1)'
        });
        lens.firstChild.getAnimations().forEach(animation=>animation.cancel());
        lens.firstChild.animate([
          {transform:'translateX(-110%)',opacity:0},
          {opacity:.95,offset:.46},
          {transform:'translateX(105%)',opacity:0}
        ],{duration:490,easing:'ease-out'});
        lens.animate([
          frame(from,1,1,0),
          frame(from + delta*.60,.96,1.19,.38),
          frame(top + overshoot,1.018,.94,.72),
          frame(top,1,1,1)
        ], {duration:420});
      }
    }
    function sync() {
      const current = tabs.find(t => !$('#panel-' + t.dataset.tab).classList.contains('hidden')) || tabs[0];
      if (active === current) return;
      const moving = !!active;
      active = current;
      if (visited[index] !== current) {
        visited.splice(index + 1, visited.length, current);
        if (visited.length > 100) visited.shift();
        index = visited.length - 1;
      }
      back.disabled = index === 0;
      forward.disabled = index === visited.length - 1;
      const key = current.dataset.tab;
      document.body.dataset.reportTab = key;
      for (const tab of tabs) tab.setAttribute('aria-current', tab === current ? 'page' : 'false');
      heading.textContent = sections[key].title || sections[key].label;
      hero.textContent = sections[key].welcome || '';
      align(moving);
      if (moving && !reduced.matches) {
        heading.animate([{opacity:.55,transform:'translateX(5px)'},{opacity:1,transform:'none'}],{duration:240});
      }
    }
    const observer = new MutationObserver(sync);
    tabs.forEach(button => {
      observer.observe($('#panel-' + button.dataset.tab), {attributes:true,attributeFilter:['class']});
      button.addEventListener('click', () => window.scrollTo(0,0));
    });
    sync();
    const resize = new ResizeObserver(() => {
      const top = lens.getBoundingClientRect().top;
      const target = active.getBoundingClientRect().top;
      if (Math.abs(top - target) > 1 || active.offsetHeight !== lens.offsetHeight) align(false);
    });
    resize.observe(nav);
    resize.observe($('.sd-data'));
    resize.observe($('#z-v916-filter-bar'));
    document.fonts.ready.then(() => align(false));
  }

  function setupPeriod(nav) {
    const panel = $('#z-v916-filter-bar');
    const filter = $('#periodFilterBar');
    const calendar = iconButton('calendar-days', '조회 기간 및 표시 설정', () => {
      showCalendar(!panel.classList.contains('sd-open'));
    });
    calendar.className = 'sd-calendar';
    calendar.setAttribute('aria-expanded', 'false');
    calendar.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', '조회 기간 및 표시 설정');
    nav.querySelector('.sd-data').before(calendar, panel);
    const dates = filter.firstElementChild;
    dates.classList.add('sd-dates');
    const year = dates.firstElementChild;
    year.classList.add('sd-year');
    const monthGrid = $('#monthPillsContainer');
    const all = $('#btnAllMonthsPill');
    const select = $('#quickPeriodSelect');
    const label = document.createElement('div');
    label.className = 'sd-dates-title';
    label.innerHTML = '<span>조회 기간</span>';
    label.append(all);
    dates.replaceChildren(label,year,select,monthGrid);
    $('#z-v916-year-btn').setAttribute('aria-label', '기준 연도');
    monthGrid.setAttribute('aria-label', '월별 복수 선택');
    monthGrid.title = '여러 달을 선택하거나 Shift를 누르고 연속된 기간을 선택하세요';
    const options = filter.lastElementChild;
    options.classList.add('sd-display');
    options.append($('#btnToggleForecastActive'));
    const popup = $('#carryoverPopover');
    const carry = $('#btnCarryoverMenu');
    document.body.appendChild(popup);
    function positionCarry() {
      const visible = !popup.classList.contains('hidden');
      carry.setAttribute('aria-expanded', String(visible));
      if (!visible) return;
      const box = carry.getBoundingClientRect();
      const edge = document.body.classList.contains('sd-compact') ? panel : $('body>header');
      popup.style.left = Math.min(edge.getBoundingClientRect().right + 10, innerWidth-popup.offsetWidth-12) + 'px';
      popup.style.top = Math.max(12,Math.min(box.top - 10,innerHeight-popup.offsetHeight-16)) + 'px';
    }
    new MutationObserver(positionCarry).observe(popup,{attributes:true,attributeFilter:['class']});
    carry.setAttribute('aria-controls',popup.id);
    function closeYear() {
      $('#z-v916-year-menu')?.classList.remove('open');
      $('#z-v916-year-btn').setAttribute('aria-expanded','false');
    }
    function showCalendar(open) {
      panel.classList.toggle('sd-open',open);
      calendar.setAttribute('aria-expanded',String(open));
      if (!open) {
        closeYear();
        popup.classList.add('hidden');
      }
    }
    document.addEventListener('pointerdown', event => {
      if (!panel.classList.contains('sd-open')) return;
      if (!event.target.closest('#z-v916-filter-bar,.sd-calendar,#carryoverPopover,#z-v916-year-menu')) showCalendar(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if ($('#z-v916-year-menu.open')) closeYear();
      else if (panel.classList.contains('sd-open')) {
        showCalendar(false);
        calendar.focus();
      }
    });
    $('#sales-rail-toggle').addEventListener('click', () => showCalendar(false));
    $('#btnOpenForecastModalTop').addEventListener('click', () => showCalendar(false));
    $('#z-v916-year-btn').addEventListener('click', () => {
      popup.classList.add('hidden');
      const menu = $('#z-v916-year-menu.open');
      if (menu) {
        const anchor = $('#z-v916-year-btn').getBoundingClientRect();
        if (menu.getBoundingClientRect().bottom > innerHeight - 10) {
          menu.style.top = Math.max(10,anchor.top-menu.offsetHeight-4)+'px';
        }
      }
    });
    $('body>header').addEventListener('scroll', () => {
      closeYear();
      positionCarry();
    },{passive:true});
    window.addEventListener('resize',positionCarry);
    const updatePeriod = () => {
      for (const button of [all,...monthGrid.querySelectorAll('button')]) {
        button.setAttribute('aria-pressed',String(button.dataset.zV916M==='on'));
      }
      const labels = Array.from(monthGrid.querySelectorAll('[aria-pressed=true]'),b=>b.textContent.trim());
      const currentYear = $('#z-v916-year-lbl')?.textContent || '';
      calendar.title = '조회 기간 · ' + currentYear + ' ' + (labels.join(', ') || '전체 월');
      calendar.setAttribute('aria-label',calendar.title);
      if (filter.classList.contains('hidden')) showCalendar(false);
    };
    const watch = new MutationObserver(updatePeriod);
    watch.observe(filter,{childList:true,subtree:true,attributes:true,attributeFilter:['data-z-v916-m','class']});
    updatePeriod();
  }

  function start() {
    document.body.id = 'sales-desktop';
    document.documentElement.classList.toggle("desk-hosted",window.parent !== window);
    const head = $('body>header');
    const nav = head.querySelector('nav');
    const toolbar = setupHeader(head,nav);
    setupPeriod(nav);
    setupNavigation(nav,toolbar);
    $('#dashboardKpiGrid').after($('#dashboardGoalPaceCard'));
    $('#quickPeriodSelect').setAttribute('aria-label', '기간 빠른 선택');
    $('#btnToggleYoy').setAttribute('role', 'switch');
    $('#btnToggleBarLabels').setAttribute('role', 'switch');
    $('#btnToggleForecastActive').setAttribute('role', 'switch');
    for (const label of document.querySelectorAll('label:has(input[type=file].hidden)')) {
      label.tabIndex = 0;
      label.setAttribute('role','button');
      label.addEventListener('keydown', event => {
        if (event.target === label && ['Enter',' '].includes(event.key)) {
          event.preventDefault();
          label.querySelector('input').click();
        }
      });
    }
    refreshIcons();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start);
  else start();
})();




