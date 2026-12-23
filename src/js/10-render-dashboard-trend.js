function renderDashboardTrend() {
      const { curr, prev, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      const ts = buildTimeSeries(curr, prev, activeYms, isYoyActive), isRet = STATE.trendLineMode === 'ret';
      document.getElementById('dashTrendTitle').innerHTML = `<i data-lucide="trending-up" class="w-4 h-4 text-blue-600"></i><span>${ts.granularity === 'day' ? `${formatActiveYmsLabel(activeYms)} 일별 순매출 추이` : '선택 기간 월별 순매출 추이'}</span>`;
      document.getElementById('dashTrendCanvasBox').className = 'h-80 relative flex-1 min-w-0 overflow-hidden transition-all cursor-zoom-in';
      renderHtmlLegendButtons('dashHtmlLegendBar', prevYear, isYoyActive, isRet);
      renderTrendChartInstance('monthlyTrend', 'chartMonthlyTrend', ts, { prevYear, isYoyActive, isRet, barCap: 38, fontSize: 11 });
    }
    function refreshTrendView() {
      if (STATE.activeTab !== 'dashboard') return renderActiveTabOnly();
      renderDashboardTrend();
      STATE.dirtyTabs.dashboard = false;
      refreshIcons();
    }
    function reportGroups(data) {
      return data.groups ??= aggregateByGroup(data.curr, data.prev);
    }
    function renderDashboard() {
      const data = getFilteredDatasets();
      const { curr, prev, activeYms, prevYear, isYoyActive } = data;
      const combinedAll = getCombinedSourceRows();
      const m = calcMetrics(curr), pm = calcMetrics(prev);

      // 예상매출 반영 상태 안내 배너
      const fcBanner = document.getElementById('dashboardForecastNoticeBanner');
      if (fcBanner) {
        const activeFcInPeriod = curr.filter(r => r.isForecast);
        if (STATE.includeForecast && activeFcInPeriod.length > 0) {
          const fcSum = activeFcInPeriod.reduce((s, r) => s + r.supplyAmt, 0);
          fcBanner.classList.remove('hidden');
          document.getElementById('dashboardForecastNoticeText').textContent =
            `현재 조회 기간에 마감 예상매출 ${activeFcInPeriod.length}건 (+${fmtWon(fcSum)})이 가상 전표로 합산 반영되어 있습니다.`;
        } else {
          fcBanner.classList.add('hidden');
        }
      }

      // 1줄 통합 목표 매출 게이지 스트랩 바
      renderDashboardGoalPaceCard(curr, prev, activeYms, prevYear, isYoyActive);

      // 전월 대비(MoM) 요약 문구 계산
      let mom = { gross: '전월 대비 -', ret: '전월 대비 -', net: '전월 대비 -', qty: '전월 대비 -' };
      let currentMonthRows, previousMonthRows;
      const allYms = reportCalendar(combinedAll).yms;
      if (activeYms.length >= 1 && allYms.length >= 2) {
        const lastYm = activeYms[activeYms.length - 1], idx = allYms.indexOf(lastYm);
        if (idx > 0) {
          const pYm = allYms[idx - 1];
          currentMonthRows = applyCarryoverFilter(combinedAll.filter(r => r.ym === lastYm));
          previousMonthRows = applyCarryoverFilter(combinedAll.filter(r => r.ym === pYm));
          const cM = calcMetrics(currentMonthRows), pM = calcMetrics(previousMonthRows);
          const f = (c, p, inv = false) => !p ? `전월(${pYm}) 대비 -` : `전월(${pYm}) <span class="font-bold ${(inv ? c <= p : c >= p) ? 'text-emerald-600' : 'text-rose-600'}">${c >= p ? '+' : ''}${(((c - p) / Math.abs(p)) * 100).toFixed(1)}%</span>`;
          mom = { gross: f(cM.grossSales, pM.grossSales), ret: f(cM.returnAmt, pM.returnAmt, true), net: f(cM.netSales, pM.netSales), qty: f(cM.netQty, pM.netQty) };
        }
      }

      const cards = [
        { featured: true, badge: '엑셀 총계 일치', title: '순매출', value: fmtWon(m.netSales), sub: isYoyActive ? `전년(${prevYear}) 동기간: ${fmtWon(pm.netSales)}` : '총출고매출 - 반품액 (실매출)', mom: mom.net, yoy: isYoyActive ? `전년(${prevYear}) 동기간 ${renderYoyBadgeHtml(m.netSales, pm.netSales, true)}` : '', accent: 'border-t-blue-600 bg-blue-50/40 ring-1 ring-blue-500/30' },
        { title: '총출고매출', value: fmtWon(m.grossSales), sub: `정상 출고 ${fmtNum(m.normCount)}건`, mom: mom.gross, yoy: isYoyActive ? `전년(${prevYear}) 동기간 ${renderYoyBadgeHtml(m.grossSales, pm.grossSales, true)}` : '', accent: 'border-t-indigo-500 bg-white' },
        { title: '반품액', value: fmtWon(m.returnAmt), sub: `반품 ${fmtNum(m.returnCount)}건 (무상/교환 포함)`, mom: mom.ret, yoy: isYoyActive ? `전년(${prevYear}) 동기간 ${renderYoyBadgeHtml(m.returnAmt, pm.returnAmt, true, true)}` : '', accent: 'border-t-rose-500 bg-white' },
        { title: '금액 / 수량 반품률', value: `${m.retAmtRate.toFixed(2)}% / ${m.retQtyRate.toFixed(2)}%`, sub: `금액반품률 ${m.retAmtRate.toFixed(2)}% · 수량반품률 ${m.retQtyRate.toFixed(2)}%`, mom: `정상 ${fmtNum(m.normQty)}개 대비 반품 ${fmtNum(m.returnQty)}개`, yoy: isYoyActive ? `전년 금액반품률 ${pm.retAmtRate.toFixed(2)}%` : '', accent: 'border-t-amber-500 bg-white' },
        { title: '순판매수량', value: `${fmtNum(m.netQty)}개`, sub: `정상 ${fmtNum(m.normQty)}개 - 반품 ${fmtNum(m.returnQty)}개`, mom: mom.qty, yoy: isYoyActive ? `전년(${prevYear}) 동기간 ${renderYoyBadgeHtml(m.netQty, pm.netQty, true)}` : '', accent: 'border-t-emerald-600 bg-white' }
      ];

      document.getElementById('dashboardKpiGrid').innerHTML = cards.map((c,index) => `
        <div class="rounded-xl border border-slate-200 border-t-4 ${c.accent} p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-1">
              <p class="text-xs font-bold ${c.featured ? 'text-blue-700' : 'text-slate-500'}"><i class="sd-stat-icon" aria-hidden="true" data-lucide="${["wallet","package-check","undo-2","percent","boxes"][index]}"></i>${c.title}</p>
              ${c.badge ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600 text-white">${c.badge}</span>` : ''}
            </div>
            <p class="text-xl font-extrabold ${c.featured ? 'text-blue-950' : 'text-slate-900'} mt-1.5 tabular-nums tracking-tight">${c.value}</p>
            <p class="text-[11px] text-slate-500 mt-1 tabular-nums">${c.sub}</p>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-200/70 space-y-0.5 text-[11px] text-slate-600 tabular-nums">
            <div>${c.mom}</div>${c.yoy ? `<div>${c.yoy}</div>` : ''}
          </div>
        </div>
      `).join('');

      // 1단 메인 추이 차트 & 우측 핵심 요약 카드

      const clientsAll = reportClients(data);
      const groupsAll = reportGroups(data);
      const channelsAll = aggregateByChannel(curr, prev);

      const side = document.getElementById('dashTrendSideSummary');
      if (curr.length > 0) {
        const tc = clientsAll[0], tg = groupsAll[0], tch = channelsAll[0];
        side.classList.remove('hidden');
        side.innerHTML = `
          <div>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-700">선택 구간 핵심 요약</span>
            <h4 class="text-sm font-bold text-slate-900 mt-2">${formatSidebarPeriod(activeYms)} 실적 브리핑</h4>
            <div class="mt-3 space-y-2 text-xs tabular-nums">
              <div class="flex justify-between py-1.5 border-b border-slate-200/80"><span class="text-slate-500">순매출</span><span class="font-extrabold text-blue-700">${fmtWon(m.netSales)}</span></div>
              <div class="flex justify-between py-1.5 border-b border-slate-200/80"><span class="text-slate-500">총출고매출</span><span class="font-bold text-slate-900">${fmtWon(m.grossSales)}</span></div>
              <div class="flex justify-between py-1.5 border-b border-slate-200/80"><span class="text-slate-500">반품액 (반품률)</span><span class="font-bold text-rose-600">${fmtWon(m.returnAmt)} (${m.retAmtRate.toFixed(2)}%)</span></div>
              ${isYoyActive ? `<div class="flex justify-between py-1.5 border-b border-slate-200/80"><span class="text-slate-500">전년(${prevYear}) 순매출</span><span class="font-semibold text-indigo-700">${fmtWon(pm.netSales)} (${renderYoyBadgeHtml(m.netSales, pm.netSales, true)})</span></div>` : ''}
              <div class="flex justify-between py-1.5 border-b border-slate-200/80"><span class="text-slate-500">최다 매출 거래처</span><span class="font-semibold text-slate-800 truncate max-w-[175px]">${tc ? `${escapeHtml(tc.unified)} (${fmtManWon(tc.netSales)}원)` : '-'}</span></div>
              <div class="flex justify-between py-1.5 border-b border-slate-200/80"><span class="text-slate-500">주력 품목그룹</span><span class="font-semibold text-slate-800 truncate max-w-[175px]">${tg ? `${escapeHtml(tg.group)} (${tg.sharePct.toFixed(1)}%)` : '-'}</span></div>
              <div class="flex justify-between py-1.5"><span class="text-slate-500">주력 유통채널</span><span class="font-semibold text-violet-700 truncate max-w-[175px]">${tch ? `${escapeHtml(tch.channel)} (${tch.sharePct.toFixed(1)}%)` : '-'}</span></div>
            </div>
          </div>`;
      } else {
        side.classList.add('hidden');
      }

      renderDashboardTrend();

      // 2단 차트: 통합거래처 TOP 10
      const topC = clientsAll.slice(0, 10);
      const cDs = [{ seriesKey: 'currNet', label: '당기 순매출', data: topC.map(c => c.netSales), yoyPrevData: isYoyActive ? topC.map(c => c.prevNetSales) : null, backgroundColor: '#2563eb', borderRadius: 4, maxBarThickness: 22, hidden: !STATE.topClientVisibility.currNet }];
      if (isYoyActive) cDs.push({ seriesKey: 'prevNet', label: `전년(${prevYear}) 순매출`, data: topC.map(c => c.prevNetSales), backgroundColor: '#94a3b8', borderRadius: 4, maxBarThickness: 22, hidden: !STATE.topClientVisibility.prevNet });

      upsertChart('topClients', 'chartTopClients', {
        type: 'bar', data: { labels: topC.map(c => c.unified), datasets: cDs },
        options: {
          indexAxis: 'y', responsive: true, maintainAspectRatio: false,
          layout: { padding: { right: STATE.showBarLabels ? (isYoyActive ? 96 : 50) : 8 } },
          onClick: (_, el) => { if (el.length && topC[el[0].index]) { switchTab('clients'); openClientDetail(topC[el[0].index].unified); } },
          plugins: { barValueLabel: { enabled: STATE.showBarLabels }, legend: { position: 'top', labels: { font: { size: 11 } }, onClick: handleTopClientLegendClick }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtWon(c.parsed.x)}` } } },
          scales: { x: { beginAtZero: true, grace: '12%', ticks: { font: { size: 11 }, callback: fmtManWon } }, y: { ticks: { font: { size: 11 } } } }
        }
      });

      // 품목그룹별 매출 비중 도넛
      const grps = groupsAll.filter(g => g.netSales > 0);
      upsertChart('groupShare', 'chartGroupShare', {
        type: 'doughnut',
        data: { labels: grps.map(g => g.group), datasets: [{ data: grps.map(g => g.netSales), backgroundColor: grps.map(g => getProductGroupColor(g.group)), borderWidth: 2, borderColor: '#fff' }] },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: '56%',
          onClick: (_, el) => { if (el.length && grps[el[0].index]) { STATE.selectedGroup = grps[el[0].index].group; STATE.productRenderLimit = TABLE_PAGE_SIZE; switchTab('products'); } },
          plugins: { legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 11 } }, tooltip: { callbacks: { label: (c) => `${grps[c.dataIndex].group}: ${fmtWon(grps[c.dataIndex].netSales)} (${grps[c.dataIndex].sharePct.toFixed(1)}%)` } } }
        }
      });

      // 유통채널별 매출 비중 도넛 (클릭 시 해당 채널 전체 통합 드릴다운으로 이동)
      const chs = channelsAll.filter(c => c.netSales > 0);
      upsertChart('channelShare', 'chartChannelShare', {
        type: 'doughnut',
        data: { labels: chs.map(c => c.channel), datasets: [{ data: chs.map(c => c.netSales), backgroundColor: chs.map(c => getChannelColor(c.channel)), borderWidth: 2, borderColor: '#fff' }] },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: '56%',
          onClick: (_, el) => {
            if (el.length && chs[el[0].index]) {
              openChannelDrilldown(chs[el[0].index].channel, true);
            }
          },
          plugins: { legend: { position: 'bottom', labels: { font: { size: 11 }, boxWidth: 11 } }, tooltip: { callbacks: { label: (c) => `${chs[c.dataIndex].channel}: ${fmtWon(chs[c.dataIndex].netSales)} (${chs[c.dataIndex].sharePct.toFixed(1)}%)` } } }
        }
      });

      // 3단 BI: 월~일 요일별 순매출 출고 패턴 차트
      const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
      const weekdayLabels = ['월', '화', '수', '목', '금', '토', '일'];
      const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
      for (const r of curr) {
        if (!r.date) continue;
        const parts = r.date.split('-');
        if (parts.length !== 3) continue;
        const dow = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay();
        weekdayTotals[dow] += r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt;
      }
      upsertChart('weekdayPattern', 'chartWeekdayPattern', {
        type: 'bar',
        data: {
          labels: weekdayLabels,
          datasets: [{
            seriesKey: 'currNet', label: '요일별 순매출', data: weekdayOrder.map(d => weekdayTotals[d]),
            backgroundColor: weekdayOrder.map(d => (d === 0 || d === 6) ? 'rgba(148,163,184,0.75)' : 'rgba(37,99,235,0.88)'),
            borderRadius: 5, maxBarThickness: 36
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          layout: { padding: { top: STATE.showBarLabels ? 20 : 6 } },
          plugins: {
            barValueLabel: { enabled: STATE.showBarLabels },
            legend: { display: false },
            tooltip: { callbacks: { label: (c) => `${c.label}요일 순매출: ${fmtWon(c.parsed.y)}` } }
          },
          scales: {
            x: { ticks: { font: { size: 11, weight: 'bold' } } },
            y: { beginAtZero: true, grace: '16%', ticks: { font: { size: 11 }, callback: fmtManWon } }
          }
        }
      });

      // 이상 징후 & 핵심 변동 자동 브리핑 카드
      const anomalyBody = document.getElementById('dashAnomalyBody');
      if (!curr.length) {
        anomalyBody.innerHTML = `<p class="py-10 text-center text-xs text-slate-400">데이터를 업로드하면 자동 브리핑이 생성됩니다.</p>`;
      } else {
        let compCurrRows = [], compPrevRows = [], compLabel = '';
        if (isYoyActive) {
          compCurrRows = curr; compPrevRows = prev; compLabel = `전년(${prevYear}) 동기간 대비`;
        } else if (activeYms.length >= 1 && allYms.length >= 2) {
          const lastYm = activeYms[activeYms.length - 1], idx = allYms.indexOf(lastYm);
          if (idx > 0) {
            const pYm = allYms[idx - 1];
            compCurrRows = currentMonthRows;
            compPrevRows = previousMonthRows;
            compLabel = `전월(${pYm}) 대비 ${lastYm}`;
          }
        }

        const unionMap = new Map();
        for (const r of compCurrRows) {
          const u = r._unified || resolveUnifiedClient(r.rawClient);
          if (!unionMap.has(u)) unionMap.set(u, { unified: u, currNet: 0, prevNet: 0 });
          unionMap.get(u).currNet += r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt;
        }
        for (const r of compPrevRows) {
          const u = r._unified || resolveUnifiedClient(r.rawClient);
          if (!unionMap.has(u)) unionMap.set(u, { unified: u, currNet: 0, prevNet: 0 });
          unionMap.get(u).prevNet += r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt;
        }
        const compCurrClients = [...unionMap.values()].map(c => ({ ...c, yoyDiff: c.currNet - c.prevNet }));
        const risers = compCurrClients.filter(c => c.yoyDiff > 0).sort((a, b) => b.yoyDiff - a.yoyDiff).slice(0, 2);
        const fallers = compCurrClients.filter(c => c.yoyDiff < 0).sort((a, b) => a.yoyDiff - b.yoyDiff).slice(0, 2);

        const warnProds = reportProducts(data)
          .filter(p => p.isHighReturnWarn)
          .sort((a, b) => b.returnAmt - a.returnAmt)
          .slice(0, 3);

        document.getElementById('dashAnomalySubtitle').textContent = compLabel
          ? `${compLabel} 거래처 변동 TOP 2 및 A등급 고반품 주의 품목 탐지`
          : 'A등급 핵심 품목 중 반품률 10% 초과 주의 품목 자동 탐지';

        anomalyBody.innerHTML = `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
            <div data-briefing="rising" class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-bold text-emerald-900 flex items-center gap-1"><i data-lucide="trending-up" class="w-3.5 h-3.5 text-emerald-600"></i>매출 상승 주도 TOP 2</span>
                <span class="text-[10px] text-emerald-700">${compLabel || '-'}</span>
              </div>
              ${risers.length ? risers.map(c => `<div class="flex items-center justify-between bg-white rounded-lg border border-emerald-100"><span title="${escapeHtml(c.unified)}" class="font-bold text-slate-800 truncate">${escapeHtml(c.unified)}</span><span class="font-extrabold text-emerald-600 shrink-0">+${fmtManWon(c.yoyDiff)}원</span></div>`).join('') : `<p class="text-[11px] text-slate-400 py-2">비교 기간 상승 거래처 없음</p>`}
            </div>
            <div data-briefing="falling" class="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-bold text-rose-900 flex items-center gap-1"><i data-lucide="trending-down" class="w-3.5 h-3.5 text-rose-600"></i>매출 하락 주의 TOP 2</span>
                <span class="text-[10px] text-rose-700">${compLabel || '-'}</span>
              </div>
              ${fallers.length ? fallers.map(c => `<div class="flex items-center justify-between bg-white rounded-lg border border-rose-100"><span title="${escapeHtml(c.unified)}" class="font-bold text-slate-800 truncate">${escapeHtml(c.unified)}</span><span class="font-extrabold text-rose-600 shrink-0">${fmtManWon(c.yoyDiff)}원</span></div>`).join('') : `<p class="text-[11px] text-slate-400 py-2">비교 기간 하락 거래처 없음</p>`}
            </div>
          </div>
          <div data-briefing="returns" class="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1.5 tabular-nums">
            <div class="flex items-center justify-between">
              <span class="font-bold text-amber-950 flex items-center gap-1.5"><i data-lucide="shield-alert" class="w-3.5 h-3.5 text-amber-600"></i>A등급 핵심 품목 중 반품률 10% 초과 주의 (${warnProds.length}건)</span>
              <span class="text-[10px] text-amber-700">파레토 상위 70% 품목 기준</span>
            </div>
            ${warnProds.length ? warnProds.map(p => `<div class="flex items-center justify-between gap-2 bg-white rounded-lg border border-amber-100"><button type="button" title="${escapeHtml(p.name)}" data-code="${escapeHtml(p.code)}" class="open-product-modal font-bold text-slate-800 hover:text-blue-700 hover:underline truncate text-left">${escapeHtml(p.name)}</button><span class="shrink-0 font-bold text-rose-600">반품률 ${p.retAmtRate.toFixed(1)}% <span class="text-slate-400 font-normal">(${fmtManWon(p.returnAmt)}원)</span></span></div>`).join('') : `<p class="text-[11px] text-emerald-700 font-medium py-1">현재 A등급 핵심 품목 중 반품률 10% 초과 이상 품목이 없습니다.</p>`}
          </div>`;
      }
    }

    /* ===== [SEC-07] 거래처별 테이블 (분할 렌더링) 및 다중/단일 드릴다운 렌더링 ===== */
    