function renderPeriodFilterBar() {
      const combined = getCombinedSourceRows();
      if (!combined.length) return;
      document.getElementById('yearPillsContainer').innerHTML =
        `<button type="button" data-year="ALL" class="year-pill btn-std !h-8 !px-3 !text-xs ${STATE.selectedYear === 'ALL' ? 'btn-primary' : 'btn-secondary'}">전체 누적</button>` +
        STATE.availableYears.map(y => `<button type="button" data-year="${y}" class="year-pill btn-std !h-8 !px-3 !text-xs tabular-nums ${STATE.selectedYear === y ? 'btn-primary' : 'btn-secondary'}">${y}년</button>`).join('');

      document.getElementById('btnAllMonthsPill').className = `btn-std !h-8 !px-2 !text-xs font-bold ${STATE.selectedMonths.length === 0 ? 'btn-indigo' : 'btn-secondary'}`;
      const validMM = reportCalendar(combined).byYear.get(STATE.selectedYear) || new Set();
      updateQuickPeriod(validMM);
      document.getElementById('monthPillsContainer').innerHTML = ['01','02','03','04','05','06','07','08','09','10','11','12'].map(mm =>
        `<button type="button" data-mm="${mm}" ${!validMM.has(mm) ? 'disabled' : ''} class="month-pill btn-std !h-8 !px-2 !text-xs tabular-nums ${STATE.selectedMonths.includes(mm) ? 'btn-indigo font-bold' : 'btn-secondary'}">${Number(mm)}월</button>`
      ).join('');

      const enabledFc = STATE.forecastItems.filter(f => f.enabled !== false);
      const fcBtn = document.getElementById('btnOpenForecastModalTop'), fcLbl = document.getElementById('btnForecastMenuLabel');
      const fcToggle = document.getElementById('btnToggleForecastActive'), fcToggleTxt = document.getElementById('btnToggleForecastActiveText');
      if (enabledFc.length > 0) {
        const totalFcAmt = enabledFc.reduce((s, f) => s + (Number(f.netSales) || 0), 0);
        fcBtn.className = 'btn-std btn-secondary !h-8 !px-2.5 !text-xs !border-sky-300 !text-sky-800 bg-sky-50/70';
        fcLbl.textContent = `예상매출 (${fmtManWon(totalFcAmt)})`;
        fcToggle.classList.remove('hidden');
        fcToggle.className = `btn-std ${STATE.includeForecast ? 'btn-sky' : 'btn-secondary'} !h-8 !px-2 !text-xs font-bold`;
        fcToggleTxt.textContent='예상매출 반영'; fcToggle.setAttribute('aria-checked',String(STATE.includeForecast));
      } else {
        fcBtn.className = 'btn-std btn-secondary !h-8 !px-2.5 !text-xs';
        fcLbl.textContent = '+ 예상매출';
        fcToggle.classList.add('hidden');
      }

      const cBtn = document.getElementById('btnCarryoverMenu'), cLbl = document.getElementById('btnCarryoverMenuLabel');
      if (STATE.carryoverMode === 'EXCLUDE_ZERO') { cBtn.className = 'btn-std btn-amber !h-8 !px-2.5 !text-xs'; cLbl.textContent = '0원 이월 제외 ▾'; }
      else if (STATE.carryoverMode === 'ONLY_CARRY') { cBtn.className = 'btn-std btn-indigo !h-8 !px-2.5 !text-xs'; cLbl.textContent = '이월·반출만 ▾'; }
      else { cBtn.className = 'btn-std btn-secondary !h-8 !px-2.5 !text-xs'; cLbl.textContent = '이월·반출 ▾'; }

      document.getElementById('btnToggleBarLabels').className = `btn-std ${STATE.showBarLabels ? 'btn-emerald' : 'btn-secondary'} !h-8 !px-2.5 !text-xs`;
      document.getElementById('btnToggleBarLabelsText').textContent='금액 라벨'; document.getElementById('btnToggleBarLabels').setAttribute('aria-checked',String(STATE.showBarLabels));

      const yBtn = document.getElementById('btnToggleYoy'); yBtn.setAttribute('aria-checked', String(STATE.compareYoy));
      if (STATE.compareYoy) {
        yBtn.className = 'btn-std btn-indigo !h-8 !px-2.5 !text-xs';
        document.getElementById('btnToggleYoyLabel').textContent = '전년도 비교';
      } else {
        yBtn.className = 'btn-std btn-secondary !h-8 !px-2.5 !text-xs';
        document.getElementById('btnToggleYoyLabel').textContent = '전년도 비교';
      }
    }

    function renderCarryoverPopover() {
      const { rawPeriodCurr } = getFilteredDatasets();
      let zCnt = 0, zQty = 0, pCnt = 0, pAmt = 0, sCnt = 0, sAmt = 0;
      for (const r of rawPeriodCurr) {
        if (r.carryType === 'ZERO_LOGISTICS') { zCnt++; zQty += Math.abs(r.qty); }
        else if (r.carryType === 'PRICED_CARRYOVER') { pCnt++; pAmt += r.supplyAmt; }
        else if (r.carryType === 'PREV_SLIP_NEXT_MONTH') { sCnt++; sAmt += r.supplyAmt; }
      }
      document.querySelectorAll('.carryover-mode-btn').forEach(b => {
        const act = b.dataset.cmode === STATE.carryoverMode;
        b.className = `carryover-mode-btn py-1.5 px-2 rounded-md text-xs transition-all ${act ? 'font-bold bg-white text-slate-900 shadow-sm' : 'font-medium text-slate-600 hover:text-slate-900'}`;
      });
      document.getElementById('carryoverPopoverStats').innerHTML = `
        <div class="flex justify-between py-1 border-b border-slate-200/70"><span class="text-slate-600">0원 물류이월·재고반출</span><strong>${fmtNum(zCnt)}건 / ${fmtNum(zQty)}개 (0원)</strong></div>
        <div class="flex justify-between py-1 border-b border-slate-200/70"><span class="text-slate-600">유상 이월정산 매출</span><strong class="text-blue-700">${fmtNum(pCnt)}건 / ${fmtWon(pAmt)}</strong></div>
        <div class="flex justify-between py-1"><span class="text-slate-600">전월전표 익월출고</span><strong class="text-indigo-700">${fmtNum(sCnt)}건 / ${fmtWon(sAmt)}</strong></div>`;
    }

    function switchTab(tab) {
      if (tab==='settings') { document.dispatchEvent(new Event('open-preferences')); return; }
      STATE.activeTab = tab;
      document.querySelectorAll('.tab-btn').forEach(b => {
        const act = b.dataset.tab === tab;
        b.className = `tab-btn px-4 py-3 text-sm border-b-2 flex items-center gap-1.5 whitespace-nowrap ${act ? 'font-semibold border-blue-600 text-blue-600' : 'font-medium border-transparent text-slate-500 hover:text-slate-800'}`;
      });
      document.querySelectorAll('.tab-panel:not(#panel-settings)').forEach(p => p.classList.toggle('hidden', p.id !== `panel-${tab}`));
      if (STATE.dirtyTabs[tab]) renderActiveTabOnly();
    }

    function formatSidebarPeriod(yms) {
  if (!yms?.length || !yms.every(ym=>/^\d{4}-\d\d$/.test(ym))) return formatActiveYmsLabel(yms);
  const year = yms[0].slice(0,4);
  if (year !== yms.at(-1).slice(0,4)) return formatActiveYmsLabel(yms);
  const ranges = [];
  for (const ym of yms) {
    const month = Number(ym.slice(-2));
    const last = ranges.at(-1);
    if (last && last[1] + 1 === month) last[1] = month;
    else ranges.push([month,month]);
  }
  return year + '년 ' + ranges.map(([a,b])=>a===b?a:a+'~'+b).join('·')+'월';
}

    const formatActiveYmsLabel = (yms) => !yms?.length ? '-' : (yms.length === 1 ? yms[0] : (yms.length <= 3 ? yms.join(', ') : `${yms[0]} ~ ${yms[yms.length-1]} (${yms.length}개월)`));
    const destroyChart = (k) => { if (STATE.charts[k]) { STATE.charts[k].destroy(); delete STATE.charts[k]; } };

    /* Chart.js 인스턴스 재사용(In-Place Update) 헬퍼 — 부드러운 전환 애니메이션 활성화 */
    function upsertChart(key, canvasId, config) {
      window.deskChartStyle?.(key,config);
      const existing = STATE.charts[key];
      const nextType = config.type || 'bar';
      const prevType = existing?.config?.type || 'bar';
      const prevAxis = existing?.options?.indexAxis || 'x';
      const nextAxis = config.options?.indexAxis || 'x';
      const mergedOptions = {
        ...(config.options || {}),
        animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : {duration: nextType==='doughnut'?1050:720,animateRotate:true,animateScale:nextType==='doughnut',easing:'easeOutQuart'}
      };
      if (existing && prevType === nextType && prevAxis === nextAxis) {
        existing.data.labels = config.data.labels;
        existing.data.datasets = config.data.datasets;
        existing.options = mergedOptions;
        existing.update();
        return existing;
      }
      destroyChart(key);
      STATE.charts[key] = new Chart(document.getElementById(canvasId), {
        ...config,
        options: mergedOptions
      });
      return STATE.charts[key];
    }

    /* 통합 4대 KPI 카드 행 빌더 (거래처 상세 · 품목그룹 상세 · 제품 모달 공용) */
    function renderStandardKpiRow(containerId, m, pm, prevYear, isYoyActive, accentTheme = 'blue') {
      const featuredCls = accentTheme === 'emerald' ? 'bg-emerald-50/50 border-emerald-300' : 'bg-blue-50/50 border-blue-300';
      const featuredTxt = accentTheme === 'emerald' ? 'text-emerald-700' : 'text-blue-700';
      const items = [
        { featured: true, label: '순매출', val: fmtWon(m.netSales), sub: isYoyActive ? `전년(${prevYear}): ${fmtWon(pm.netSales)}` : `순판매 ${fmtNum(m.netQty)}개`, yoy: isYoyActive ? `전년 대비 ${renderYoyBadgeHtml(m.netSales, pm.netSales, true)}` : '' },
        { label: '총출고매출', val: fmtWon(m.grossSales), sub: `정상 ${fmtNum(m.normQty)}개`, yoy: isYoyActive ? `전년 대비 ${renderYoyBadgeHtml(m.grossSales, pm.grossSales, true)}` : '' },
        { label: '반품액', val: fmtWon(m.returnAmt), sub: `반품 ${fmtNum(m.returnQty)}개`, yoy: isYoyActive ? `전년 대비 ${renderYoyBadgeHtml(m.returnAmt, pm.returnAmt, true, true)}` : '' },
        { label: '금액 / 수량 반품률', val: `${m.retAmtRate.toFixed(2)}% / ${m.retQtyRate.toFixed(2)}%`, sub: `금액반품률 ${m.retAmtRate.toFixed(2)}%`, yoy: isYoyActive ? `전년 ${pm.retAmtRate.toFixed(2)}%` : '' }
      ];
      document.getElementById(containerId).innerHTML = items.map(k =>
        `<div class="${k.featured ? featuredCls : 'bg-slate-50 border-slate-200'} rounded-xl border p-3.5"><p class="text-xs font-bold ${k.featured ? featuredTxt : 'text-slate-500'}">${k.label}</p><p class="text-base font-extrabold text-slate-900 mt-1 tabular-nums">${k.val}</p><p class="text-[11px] text-slate-500 mt-0.5">${k.sub}</p>${k.yoy ? `<p class="text-[11px] text-slate-600 mt-1">${k.yoy}</p>` : ''}</div>`
      ).join('');
    }

    /* 통합 시계열 추이 차트 빌더 (대시보드 · 거래처 · 품목그룹 · 제품 모달 · 확대 모달 공용) */
    function renderTrendChartInstance(chartKey, canvasId, ts, { prevYear, isYoyActive, isRet = false, barCap = 36, fontSize = 11 }) {
      const ds = isRet
        ? [
            { type: 'bar', seriesKey: 'currNet', label: '당기 순매출', data: ts.net, yoyPrevData: isYoyActive ? ts.prevNet : null, backgroundColor: 'rgba(37,99,235,0.25)', borderColor: '#2563eb', borderWidth: 1, borderRadius: 4, maxBarThickness: barCap, yAxisID: 'y' },
            { type: 'line', label: '금액반품률(%)', data: ts.retRate, borderColor: '#d97706', backgroundColor: '#d97706', borderWidth: 2.5, tension: 0.25, pointRadius: 3.5, yAxisID: 'y1' }
          ]
        : buildNetFocusedTrendDatasets(ts, prevYear, isYoyActive, STATE.seriesVisibility, barCap);

      const useDualAxis = isYoyActive && !isRet && (STATE.seriesVisibility.currNet || STATE.seriesVisibility.prevNet);
      const showQtyAxis = !isRet && STATE.seriesVisibility.normQty;
      const topPad = STATE.showBarLabels ? (isYoyActive ? (fontSize > 11 ? 34 : 30) : (fontSize > 11 ? 22 : 20)) : 6;

      return upsertChart(chartKey, canvasId, {
        type: 'bar',
        data: { labels: ts.labels, datasets: ds },
        options: {
          responsive: true, maintainAspectRatio: false,
          layout: { padding: { top: topPad, bottom: useDualAxis ? 26 : 2 } },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            yoyDualAxisLabels: { enabled: useDualAxis, currYear: STATE.selectedYear, prevYear, granularity: ts.granularity },
            barValueLabel: { enabled: STATE.showBarLabels },
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (c) => {
                  if (c.dataset.seriesKey === 'normQty') {
                    const rQ = Number(c.dataset.retQtyData?.[c.dataIndex]) || 0, nQ = Number(c.dataset.netQtyData?.[c.dataIndex]) || 0;
                    return `출고수량(정상): ${fmtNum(c.parsed.y)}개 (반품 ${fmtNum(rQ)}개 · 순판매 ${fmtNum(nQ)}개)`;
                  }
                  return c.dataset.yAxisID === 'y1' ? `${c.dataset.label}: ${c.parsed.y}%` : `${c.dataset.label}: ${fmtWon(c.parsed.y)}`;
                }
              }
            }
          },
          scales: {
            x: { ticks: { display: !useDualAxis, font: { size: fontSize } } },
            y: { beginAtZero: true, grace: '18%', ticks: { font: { size: fontSize }, callback: fmtManWon } },
            y1: {
              display: isRet || showQtyAxis, position: 'right', beginAtZero: true, grace: '18%', grid: { drawOnChartArea: false },
              ticks: { font: { size: fontSize, weight: showQtyAxis ? '600' : '400' }, color: showQtyAxis ? '#0f766e' : '#64748b', callback: (v) => isRet ? `${v}%` : `${fmtNum(v)}개` }
            }
          }
        }
      });
    }

    