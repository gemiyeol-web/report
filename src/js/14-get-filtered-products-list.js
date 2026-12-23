function getFilteredProductsList() {
      let list = reportProducts(getFilteredDatasets(), STATE.selectedGroup);
      const kw = (document.getElementById('productSearchInput').value || '').trim().toLowerCase();
      if (STATE.selectedAbcFilter !== 'ALL') list = list.filter(p => p.abcGrade === STATE.selectedAbcFilter);
      if (STATE.highReturnOnly) list = list.filter(p => p.isHighReturnWarn || p.retAmtRate >= HIGH_RETURN_THRESHOLD || p.retQtyRate >= HIGH_RETURN_THRESHOLD);
      if (STATE.newProductOnly) list = list.filter(p => p.isNew);
      if (kw) list = list.filter(p => p.name.toLowerCase().includes(kw) || p.code.toLowerCase().includes(kw));
      return attachCumulativeShare(sortListByColumn(list, STATE.productSort));
    }

    /* ===== [SEC-09] 개별 제품 상세 모달 & 차트 확대 팝업 ===== */
    function openProductDetailModal(code) {
      STATE.modalProductCode = code;
      const { curr, prev, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      const multi = code instanceof Set;
      const pC = productScope(curr,code), pP = productScope(prev,code);
      if (!pC.length) return;
      const s = pC[0], m = calcMetrics(pC), pm = calcMetrics(pP);
      for (const id of ['pmAbcBadge','pmGroupBadge','pmCodeBadge','pmNewBadge','pmWarnBadge']) productNode(id).hidden = multi;
      showPickedBreakdown(multi ? code : null, getFilteredDatasets());
      if (multi) {
        productNode('pmTitle').textContent = pickedTitle(code);
      } else {
        const abcInfo = computeProductAbcMap(curr).get(code) || { grade: 'C' };
      document.getElementById('pmAbcBadge').textContent = `${abcInfo.grade}등급 (파레토)`;
      document.getElementById('pmGroupBadge').textContent = s.group;
      document.getElementById('pmCodeBadge').textContent = s.code;
      document.getElementById('pmNewBadge').classList.toggle('hidden', !(isYoyActive && pm.grossSales === 0 && pm.returnAmt === 0));
      document.getElementById('pmWarnBadge').classList.toggle('hidden', !(abcInfo.grade === 'A' && (m.retAmtRate > ABC_A_WARN_RETURN_THRESHOLD || m.retQtyRate > ABC_A_WARN_RETURN_THRESHOLD)));
      document.getElementById('pmTitle').textContent = s.name;
      }
      renderStandardKpiRow('pmKpiRow', m, pm, prevYear, isYoyActive, 'blue');

      const pTs = buildTimeSeries(pC, pP, activeYms, isYoyActive);
      document.getElementById('pmChartTitle').textContent = pTs.granularity === 'day' ? `${formatActiveYmsLabel(activeYms)} 일별 순매출 추이` : '선택 기간 월별 순매출 추이';
      renderHtmlLegendButtons('pmHtmlLegendBar', prevYear, isYoyActive, false);
      renderTrendChartInstance('productModalTrend', 'chartProductModalTrend', pTs, { prevYear, isYoyActive, isRet: false, barCap: 36, fontSize: 11 });

      const pmClients = sortListByColumn(aggregateByClient(pC, pP), STATE.pmClientSort);
      updateSortHeaderIndicators('pmClient', STATE.pmClientSort);
      document.getElementById('pmClientsTbody').innerHTML = pmClients.map(c => `<tr><td class="py-2 px-2.5 font-semibold">${escapeHtml(c.unified)}</td><td class="py-2 px-2 text-right">${fmtNum(c.normQty)}</td><td class="py-2 px-2 text-right text-rose-600">${fmtNum(c.returnQty)}</td><td class="py-2 px-2 text-right font-bold">${fmtNum(c.netSales)}</td><td class="yoy-col ${isYoyActive ? '' : 'hidden'} py-2 px-2 text-right">${renderYoyBadgeHtml(c.netSales, c.prevNetSales, isYoyActive)}</td><td class="py-2 px-2.5 text-right ${c.retAmtRate >= HIGH_RETURN_THRESHOLD ? 'text-rose-600 font-bold' : ''}">${c.retAmtRate.toFixed(1)}%</td></tr>`).join('');

      document.getElementById('pmReturnReasonsSummary').innerHTML = buildReturnReasonBadgesHtml(pC);
      const rets = pC.filter(r => r.isReturn).slice(0, 30);
      document.getElementById('pmReturnReasonsList').innerHTML = !rets.length ? `<p class="py-6 text-center text-slate-400">반품 건이 없습니다.</p>`
        : rets.map(r => `<div class="p-2.5 rounded-lg bg-rose-50/50 border border-rose-100"><div class="flex justify-between text-[11px] text-slate-500"><span>${r.date} · <strong>${escapeHtml(r._unified || resolveUnifiedClient(r.rawClient))}</strong></span><span class="text-rose-600 font-bold">${fmtNum(r.qty)}개 / ${fmtWon(r.supplyAmt)}</span></div>${multi ? `<div class="mt-1 font-semibold">${escapeHtml(r.name)} · ${escapeHtml(r.code)}</div>` : ""}<p class="text-slate-700 mt-1">${escapeHtml(r.note || '(비고 사유 없음)')}</p></div>`).join('');

      const modal = document.getElementById('productDetailModal');
      modal.classList.remove('hidden'); refreshIcons(modal);
    }

    function openExpandedChartModal(scope) {
      STATE.expandedChartScope = scope;
      const modal = document.getElementById('chartExpandModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      renderExpandedChartModal();
      refreshIcons(modal);
    }

    function renderExpandedChartModal() {
      const scope = STATE.expandedChartScope, modal = document.getElementById('chartExpandModal');
      if (!scope || !modal || modal.classList.contains('hidden')) return;

      const { curr, prev, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      let targetCurr = curr, targetPrev = prev, chartTitle = '종합 순매출·실적 추이';
      const isRet = scope === 'dashboard' && STATE.trendLineMode === 'ret';

      if (scope === 'client') {
        const detail = getClientDetailFilteredData();
        if (detail) { targetCurr = detail.fC; targetPrev = detail.fP; chartTitle = `${detail.label} 순매출·실적 추이`; }
      } else if (scope === 'group' && STATE.selectedGroup !== 'ALL') {
        targetCurr = curr.filter(r => r.group === STATE.selectedGroup);
        targetPrev = prev.filter(r => r.group === STATE.selectedGroup);
        chartTitle = `[${STATE.selectedGroup}] 품목그룹 순매출·실적 추이`;
      } else if (scope === 'product' && STATE.modalProductCode) {
        targetCurr = productScope(curr,STATE.modalProductCode);
        targetPrev = productScope(prev,STATE.modalProductCode);
        chartTitle = STATE.modalProductCode instanceof Set ? pickedTitle(STATE.modalProductCode)+' 순매출 추이' : '['+(targetCurr[0]?.name || STATE.modalProductCode)+'] 제품 순매출·실적 추이';
      }

      const ts = buildTimeSeries(targetCurr, targetPrev, activeYms, isYoyActive);
      document.getElementById('expandChartTitle').textContent = `${chartTitle} (${formatActiveYmsLabel(activeYms)} · ${ts.granularity === 'day' ? '일별 보기' : '월별 보기'})`;
      document.getElementById('btnExpandToggleBarLabels').className = `btn-std ${STATE.showBarLabels ? 'btn-emerald' : 'btn-secondary'} !h-8 !px-2.5 !text-xs`;
      document.getElementById('btnExpandToggleBarLabelsText').textContent = `금액 라벨: ${STATE.showBarLabels ? 'ON' : 'OFF'}`;
      document.getElementById('btnExpandToggleYoy').className = `btn-std ${STATE.compareYoy ? 'btn-indigo' : 'btn-secondary'} !h-8 !px-2.5 !text-xs`;
      document.getElementById('btnExpandToggleYoyLabel').textContent = `전년도 비교: ${STATE.compareYoy ? 'ON' : 'OFF'}`;

      renderHtmlLegendButtons('expandChartLegendBar', prevYear, isYoyActive, isRet);
      renderTrendChartInstance('expandedChart', 'canvasExpandedChart', ts, { prevYear, isYoyActive, isRet, barCap: 48, fontSize: 12 });
    }

    /* ===== [SEC-10] 유통채널·목표매출·별칭 규칙·JSON 백업 설정 모달 관리 ===== */
    function loadSettingsFromStorage() {
      try { const c = JSON.parse(localStorage.getItem(STORAGE_KEY_CHANNELS)); STATE.channels = Array.isArray(c) && c.length ? c : [...DEFAULT_CHANNELS]; if (!STATE.channels.includes('기타')) STATE.channels.push('기타'); } catch { STATE.channels = [...DEFAULT_CHANNELS]; }
      try { const col = JSON.parse(localStorage.getItem(STORAGE_KEY_CHANNEL_COLORS)); STATE.channelColors = { ...DEFAULT_CHANNEL_COLORS, ...(col && typeof col === 'object' ? col : {}) }; } catch { STATE.channelColors = { ...DEFAULT_CHANNEL_COLORS }; }
      STATE.channels.forEach((ch, i) => { if (!STATE.channelColors[ch]) STATE.channelColors[ch] = DEFAULT_CHANNEL_COLORS[ch] || CHANNEL_PALETTE_PRESETS[i % CHANNEL_PALETTE_PRESETS.length]; });
      try { const r = JSON.parse(localStorage.getItem(STORAGE_KEY_ALIASES)); STATE.aliasRules = (Array.isArray(r) ? r : [...DEFAULT_ALIAS_PRESETS]).map(x => ({ ...x, channel: STATE.channels.includes(x.channel) ? x.channel : '기타' })); } catch { STATE.aliasRules = [...DEFAULT_ALIAS_PRESETS]; }
      try {
        const tg = JSON.parse(localStorage.getItem(STORAGE_KEY_TARGET_GROUPS));
        if (Array.isArray(tg) && tg.length) {
          STATE.targetGroupConfigs = tg.map((item, i) => ({
            id: item.id || `tg_${i}_${Date.now()}`,
            name: String(item.name || '').trim() || `그룹${i + 1}`,
            rawGroups: Array.isArray(item.rawGroups) ? item.rawGroups.map(s => String(s || '').trim()).filter(Boolean) : [],
            isFallback: !!item.isFallback
          }));
          if (!STATE.targetGroupConfigs.some(c => c.isFallback)) STATE.targetGroupConfigs[STATE.targetGroupConfigs.length - 1].isFallback = true;
          const curNames = STATE.targetGroupConfigs.map(c => c.name);
          if (curNames.length === 4 && curNames[0] === '베이커리' && curNames[3] === '보이러') {
            const beurerCfg = STATE.targetGroupConfigs.pop();
            STATE.targetGroupConfigs.unshift(beurerCfg);
            localStorage.setItem(STORAGE_KEY_TARGET_GROUPS, JSON.stringify(STATE.targetGroupConfigs));
          }
        } else {
          STATE.targetGroupConfigs = JSON.parse(JSON.stringify(DEFAULT_TARGET_GROUP_CONFIGS));
        }
      } catch {
        STATE.targetGroupConfigs = JSON.parse(JSON.stringify(DEFAULT_TARGET_GROUP_CONFIGS));
      }
      try {
        const gCol = JSON.parse(localStorage.getItem(STORAGE_KEY_GROUP_COLORS));
        STATE.groupColors = { ...DEFAULT_GROUP_COLORS, ...(gCol && typeof gCol === 'object' ? gCol : {}) };
      } catch {
        STATE.groupColors = { ...DEFAULT_GROUP_COLORS };
      }
      STATE.targetGroupConfigs.forEach((cfg, i) => {
        if (!STATE.groupColors[cfg.name]) {
          STATE.groupColors[cfg.name] = DEFAULT_GROUP_COLORS[cfg.name] || GROUP_DISTINCT_COLORS[i % GROUP_DISTINCT_COLORS.length];
        }
      });
      try { const g = JSON.parse(localStorage.getItem(STORAGE_KEY_GOALS)); STATE.monthlyGoals = g && typeof g === 'object' ? g : {}; } catch { STATE.monthlyGoals = {}; }
      try { const f = JSON.parse(localStorage.getItem(STORAGE_KEY_FORECASTS)); STATE.forecastItems = Array.isArray(f) ? f : []; } catch { STATE.forecastItems = []; }
    }

    function saveGroupColorsToStorage() {
      localStorage.setItem(STORAGE_KEY_GROUP_COLORS, JSON.stringify(STATE.groupColors));
      renderTargetGroupEditor();
      const targetYr = document.getElementById('selectGoalYear')?.value;
      if (targetYr && !document.getElementById('modalSettingsGoal')?.classList.contains('hidden')) {
        renderGoalMonthsGrid(targetYr);
      }
      refreshAllViews();
    }

    