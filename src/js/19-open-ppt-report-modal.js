function openPptReportModal(scope = 'all', target = '', rawAcc = 'ALL', clientGroup = 'ALL') {
      const { curr, periodCarryOnly, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      if (!curr.length && !periodCarryOnly.length) return;
      STATE.pptClientGroupFilter = scope === 'client' ? (clientGroup || 'ALL') : 'ALL';
      document.getElementById('pptScopeType').value = scope;
      populatePptScopeTargets(scope, target, rawAcc);
      document.getElementById('pptActivePeriodText').textContent = formatActiveYmsLabel(activeYms);
      document.getElementById('pptYoyNote').textContent = isYoyActive ? `전년(${prevYear}) 동기간 비교 포함` : '';
      document.getElementById('chkPptSeriesCurrNet').checked = STATE.seriesVisibility.currNet;
      document.getElementById('chkPptSeriesNormQty').checked = STATE.seriesVisibility.normQty;
      document.getElementById('chkPptSeriesPrevNet').checked = isYoyActive && STATE.seriesVisibility.prevNet;
      document.getElementById('chkPptSeriesPrevNet').disabled = !isYoyActive;
      document.getElementById('chkPptSeriesGross').checked = STATE.seriesVisibility.grossSales;
      document.getElementById('chkPptSeriesRet').checked = STATE.seriesVisibility.returnAmt;
      document.getElementById('chkPptShowBarLabels').checked = STATE.showBarLabels;
      const modal = document.getElementById('pptReportModal');
      modal.classList.remove('hidden'); refreshIcons(modal);
    }

    function populatePptScopeTargets(scope, preset = '', rawAcc = 'ALL') {
      const { periodCarryOnly, periodPrevCarry, isYoyActive } = getFilteredDatasets();
      const wrap = document.getElementById('pptScopeTargetWrap'), tSel = document.getElementById('pptScopeTargetSelect'), rSel = document.getElementById('pptScopeRawAccountSelect');
      rSel.innerHTML = `<option value="ALL">전체 통합</option>`; rSel.value = 'ALL'; rSel.classList.add('hidden');
      if (scope === 'all') { wrap.classList.add('hidden'); return; }
      wrap.classList.remove('hidden');
      if (scope === 'client') {
        const multiOpt = STATE.selectedGlobalClients.length > 1 ? `<option value="__FILTERED__">현재 선택된 거래처 합산 (${STATE.selectedGlobalClients.length}개사)</option>` : '';
        tSel.innerHTML = multiOpt + aggregateByClient(periodCarryOnly, periodPrevCarry).map(c => `<option value="${escapeHtml(c.unified)}">${escapeHtml(c.unified)} (순매출 ${fmtManWon(c.netSales)}원)</option>`).join('');
        if (preset && [...tSel.options].some(o => o.value === preset)) tSel.value = preset;
        updatePptClientRawAccounts(tSel.value, rawAcc);
      } else if (scope === 'group') {
        tSel.innerHTML = aggregateByGroup(periodCarryOnly, periodPrevCarry).map(g => `<option value="${escapeHtml(g.group)}">${escapeHtml(g.group)} (순매출 ${fmtManWon(g.netSales)}원)</option>`).join('');
        if (preset && [...tSel.options].some(o => o.value === preset)) tSel.value = preset;
      } else if (scope === 'product') {
        tSel.innerHTML = aggregateByProduct(periodCarryOnly, periodPrevCarry, isYoyActive).map(p => `<option value="${escapeHtml(p.code)}">[${escapeHtml(p.code)}] ${escapeHtml(p.name)}</option>`).join('');
        if (preset && [...tSel.options].some(o => o.value === preset)) tSel.value = preset;
        if (preset instanceof Set) {
          const multi = new Option(pickedTitle(preset), '', true, true);
          multi.productCodes = preset;
          tSel.prepend(multi);
          tSel.selectedIndex = 0;
        }
      }
    }

    function updatePptClientRawAccounts(u, presetRaw = 'ALL') {
      const { periodCarryOnly, periodPrevCarry } = getFilteredDatasets();
      const rSel = document.getElementById('pptScopeRawAccountSelect');
      if (!u || u === '__FILTERED__') { rSel.innerHTML = `<option value="ALL">전체 통합</option>`; rSel.value = 'ALL'; rSel.classList.add('hidden'); return; }
      const raws = [...new Set([...periodCarryOnly.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === u).map(r => r.rawClient), ...periodPrevCarry.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === u).map(r => r.rawClient)])].sort();
      if (raws.length > 1) {
        rSel.classList.remove('hidden');
        rSel.innerHTML = `<option value="ALL">전체 통합 (${raws.length}개 계정)</option>` + raws.map(r => `<option value="${escapeHtml(r)}">개별 계정: ${escapeHtml(r)}</option>`).join('');
        rSel.value = [...rSel.options].some(o => o.value === presetRaw) ? presetRaw : 'ALL';
      } else { rSel.innerHTML = `<option value="ALL">전체 통합</option>`; rSel.value = 'ALL'; rSel.classList.add('hidden'); }
    }

    function renderHiDpiChartImage({ widthIn, heightIn, chartKey, configBuilder }) {
      const scale = 1.6;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(widthIn * 100 * scale);
      canvas.height = Math.round(heightIn * 100 * scale);
      const whiteBackground = {
        id: 'pptWhiteBg',
        beforeDraw({ ctx, width, height }) {
          ctx.save();
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      };
      const config = configBuilder(scale);
      config.plugins = [...(config.plugins || []), whiteBackground];
      config.options = {
        ...config.options, animation: false, responsive: false, devicePixelRatio: 1, events: [],
        color: '#334155', borderColor: 'rgba(148,163,184,.22)'
      };
      if (chartKey) window.deskChartStyle?.(chartKey, config, { scale, exportMode: true });
      let chart;
      try {
        chart = new Chart(canvas, config);
        return canvas.toDataURL('image/png');
      } finally {
        (chart || Chart.getChart(canvas))?.destroy();
        canvas.width = canvas.height = 0;
      }
    }

    const truncateLabel = (s, n = 26) => String(s || '').length > n ? String(s).slice(0, n - 1) + '…' : String(s);
    const chunkArray = (arr, sz) => { const res = []; for (let i = 0; i < arr.length; i += sz) res.push(arr.slice(i, i + sz)); return res; };

    async function generateCustomPptReport() {
      const btn = document.getElementById('btnGeneratePpt'), orig = btn.innerHTML;
      btn.disabled = true; btn.innerHTML = `<span>차트를 포함한 PPT 생성 중...</span>`;
      try {
        await ensurePptxGen();
        const { curr, prev, periodCarryOnly, periodPrevCarry, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
        const scope = document.getElementById('pptScopeType').value, target = document.getElementById('pptScopeTargetSelect').value, rawVal = document.getElementById('pptScopeRawAccountSelect').value || 'ALL';
        const vis = { currNet: document.getElementById('chkPptSeriesCurrNet').checked, normQty: document.getElementById('chkPptSeriesNormQty').checked, prevNet: document.getElementById('chkPptSeriesPrevNet').checked, grossSales: document.getElementById('chkPptSeriesGross').checked, returnAmt: document.getElementById('chkPptSeriesRet').checked };
        const showLbl = document.getElementById('chkPptShowBarLabels').checked;

        let sC = curr, sP = prev, title = '잘넷 종합 매출 실적 보고서 (VAT별도)';
        if (scope === 'client' && target) {
          if (target === '__FILTERED__' && STATE.selectedGlobalClients.length > 1) {
            const set = new Set(STATE.selectedGlobalClients);
            sC = periodCarryOnly.filter(r => set.has(r._unified || resolveUnifiedClient(r.rawClient)));
            sP = periodPrevCarry.filter(r => set.has(r._unified || resolveUnifiedClient(r.rawClient)));
            title = `거래처 실적 분석 보고서 - ${STATE.selectedGlobalClients.length <= 3 ? STATE.selectedGlobalClients.join(', ') : `${STATE.selectedGlobalClients[0]} 외 ${STATE.selectedGlobalClients.length - 1}개사`} (합산)`;
          } else {
            sC = periodCarryOnly.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === target && (rawVal === 'ALL' || r.rawClient === rawVal));
            sP = periodPrevCarry.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === target && (rawVal === 'ALL' || r.rawClient === rawVal));
            title = rawVal === 'ALL' ? `거래처 실적 분석 보고서 - ${target}` : `거래처 실적 분석 보고서 - ${target} (${rawVal})`;
          }
          if (STATE.pptClientGroupFilter && STATE.pptClientGroupFilter !== 'ALL') {
            sC = sC.filter(r => r.group === STATE.pptClientGroupFilter); sP = sP.filter(r => r.group === STATE.pptClientGroupFilter);
            title += ` [${STATE.pptClientGroupFilter}]`;
          }
        } else if (scope === 'group' && target) { sC = periodCarryOnly.filter(r => r.group === target); sP = periodPrevCarry.filter(r => r.group === target); title = `품목그룹 실적 분석 보고서 - ${target}`; }
      else if (scope === 'product' && document.getElementById('pptScopeTargetSelect').selectedOptions[0]?.productCodes) {
        const codes = document.getElementById('pptScopeTargetSelect').selectedOptions[0].productCodes;
        sC = productScope(periodCarryOnly,codes);
        sP = productScope(periodPrevCarry,codes);
        title = pickedTitle(codes) + ' 실적 보고서';
      }
        else if (scope === 'product' && target) { sC = periodCarryOnly.filter(r => r.code === target); sP = periodPrevCarry.filter(r => r.code === target); title = `제품 상세 실적 보고서 - ${truncateLabel(sC[0]?.name || target, 28)}`; }
        if (!sC.length) { showToast('선택 조건에 해당하는 데이터가 없습니다.', 'error'); return; }

        const pptx = new PptxGenJS(); pptx.layout = 'LAYOUT_16x9';
        const periodLbl = formatActiveYmsLabel(activeYms), m = calcMetrics(sC), pm = calcMetrics(sP);
        const yoyTxt = (c, p) => !isYoyActive ? '-' : (p === 0 ? (c > 0 ? 'NEW' : '0.0%') : `${c >= p ? '+' : ''}${(((c-p)/Math.abs(p))*100).toFixed(1)}%`);
        const fcSumInScope = sC.filter(r => r.isForecast).reduce((s, r) => s + r.supplyAmt, 0);
        const fcSubNote = fcSumInScope > 0 ? `   |   ※ 예상매출 +${fmtManWon(fcSumInScope)}원 포함` : '';

        if (document.getElementById('chkPptCover').checked) {
          const sCov = pptx.addSlide(); sCov.background = { color: '0F172A' };
          sCov.addShape(pptx.ShapeType.rect, { x: 0.6, y: 0.75, w: 1.2, h: 0.08, fill: { color: '3B82F6' } });
          sCov.addText('JALNET ERP SALES ANALYTICS REPORT', { x: 0.6, y: 0.95, w: 8.8, h: 0.3, fontSize: 11, bold: true, color: '93C5FD' });
          sCov.addText(title, { x: 0.6, y: 1.35, w: 8.8, h: 0.95, fontSize: 26, bold: true, color: 'FFFFFF' });
          sCov.addText(`분석 기간: ${periodLbl}   |   데이터 기준일: ${STATE.latestShipDate || '-'}   |   금액 기준: 공급가(VAT별도)${fcSubNote}`, { x: 0.6, y: 2.4, w: 8.8, h: 0.35, fontSize: 10.5, color: 'CBD5E1' });
          const topC = aggregateByClient(sC, sP)[0], topG = aggregateByGroup(sC, sP)[0];
          const briefLines = [
            `• 순매출(VAT별도): ${fmtWon(m.netSales)}${isYoyActive ? ` (전년 동기간 대비 ${yoyTxt(m.netSales, pm.netSales)})` : ''}${fcSumInScope > 0 ? ` [마감 예상매출 ${fmtWon(fcSumInScope)} 포함]` : ''}`,
            `• 총출고매출 ${fmtWon(m.grossSales)} / 반품액 ${fmtWon(m.returnAmt)} (금액반품률 ${m.retAmtRate.toFixed(2)}%)`,
            ...(topC ? [`• 최대 매출 거래처: ${topC.unified} (${fmtWon(topC.netSales)}, 비중 ${topC.sharePct.toFixed(1)}%)`] : []),
            ...(topG && scope !== 'group' ? [`• 주력 품목그룹: ${topG.group} (${fmtWon(topG.netSales)}, 비중 ${topG.sharePct.toFixed(1)}%)`] : [])
          ];
          sCov.addShape(pptx.ShapeType.rect, { x: 0.6, y: 3.05, w: 8.8, h: 1.85, fill: { color: '1E293B' }, line: { color: '334155', width: 1 } });
          sCov.addText('EXECUTIVE SUMMARY', { x: 0.85, y: 3.2, w: 8.3, h: 0.28, fontSize: 10, bold: true, color: '60A5FA' });
          sCov.addText(briefLines.join('\n'), { x: 0.85, y: 3.52, w: 8.3, h: 1.25, fontSize: 11, color: 'F1F5F9', lineSpacingMultiple: 1.3 });
        }

        if (document.getElementById('chkPptKpi').checked) {
          const s1 = pptx.addSlide();
          s1.addText(title, { x: 0.4, y: 0.28, w: 9.2, h: 0.4, fontSize: 16, bold: true, color: '0F172A' });
          s1.addText(`분석 기간: ${periodLbl}  |  기준일: ${STATE.latestShipDate || '-'}  |  공급가(VAT별도)${fcSubNote}`, { x: 0.4, y: 0.68, w: 9.2, h: 0.25, fontSize: 9.5, color: '475569' });
          [
            { f: true, t: '순매출 (VAT별도)', v: fmtWon(m.netSales), s: isYoyActive ? `전년비 ${yoyTxt(m.netSales, pm.netSales)}` : `순판매 ${fmtNum(m.netQty)}개`, c: '2563EB' },
            { t: '총출고매출 (VAT별도)', v: fmtWon(m.grossSales), s: isYoyActive ? `전년비 ${yoyTxt(m.grossSales, pm.grossSales)}` : `정상 ${fmtNum(m.normQty)}개`, c: '4F46E5' },
            { t: '반품액 (VAT별도)', v: fmtWon(m.returnAmt), s: isYoyActive ? `전년비 ${yoyTxt(m.returnAmt, pm.returnAmt)}` : `반품 ${fmtNum(m.returnQty)}개`, c: 'E11D48' },
            { t: '금액 / 수량 반품률', v: `${m.retAmtRate.toFixed(2)}% / ${m.retQtyRate.toFixed(2)}%`, s: isYoyActive ? `전년 금액반품률 ${pm.retAmtRate.toFixed(2)}%` : '공급가 / 수량 기준', c: 'D97706' }
          ].forEach((c, i) => {
            const x = 0.4 + i * 2.34;
            s1.addShape(pptx.ShapeType.rect, { x, y: 1.08, w: 2.18, h: 1.35, fill: { color: c.f ? 'EFF6FF' : 'F8FAFC' }, line: { color: c.f ? '3B82F6' : 'CBD5E1', width: c.f ? 1.2 : 0.8 } });
            s1.addShape(pptx.ShapeType.rect, { x, y: 1.08, w: 2.18, h: 0.06, fill: { color: c.c } });
            s1.addText(c.t, { x: x + 0.1, y: 1.2, w: 1.98, h: 0.25, fontSize: 9.5, bold: true, color: c.f ? '1D4ED8' : '475569' });
            s1.addText(c.v, { x: x + 0.1, y: 1.5, w: 1.98, h: 0.4, fontSize: 12, bold: true, color: '0F172A' });
            s1.addText(c.s, { x: x + 0.1, y: 1.98, w: 1.98, h: 0.3, fontSize: 8.5, color: '64748B' });
          });

          const tRows = [
            [{ text: '구분', options: { bold: true, fill: '1E293B', color: 'FFFFFF' } }, { text: '순매출(VAT별도)', options: { bold: true, fill: '1D4ED8', color: 'FFFFFF', align: 'right' } }, { text: '총출고매출', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '반품액', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '순판매수량', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '금액반품률', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }],
            [`당기 (${periodLbl})`, { text: fmtWon(m.netSales), options: { align: 'right', bold: true } }, { text: fmtWon(m.grossSales), options: { align: 'right' } }, { text: fmtWon(m.returnAmt), options: { align: 'right' } }, { text: `${fmtNum(m.netQty)}개`, options: { align: 'right' } }, { text: fmtPct(m.retAmtRate), options: { align: 'right' } }]
          ];
          if (isYoyActive) tRows.push([`전기 (${prevYear} 동기간)`, { text: fmtWon(pm.netSales), options: { align: 'right' } }, { text: fmtWon(pm.grossSales), options: { align: 'right' } }, { text: fmtWon(pm.returnAmt), options: { align: 'right' } }, { text: `${fmtNum(pm.netQty)}개`, options: { align: 'right' } }, { text: fmtPct(pm.retAmtRate), options: { align: 'right' } }]);
          s1.addTable(tRows, { x: 0.4, y: 2.65, w: 9.2, colW: [2.1, 1.55, 1.55, 1.4, 1.3, 1.3], fontSize: 9, margin: [3,5,3,5], border: { color: 'CBD5E1', pt: 0.5 } });

          if (scope === 'all') {
            const targetYmsForGoals = resolveGoalTargetYms(activeYms);
            const scopedGoalStats = buildScopedPeriodGoalStats(targetYmsForGoals, sC, 'ALL');
            const pptGoals = scopedGoalStats.months.filter(x => x.hasGoal);

            if (pptGoals.length > 0) {
              const totGoal = scopedGoalStats.grand.goal;
              const totActInGoals = scopedGoalStats.grand.act;
              const totPct = scopedGoalStats.grand.rate;
              const totDiff = scopedGoalStats.grand.diff;

              if (pptGoals.length <= (isYoyActive ? 2 : 3)) {
                const gHdr = [{ text: '목표 설정 연월', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } }, { text: '목표 매출(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }, { text: '순매출 실적', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }, { text: '달성률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }, { text: '목표 대비 차액', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }];
                const gBody = pptGoals.map(g => {
                  return [{ text: g.ym, options: { align: 'center', bold: true } }, { text: fmtWon(g.goal), options: { align: 'right' } }, { text: fmtWon(g.act), options: { align: 'right', bold: true } }, { text: `${g.rate.toFixed(1)}%`, options: { align: 'right', bold: true, color: g.rate >= 100 ? '059669' : '1D4ED8' } }, { text: `${g.diff >= 0 ? '+' : ''}${fmtWon(g.diff)}`, options: { align: 'right', color: g.diff >= 0 ? '059669' : 'DC2626' } }];
                });
                if (pptGoals.length > 1) {
                  gBody.push([
                    { text: '선택기간 합계', options: { align: 'center', bold: true, fill: 'ECFDF5' } },
                    { text: fmtWon(totGoal), options: { align: 'right', bold: true, fill: 'ECFDF5' } },
                    { text: fmtWon(totActInGoals), options: { align: 'right', bold: true, fill: 'ECFDF5' } },
                    { text: `${totPct.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'ECFDF5', color: totPct >= 100 ? '059669' : '1D4ED8' } },
                    { text: `${totDiff >= 0 ? '+' : ''}${fmtWon(totDiff)}`, options: { align: 'right', bold: true, fill: 'ECFDF5', color: totDiff >= 0 ? '059669' : 'DC2626' } }
                  ]);
                }
                s1.addTable([gHdr, ...gBody], { x: 0.4, y: 3.68, w: 9.2, colW: [1.5, 2.0, 2.0, 1.3, 2.4], fontSize: 8.5, margin: [2.5,4,2.5,4], border: { color: 'CBD5E1', pt: 0.5 } });
              } else {
                const sumHdr = [
                  { text: `선택 기간 목표 달성 요약 (${pptGoals.length}개월 기준)`, options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } },
                  { text: '목표 매출 합계', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '순매출 실적 합계', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '선택기간 달성률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '목표 대비 차액', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }
                ];
                const sumRow = [
                  { text: `${pptGoals[0].ym} ~ ${pptGoals[pptGoals.length - 1].ym}`, options: { align: 'center', bold: true } },
                  { text: fmtWon(totGoal), options: { align: 'right', bold: true } },
                  { text: fmtWon(totActInGoals), options: { align: 'right', bold: true } },
                  { text: `${totPct.toFixed(1)}%`, options: { align: 'right', bold: true, color: totPct >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${totDiff >= 0 ? '+' : ''}${fmtWon(totDiff)}`, options: { align: 'right', bold: true, color: totDiff >= 0 ? '059669' : 'DC2626' } }
                ];
                s1.addTable([sumHdr, sumRow], { x: 0.4, y: 3.85, w: 9.2, colW: [2.2, 1.85, 1.85, 1.25, 2.05], fontSize: 8.5, margin: [3,4,3,4], border: { color: 'CBD5E1', pt: 0.5 } });

                /* ZALNET_V82_YEARLY_GOAL_SLIDE_START */
                /* 월별 목표 달성 상세 슬라이드 (분기 소계 포함 · 연도별 1슬라이드 고정) */
                const gFullHdr = [
                  { text: '대상 구분', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } },
                  { text: '목표 매출(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '순매출 실적(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '달성률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '목표 대비 차액', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '달성 상태', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } }
                ];
                const goalYearsOrder = [...new Set(pptGoals.map(g => g.year))].sort();
                goalYearsOrder.forEach((yr) => {
                  const yearGoals = pptGoals.filter(g => g.year === yr);
                  if (!yearGoals.length) return;

                  const gYearRows = [];
                  yearGoals.forEach((g, idx) => {
                    const statusTxt = g.act === 0 ? '진행 예정' : (g.rate >= 100 ? '목표 달성' : (g.rate >= 80 ? '순항' : '주의'));
                    const statusCol = g.act === 0 ? '64748B' : (g.rate >= 100 ? '059669' : (g.rate >= 80 ? '1D4ED8' : 'D97706'));
                    gYearRows.push([
                      { text: g.ym, options: { align: 'center', bold: true } },
                      { text: fmtWon(g.goal), options: { align: 'right' } },
                      { text: fmtWon(g.act), options: { align: 'right', bold: true } },
                      { text: `${g.rate.toFixed(1)}%`, options: { align: 'right', bold: true, color: statusCol } },
                      { text: `${g.diff >= 0 ? '+' : ''}${fmtWon(g.diff)}`, options: { align: 'right', color: g.diff >= 0 ? '059669' : 'DC2626' } },
                      { text: statusTxt, options: { align: 'center', bold: true, color: statusCol } }
                    ]);
                    const nextG = yearGoals[idx + 1];
                    const currQKey = `${g.year}-Q${Math.ceil(Number(g.mm) / 3)}`;
                    const nextQKey = nextG ? `${nextG.year}-Q${Math.ceil(Number(nextG.mm) / 3)}` : null;
                    if (currQKey !== nextQKey) {
                      const qObj = scopedGoalStats.quarters.find(q => q.key === currQKey);
                      if (qObj && qObj.hasGoal && qObj.months.length > 1) {
                        const qStatus = qObj.act === 0 ? '진행 예정' : (qObj.rate >= 100 ? '목표 달성' : (qObj.rate >= 80 ? '순항' : '주의'));
                        const qCol = qObj.act === 0 ? '64748B' : (qObj.rate >= 100 ? '059669' : (qObj.rate >= 80 ? '1D4ED8' : 'D97706'));
                        gYearRows.push([
                          { text: `${qObj.label} 소계`, options: { align: 'center', bold: true, fill: 'F1F5F9', color: '1E3A8A' } },
                          { text: fmtWon(qObj.goal), options: { align: 'right', bold: true, fill: 'F1F5F9', color: '1E3A8A' } },
                          { text: fmtWon(qObj.act), options: { align: 'right', bold: true, fill: 'F1F5F9', color: '1E3A8A' } },
                          { text: `${qObj.rate.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'F1F5F9', color: qCol } },
                          { text: `${qObj.diff >= 0 ? '+' : ''}${fmtWon(qObj.diff)}`, options: { align: 'right', bold: true, fill: 'F1F5F9', color: qObj.diff >= 0 ? '059669' : 'DC2626' } },
                          { text: qStatus, options: { align: 'center', bold: true, fill: 'F1F5F9', color: qCol } }
                        ]);
                      }
                    }
                  });

                  const yGoal = yearGoals.reduce((s, x) => s + x.goal, 0);
                  const yAct = yearGoals.reduce((s, x) => s + x.act, 0);
                  const yRate = yGoal > 0 ? (yAct / yGoal) * 100 : 0;
                  const yDiff = yAct - yGoal;
                  const yStatus = yAct === 0 ? '진행 예정' : (yRate >= 100 ? '목표 달성' : (yRate >= 80 ? '순항' : '진행 중'));
                  const yCol = yAct === 0 ? '64748B' : (yRate >= 100 ? '059669' : (yRate >= 80 ? '1D4ED8' : 'D97706'));
                  gYearRows.push([
                    { text: `${yr}년 합계 (${yearGoals.length}개월)`, options: { align: 'center', bold: true, fill: 'ECFDF5', color: '065F46' } },
                    { text: fmtWon(yGoal), options: { align: 'right', bold: true, fill: 'ECFDF5', color: '065F46' } },
                    { text: fmtWon(yAct), options: { align: 'right', bold: true, fill: 'ECFDF5', color: '065F46' } },
                    { text: `${yRate.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'ECFDF5', color: yCol } },
                    { text: `${yDiff >= 0 ? '+' : ''}${fmtWon(yDiff)}`, options: { align: 'right', bold: true, fill: 'ECFDF5', color: yDiff >= 0 ? '059669' : 'DC2626' } },
                    { text: yStatus, options: { align: 'center', bold: true, fill: 'ECFDF5', color: yCol } }
                  ]);

                  const sG = pptx.addSlide();
                  const yearTag = goalYearsOrder.length > 1 ? ` [${yr}년]` : ` (${yr}년)`;
                  sG.addText(`${title} - 월별·분기 소계 목표 달성률 상세${yearTag}`, { x: 0.4, y: 0.22, w: 9.2, h: 0.34, fontSize: 14, bold: true, color: '0F172A' });
                  sG.addText(`대상 기간: ${yearGoals[0].ym} ~ ${yearGoals[yearGoals.length - 1].ym} (${yearGoals.length}개월)  |  연간 목표 ${fmtWon(yGoal)} · 실적 ${fmtWon(yAct)} · 달성률 ${yRate.toFixed(1)}%${fcSubNote}`, { x: 0.4, y: 0.56, w: 9.2, h: 0.22, fontSize: 8.5, color: '475569' });

                  const totalRows = 1 + gYearRows.length;
                  const fitFont = totalRows >= 17 ? 7.5 : (totalRows >= 13 ? 8.0 : 8.5);
                  const fitRowH = totalRows >= 17 ? 0.23 : (totalRows >= 13 ? 0.26 : 0.30);
                  const fitMargin = totalRows >= 17 ? [1.2, 3, 1.2, 3] : [2.0, 4, 2.0, 4];
                  sG.addTable([gFullHdr, ...gYearRows], {
                    x: 0.4, y: 0.84, w: 9.2,
                    colW: [2.15, 1.70, 1.70, 0.95, 1.75, 0.95],
                    fontSize: fitFont,
                    rowH: fitRowH,
                    valign: 'middle',
                    margin: fitMargin,
                    border: { color: 'CBD5E1', pt: 0.5 }
                  });
                });
                /* ZALNET_V82_YEARLY_GOAL_SLIDE_END */
              }

              /* 선택 기간 내 분기별 · 반기별 · 연별 목표 달성률 요약 슬라이드 */
              const activeQuarters = scopedGoalStats.quarters.filter(q => q.hasGoal);
              const activeHalves = scopedGoalStats.halves.filter(h => h.hasGoal);
              const activeYears = scopedGoalStats.years.filter(y => y.hasGoal);
              if (activeQuarters.length > 0 || activeHalves.length > 0) {
                const sPeriodSummary = pptx.addSlide();
                sPeriodSummary.addText(`${title} - 분기별 · 반기별 · 연별 목표 달성률 요약`, { x: 0.4, y: 0.25, w: 9.2, h: 0.36, fontSize: 14.5, bold: true, color: '0F172A' });
                sPeriodSummary.addText(`현재 선택 기간(${pptGoals[0].ym} ~ ${pptGoals[pptGoals.length - 1].ym}) 내 포함된 월 기준 산출`, { x: 0.4, y: 0.62, w: 9.2, h: 0.24, fontSize: 9, color: '475569' });

                if (activeQuarters.length > 0) {
                  const qImg = await renderHiDpiChartImage({
                    widthIn: 4.5, heightIn: 3.9,
                    configBuilder: (S) => ({
                      type: 'bar',
                      data: {
                        labels: activeQuarters.map(q => new Set(activeQuarters.map(x => x.year)).size > 1 ? `${String(q.year).slice(-2)}년 ${q.q}Q` : q.shortLabel),
                        datasets: [
                          { seriesKey: 'prevNet', label: '목표 매출', data: activeQuarters.map(q => q.goal), backgroundColor: 'rgba(148,163,184,0.8)', borderRadius: 4*S, maxBarThickness: 28*S },
                          { seriesKey: 'currNet', label: '순매출 실적', data: activeQuarters.map(q => q.act), backgroundColor: 'rgba(5,150,105,0.9)', borderRadius: 4*S, maxBarThickness: 28*S }
                        ]
                      },
                      options: {
                        layout: { padding: { top: (showLbl ? 24 : 8)*S } },
                        plugins: { barValueLabel: { enabled: showLbl, scale: S }, title: { display: true, text: '분기별 목표 vs 실적', font: { size: 11.5*S, weight: 'bold' } }, legend: { position: 'top', labels: { font: { size: 9.5*S } } } },
                        scales: { x: { ticks: { font: { size: 9.5*S, weight: 'bold' } } }, y: { beginAtZero: true, grace: '16%', ticks: { font: { size: 9.5*S }, callback: fmtManWon } } }
                      }
                    })
                  });
                  sPeriodSummary.addImage({ data: qImg, x: 0.4, y: 0.95, w: 4.5, h: 3.9 });
                }

                const pSumHdr = [
                  { text: '기간 구분', options: { bold: true, fill: '065F46', color: 'FFFFFF' } },
                  { text: '목표 매출', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '순매출 실적', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '달성률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                  { text: '차액', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }
                ];
                const makePeriodRows = (list, fillHex = null) => list.map(item => [
                  { text: item.label, options: { bold: true, ...(fillHex ? { fill: fillHex } : {}) } },
                  { text: fmtManWon(item.goal) + '원', options: { align: 'right', ...(fillHex ? { fill: fillHex } : {}) } },
                  { text: fmtManWon(item.act) + '원', options: { align: 'right', bold: true, ...(fillHex ? { fill: fillHex } : {}) } },
                  { text: `${item.rate.toFixed(1)}%`, options: { align: 'right', bold: true, color: item.rate >= 100 ? '059669' : '1D4ED8', ...(fillHex ? { fill: fillHex } : {}) } },
                  { text: `${item.diff >= 0 ? '+' : ''}${fmtManWon(item.diff)}원`, options: { align: 'right', color: item.diff >= 0 ? '059669' : 'DC2626', ...(fillHex ? { fill: fillHex } : {}) } }
                ]);
                const pSumRows = [
                  ...makePeriodRows(activeQuarters),
                  ...makePeriodRows(activeHalves, 'F0FDF4'),
                  ...makePeriodRows(activeYears, 'EFF6FF')
                ];
                sPeriodSummary.addTable([pSumHdr, ...pSumRows], { x: 5.05, y: 0.98, w: 4.55, colW: [1.3, 0.85, 0.85, 0.65, 0.9], fontSize: 8.0, margin: [3, 3, 3, 3], border: { color: 'CBD5E1', pt: 0.5 } });
              }

              /* 품목그룹별 목표 대비 실적 및 분기·반기·연별 달성률 매트릭스 슬라이드 */
              const targetGrpNames = getTargetGroupNames();
              const hasGrpGoals = pptGoals.some(g => targetGrpNames.some(grp => getGoalAmount(g.ym, grp) > 0));
              if (hasGrpGoals) {
                const sGrpGoal = pptx.addSlide();
                sGrpGoal.addText(`${title} - 품목그룹별 목표 대비 실적 분석`, { x: 0.4, y: 0.25, w: 9.2, h: 0.36, fontSize: 14.5, bold: true, color: '0F172A' });
                sGrpGoal.addText(`현재 선택 기간(${pptGoals[0].ym} ~ ${pptGoals[pptGoals.length - 1].ym}) 품목그룹별 실적 비교`, { x: 0.4, y: 0.62, w: 9.2, h: 0.24, fontSize: 9, color: '475569' });

                const grpStats = targetGrpNames.map(grp => {
                  const st = buildScopedPeriodGoalStats(targetYmsForGoals, sC, grp);
                  return { grp, st, gGoal: st.grand.goal, gAct: st.grand.act, gPct: st.grand.rate, gDiff: st.grand.diff };
                });

                const ggImg = await renderHiDpiChartImage({
                  widthIn: 4.55, heightIn: 3.9,
                  configBuilder: (S) => ({
                    type: 'bar',
                    data: {
                      labels: grpStats.map(x => x.grp),
                      datasets: [
                        { seriesKey: 'prevNet', label: '목표 매출', data: grpStats.map(x => x.gGoal), backgroundColor: 'rgba(148,163,184,0.8)', borderRadius: 4*S, maxBarThickness: 28*S },
                        { seriesKey: 'currNet', label: '순매출 실적', data: grpStats.map(x => x.gAct), backgroundColor: 'rgba(37,99,235,0.9)', borderRadius: 4*S, maxBarThickness: 28*S }
                      ]
                    },
                    options: {
                      layout: { padding: { top: (showLbl ? 24 : 8)*S } },
                      plugins: { barValueLabel: { enabled: showLbl, scale: S }, legend: { position: 'top', labels: { font: { size: 10*S } } } },
                      scales: { x: { ticks: { font: { size: 9.5*S, weight: 'bold' } } }, y: { beginAtZero: true, grace: '16%', ticks: { font: { size: 9.5*S }, callback: fmtManWon } } }
                    }
                  })
                });
                sGrpGoal.addImage({ data: ggImg, x: 0.4, y: 0.95, w: 4.55, h: 3.9 });

                const ggHdr = [
                  { text: '품목그룹', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF' } },
                  { text: '목표 매출', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } },
                  { text: '순매출 실적', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } },
                  { text: '달성률', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } },
                  { text: '차액', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } }
                ];
                const ggRows = grpStats.map(x => [
                  { text: x.grp, options: { bold: true } },
                  { text: fmtManWon(x.gGoal) + '원', options: { align: 'right' } },
                  { text: fmtManWon(x.gAct) + '원', options: { align: 'right', bold: true } },
                  { text: `${x.gPct.toFixed(1)}%`, options: { align: 'right', bold: true, color: x.gPct >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${x.gDiff >= 0 ? '+' : ''}${fmtManWon(x.gDiff)}원`, options: { align: 'right', color: x.gDiff >= 0 ? '059669' : 'DC2626' } }
                ]);
                ggRows.push([
                  { text: '합계', options: { bold: true, fill: 'EFF6FF' } },
                  { text: fmtManWon(totGoal) + '원', options: { align: 'right', bold: true, fill: 'EFF6FF' } },
                  { text: fmtManWon(totActInGoals) + '원', options: { align: 'right', bold: true, fill: 'EFF6FF' } },
                  { text: `${totPct.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'EFF6FF', color: totPct >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${totDiff >= 0 ? '+' : ''}${fmtManWon(totDiff)}원`, options: { align: 'right', bold: true, fill: 'EFF6FF', color: totDiff >= 0 ? '059669' : 'DC2626' } }
                ]);
                sGrpGoal.addTable([ggHdr, ...ggRows], { x: 5.05, y: 1.25, w: 4.55, colW: [1.15, 0.9, 0.9, 0.68, 0.92], fontSize: 8.2, margin: [4, 3, 4, 3], border: { color: 'CBD5E1', pt: 0.5 } });

                /* 품목그룹별 분기·반기·연별 달성률(%) 매트릭스 슬라이드 */
                const multiYrGoal = new Set(activeQuarters.map(x => x.year)).size > 1;
                const periodCols = [
                  ...activeQuarters.map(q => ({ key: q.key, type: 'q', label: multiYrGoal ? `${String(q.year).slice(-2)} ${q.q}Q` : q.shortLabel })),
                  ...activeHalves.map(h => ({ key: h.key, type: 'h', label: multiYrGoal ? `${String(h.year).slice(-2)} H${h.h}` : h.shortLabel })),
                  { key: 'GRAND', type: 'grand', label: '선택기간 합계' }
                ];
                if (periodCols.length > 1) {
                  const sMatrix = pptx.addSlide();
                  sMatrix.addText(`${title} - 품목그룹별 분기 · 반기 · 연별 달성률 매트릭스`, { x: 0.4, y: 0.25, w: 9.2, h: 0.36, fontSize: 14.5, bold: true, color: '0F172A' });
                  sMatrix.addText(`표기 형식: 달성률(%) / 순매출실적 (현재 선택 기간 내 포함된 월 기준)`, { x: 0.4, y: 0.62, w: 9.2, h: 0.24, fontSize: 9, color: '475569' });

                  const mHdr = [
                    { text: '품목그룹', options: { bold: true, fill: '1E293B', color: 'FFFFFF' } },
                    ...periodCols.map(pc => ({ text: pc.label, options: { bold: true, fill: pc.type === 'grand' ? '1D4ED8' : (pc.type === 'h' ? '065F46' : '334155'), color: 'FFFFFF', align: 'right' } }))
                  ];
                  const mRows = grpStats.map(x => [
                    { text: x.grp, options: { bold: true } },
                    ...periodCols.map(pc => {
                      const b = pc.type === 'q' ? x.st.quarters.find(q => q.key === pc.key)
                        : (pc.type === 'h' ? x.st.halves.find(h => h.key === pc.key) : x.st.grand);
                      if (!b || !b.hasGoal) return { text: '-', options: { align: 'right', color: '94A3B8' } };
                      return {
                        text: `${b.rate.toFixed(1)}%\n(${fmtManWon(b.act)})`,
                        options: { align: 'right', bold: pc.type === 'grand', color: b.rate >= 100 ? '059669' : '1E293B', ...(pc.type === 'grand' ? { fill: 'EFF6FF' } : {}) }
                      };
                    })
                  ]);
                  mRows.push([
                    { text: '전체 합계', options: { bold: true, fill: 'F1F5F9' } },
                    ...periodCols.map(pc => {
                      const b = pc.type === 'q' ? scopedGoalStats.quarters.find(q => q.key === pc.key)
                        : (pc.type === 'h' ? scopedGoalStats.halves.find(h => h.key === pc.key) : scopedGoalStats.grand);
                      if (!b || !b.hasGoal) return { text: '-', options: { align: 'right', fill: 'F1F5F9' } };
                      return {
                        text: `${b.rate.toFixed(1)}%\n(${fmtManWon(b.act)})`,
                        options: { align: 'right', bold: true, fill: 'F1F5F9', color: b.rate >= 100 ? '059669' : '1D4ED8' }
                      };
                    })
                  ]);
                  const firstColW = 1.45;
                  const remW = (9.2 - firstColW) / periodCols.length;
                  sMatrix.addTable([mHdr, ...mRows], { x: 0.4, y: 0.98, w: 9.2, colW: [firstColW, ...periodCols.map(() => remW)], fontSize: 8.0, margin: [3, 3, 3, 3], border: { color: 'CBD5E1', pt: 0.5 } });
                }
              }
            }
          } else if (scope === 'group' && target) {
            const targetYmsForGroup = resolveGoalTargetYms(activeYms);
            const grpScoped = buildScopedPeriodGoalStats(targetYmsForGroup, sC, target);
            const grpGoals = grpScoped.months.filter(x => x.hasGoal);
            if (grpGoals.length > 0) {
              const gTotGoal = grpScoped.grand.goal;
              const gTotAct = grpScoped.grand.act;
              const gTotPct = grpScoped.grand.rate;
              const gTotDiff = grpScoped.grand.diff;
              const ggSummaryHdr = [
                { text: `[${target}] 선택 기간 목표 요약`, options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } },
                { text: '목표 매출(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                { text: '순매출 실적', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                { text: '목표 달성률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                { text: '목표 대비 차액', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }
              ];
              const ggSummaryRow = [
                { text: `${grpGoals[0].ym} ~ ${grpGoals[grpGoals.length - 1].ym} (${grpGoals.length}개월)`, options: { align: 'center', bold: true } },
                { text: fmtWon(gTotGoal), options: { align: 'right', bold: true } },
                { text: fmtWon(gTotAct), options: { align: 'right', bold: true } },
                { text: `${gTotPct.toFixed(1)}%`, options: { align: 'right', bold: true, color: gTotPct >= 100 ? '059669' : '1D4ED8' } },
                { text: `${gTotDiff >= 0 ? '+' : ''}${fmtWon(gTotDiff)}`, options: { align: 'right', bold: true, color: gTotDiff >= 0 ? '059669' : 'DC2626' } }
              ];
              s1.addTable([ggSummaryHdr, ggSummaryRow], { x: 0.4, y: 3.85, w: 9.2, colW: [2.2, 1.85, 1.85, 1.25, 2.05], fontSize: 8.5, margin: [3, 4, 3, 4], border: { color: 'CBD5E1', pt: 0.5 } });

              /* 특정 품목그룹 전용: 월별 · 분기별 · 반기별 목표 달성률 상세 슬라이드 (14행 페이지 분할) */
              const gpHdr = [
                { text: '기간 구분', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } },
                { text: '목표 매출(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                { text: '순매출 실적(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                { text: '달성률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } },
                { text: '목표 대비 차액', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }
              ];
              const gpRows = [
                ...grpGoals.map(g => [
                  { text: g.ym, options: { align: 'center' } },
                  { text: fmtWon(g.goal), options: { align: 'right' } },
                  { text: fmtWon(g.act), options: { align: 'right', bold: true } },
                  { text: `${g.rate.toFixed(1)}%`, options: { align: 'right', bold: true, color: g.rate >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${g.diff >= 0 ? '+' : ''}${fmtWon(g.diff)}`, options: { align: 'right', color: g.diff >= 0 ? '059669' : 'DC2626' } }
                ]),
                ...grpScoped.quarters.filter(q => q.hasGoal).map(q => [
                  { text: q.label, options: { align: 'center', bold: true, fill: 'F1F5F9' } },
                  { text: fmtWon(q.goal), options: { align: 'right', bold: true, fill: 'F1F5F9' } },
                  { text: fmtWon(q.act), options: { align: 'right', bold: true, fill: 'F1F5F9' } },
                  { text: `${q.rate.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'F1F5F9', color: q.rate >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${q.diff >= 0 ? '+' : ''}${fmtWon(q.diff)}`, options: { align: 'right', bold: true, fill: 'F1F5F9', color: q.diff >= 0 ? '059669' : 'DC2626' } }
                ]),
                ...grpScoped.halves.filter(h => h.hasGoal).map(h => [
                  { text: h.label, options: { align: 'center', bold: true, fill: 'ECFDF5' } },
                  { text: fmtWon(h.goal), options: { align: 'right', bold: true, fill: 'ECFDF5' } },
                  { text: fmtWon(h.act), options: { align: 'right', bold: true, fill: 'ECFDF5' } },
                  { text: `${h.rate.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'ECFDF5', color: h.rate >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${h.diff >= 0 ? '+' : ''}${fmtWon(h.diff)}`, options: { align: 'right', bold: true, fill: 'ECFDF5', color: h.diff >= 0 ? '059669' : 'DC2626' } }
                ]),
                [
                  { text: '선택기간 합계', options: { align: 'center', bold: true, fill: 'EFF6FF' } },
                  { text: fmtWon(gTotGoal), options: { align: 'right', bold: true, fill: 'EFF6FF' } },
                  { text: fmtWon(gTotAct), options: { align: 'right', bold: true, fill: 'EFF6FF' } },
                  { text: `${gTotPct.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'EFF6FF', color: gTotPct >= 100 ? '059669' : '1D4ED8' } },
                  { text: `${gTotDiff >= 0 ? '+' : ''}${fmtWon(gTotDiff)}`, options: { align: 'right', bold: true, fill: 'EFF6FF', color: gTotDiff >= 0 ? '059669' : 'DC2626' } }
                ]
              ];
              chunkArray(gpRows, 14).forEach((pg, pIdx, pArr) => {
                const sGrpPeriod = pptx.addSlide();
                sGrpPeriod.addText(`${title} - 기간별(월·분기·반기) 목표 달성률 상세${pArr.length > 1 ? ` (${pIdx + 1}/${pArr.length})` : ''}`, { x: 0.4, y: 0.25, w: 9.2, h: 0.36, fontSize: 14.5, bold: true, color: '0F172A' });
                sGrpPeriod.addTable([gpHdr, ...pg], { x: 0.4, y: 0.72, w: 9.2, colW: [2.0, 1.85, 1.85, 1.3, 2.2], fontSize: 8.0, margin: [2, 4, 2, 4], border: { color: 'CBD5E1', pt: 0.5 } });
              });
            }
          }
        }

        if (document.getElementById('chkPptTrend').checked) {
          const s2 = pptx.addSlide();
          s2.addText(`${title} - 순매출·실적 추이`, { x: 0.4, y: 0.28, w: 9.2, h: 0.38, fontSize: 15, bold: true });
          const ts = buildTimeSeries(sC, sP, activeYms, isYoyActive), usePptDualAxis = isYoyActive && (vis.currNet || vis.prevNet);
          const img = await renderHiDpiChartImage({
            widthIn: 9.2, heightIn: 4.15, chartKey: 'monthlyTrend',
            configBuilder: (S) => {
              const ds = buildNetFocusedTrendDatasets(ts, prevYear, isYoyActive, vis, 38 * S)
                .filter(dataset => !dataset.hidden);
              return {
                type: 'bar',
                data: { labels: ts.labels, datasets: ds },
                options: {
                  layout: { padding: { top: (showLbl ? (isYoyActive ? 34 : 22) : 8)*S, bottom: (usePptDualAxis ? 22 : 6)*S, right: 14*S, left: 8*S } },
                  plugins: { yoyDualAxisLabels: { enabled: usePptDualAxis, currYear: STATE.selectedYear, prevYear, granularity: ts.granularity, scale: S }, barValueLabel: { enabled: showLbl, scale: S }, title: { display: true, text: `${periodLbl} 순매출·실적 추이 (VAT별도)`, font: { size: 14*S, weight: 'bold' }, padding: { bottom: 6*S } }, legend: { position: 'top', labels: { font: { size: 10.5*S }, padding: 14*S, boxWidth: 13*S } } },
                  scales: { x: { ticks: { display: !usePptDualAxis, font: { size: 10.5*S } } }, y: { beginAtZero: true, grace: '18%', ticks: { font: { size: 10.5*S }, callback: fmtManWon } }, y1: { display: !!vis.normQty, position: 'right', beginAtZero: true, grace: '18%', grid: { drawOnChartArea: false }, ticks: { font: { size: 10*S, weight: '600' }, color: '#0f766e', callback: (v) => `${fmtNum(v)}개` } } }
                }
              };
            }
          });
          s2.addImage({ data: img, x: 0.4, y: 0.85, w: 9.2, h: 4.15 });
        }

        if (document.getElementById('chkPptChartsExtra').checked) {
          if (scope === 'all' || scope === 'group') {
            const topC = aggregateByClient(sC, sP).slice(0, 10);
            if (topC.length) {
              const sB = pptx.addSlide();
              sB.addText(`${title} - 주요 거래처 TOP 10`, { x: 0.4, y: 0.28, w: 9.2, h: 0.38, fontSize: 15, bold: true });
              const barImg = await renderHiDpiChartImage({
                widthIn: scope === 'all' ? 9.2 : 4.65, heightIn: 4.1, chartKey: 'topClients',
                configBuilder: (S) => {
                  const ds = [];
                  if (STATE.topClientVisibility.currNet) ds.push({ seriesKey: 'currNet', label: '당기 순매출(VAT별도)', data: topC.map(c => c.netSales), yoyPrevData: isYoyActive ? topC.map(c => c.prevNetSales) : null, backgroundColor: scope === 'all' ? '#2563eb' : '#059669', borderRadius: 4*S, maxBarThickness: (isYoyActive ? 16 : 22)*S });
                  if (isYoyActive && STATE.topClientVisibility.prevNet) ds.push({ seriesKey: 'prevNet', label: `전년(${prevYear}) 순매출`, data: topC.map(c => c.prevNetSales), backgroundColor: '#94a3b8', borderRadius: 4*S, maxBarThickness: 16*S });
                  return {
                    type: 'bar', data: { labels: topC.map(c => truncateLabel(c.unified, 16)), datasets: ds },
                    options: { indexAxis: 'y', layout: { padding: { right: (showLbl ? (isYoyActive ? 98 : 50) : 16)*S } }, plugins: { barValueLabel: { enabled: showLbl, scale: S }, legend: { display: ds.length > 1, position: 'top', labels: { font: { size: 10.5*S }, padding: 12*S } } }, scales: { x: { beginAtZero: true, grace: '14%', ticks: { font: { size: 10*S }, callback: fmtManWon } }, y: { ticks: { font: { size: 10.5*S, weight: 'bold' } } } } }
                  };
                }
              });
              sB.addImage({ data: barImg, x: 0.4, y: 0.85, w: scope === 'all' ? 9.2 : 4.65, h: 4.1 });
              if (scope === 'group') {
                const gcH = [{ text: '순위', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'center' } }, { text: '통합거래처', options: { bold: true, fill: '065F46', color: 'FFFFFF' } }, { text: '순매출(VAT별도)', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }, { text: '비중', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }, { text: isYoyActive ? 'YoY' : '반품률', options: { bold: true, fill: '065F46', color: 'FFFFFF', align: 'right' } }];
                const gcR = topC.map((c, i) => [{ text: String(i+1), options: { align: 'center' } }, truncateLabel(c.unified, 14), { text: fmtNum(c.netSales), options: { align: 'right', bold: true } }, { text: `${c.sharePct.toFixed(1)}%`, options: { align: 'right' } }, { text: isYoyActive ? yoyTxt(c.netSales, c.prevNetSales) : `${c.retAmtRate.toFixed(1)}%`, options: { align: 'right' } }]);
                sB.addTable([gcH, ...gcR], { x: 5.2, y: 0.85, w: 4.4, colW: [0.45, 1.35, 1.25, 0.65, 0.7], fontSize: 8.5, margin: [3,4,3,4], border: { color: 'CBD5E1', pt: 0.5 } });
              }
            }
          }
          if (scope === 'all') {
            const grps = aggregateByGroup(sC, sP).filter(g => g.netSales > 0), chs = aggregateByChannel(sC, sP).filter(c => c.netSales > 0);
            if (grps.length || chs.length) {
              const sD = pptx.addSlide();
              sD.addText(`${title} - 품목그룹별 & 유통채널별 매출 비중`, { x: 0.4, y: 0.28, w: 9.2, h: 0.38, fontSize: 15, bold: true });
              if (grps.length) {
                const dImg1 = await renderHiDpiChartImage({ chartKey: 'groupShare', widthIn: 4.4, heightIn: 2.35, configBuilder: (S) => ({ type: 'doughnut', data: { labels: grps.map(g => `${g.group} (${g.sharePct.toFixed(1)}%)`), datasets: [{ data: grps.map(g => g.netSales), backgroundColor: grps.map(g => getProductGroupColor(g.group)), borderWidth: 2*S, borderColor: '#fff' }] }, options: { cutout: '52%', plugins: { title: { display: true, text: '품목그룹별 비중', font: { size: 12*S, weight: 'bold' } }, legend: { position: 'right', labels: { font: { size: 9.5*S }, boxWidth: 10*S } } } } }) });
                sD.addImage({ data: dImg1, x: 0.4, y: 0.82, w: 4.4, h: 2.35 });
                const gH = [{ text: '품목그룹', options: { bold: true, fill: '1E293B', color: 'FFFFFF' } }, { text: '순매출(VAT별도)', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '비중', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '반품률', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }];
                const gR = grps.slice(0, 6).map(g => [truncateLabel(g.group, 12), { text: fmtNum(g.netSales), options: { align: 'right', bold: true } }, { text: `${g.sharePct.toFixed(1)}%`, options: { align: 'right' } }, { text: `${g.retAmtRate.toFixed(1)}%`, options: { align: 'right' } }]);
                sD.addTable([gH, ...gR], { x: 0.4, y: 3.25, w: 4.4, colW: [1.3, 1.5, 0.8, 0.8], fontSize: 8, margin: [2,3,2,3], border: { color: 'CBD5E1', pt: 0.5 } });
              }
              if (chs.length) {
                const dImg2 = await renderHiDpiChartImage({ chartKey: 'channelShare', widthIn: 4.4, heightIn: 2.35, configBuilder: (S) => ({ type: 'doughnut', data: { labels: chs.map(c => `${c.channel} (${c.sharePct.toFixed(1)}%)`), datasets: [{ data: chs.map(c => c.netSales), backgroundColor: chs.map(c => getChannelColor(c.channel)), borderWidth: 2*S, borderColor: '#fff' }] }, options: { cutout: '52%', plugins: { title: { display: true, text: '유통채널별 비중', font: { size: 12*S, weight: 'bold' } }, legend: { position: 'right', labels: { font: { size: 9.5*S }, boxWidth: 10*S } } } } }) });
                sD.addImage({ data: dImg2, x: 5.2, y: 0.82, w: 4.4, h: 2.35 });
                const cH = [{ text: '유통채널', options: { bold: true, fill: '5B21B6', color: 'FFFFFF' } }, { text: '순매출(VAT별도)', options: { bold: true, fill: '5B21B6', color: 'FFFFFF', align: 'right' } }, { text: '비중', options: { bold: true, fill: '5B21B6', color: 'FFFFFF', align: 'right' } }, { text: isYoyActive ? 'YoY' : '반품률', options: { bold: true, fill: '5B21B6', color: 'FFFFFF', align: 'right' } }];
                const cR = chs.slice(0, 6).map(c => [truncateLabel(c.channel, 12), { text: fmtNum(c.netSales), options: { align: 'right', bold: true } }, { text: `${c.sharePct.toFixed(1)}%`, options: { align: 'right' } }, { text: isYoyActive ? yoyTxt(c.netSales, c.prevNetSales) : `${c.retAmtRate.toFixed(1)}%`, options: { align: 'right' } }]);
                sD.addTable([cH, ...cR], { x: 5.2, y: 3.25, w: 4.4, colW: [1.3, 1.5, 0.8, 0.8], fontSize: 8, margin: [2,3,2,3], border: { color: 'CBD5E1', pt: 0.5 } });
              }
            }
          }
          if (scope === 'client') {
            const cGrps = aggregateByGroup(sC, sP).filter(g => g.netSales > 0);
            if (cGrps.length) {
              const sCG = pptx.addSlide();
              sCG.addText(`${title} - 거래처 내 품목그룹 구성`, { x: 0.4, y: 0.28, w: 9.2, h: 0.38, fontSize: 15, bold: true });
              const cgImg = await renderHiDpiChartImage({ chartKey: 'groupShare', widthIn: 4.35, heightIn: 4.1, configBuilder: (S) => ({ type: 'doughnut', data: { labels: cGrps.map(g => `${g.group} (${g.sharePct.toFixed(1)}%)`), datasets: [{ data: cGrps.map(g => g.netSales), backgroundColor: cGrps.map(g => getProductGroupColor(g.group)), borderWidth: 2*S, borderColor: '#fff' }] }, options: { cutout: '52%', plugins: { legend: { position: 'bottom', labels: { font: { size: 10*S }, boxWidth: 11*S } } } } }) });
              sCG.addImage({ data: cgImg, x: 0.4, y: 0.85, w: 4.35, h: 4.1 });
              const cgH = [{ text: '품목그룹', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF' } }, { text: '순매출(VAT별도)', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } }, { text: '구성비', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } }, { text: '반품률', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } }, { text: isYoyActive ? 'YoY' : '순수량', options: { bold: true, fill: '1E3A8A', color: 'FFFFFF', align: 'right' } }];
              const cgR = cGrps.slice(0, 10).map(g => [truncateLabel(g.group, 12), { text: fmtNum(g.netSales), options: { align: 'right', bold: true } }, { text: `${g.sharePct.toFixed(1)}%`, options: { align: 'right' } }, { text: `${g.retAmtRate.toFixed(1)}%`, options: { align: 'right' } }, { text: isYoyActive ? yoyTxt(g.netSales, g.prevNetSales) : `${fmtNum(g.netQty)}개`, options: { align: 'right' } }]);
              cgR.push([{ text: '합계', options: { bold: true, fill: 'F1F5F9' } }, { text: fmtNum(m.netSales), options: { align: 'right', bold: true, fill: 'F1F5F9' } }, { text: '100.0%', options: { align: 'right', bold: true, fill: 'F1F5F9' } }, { text: `${m.retAmtRate.toFixed(1)}%`, options: { align: 'right', bold: true, fill: 'F1F5F9' } }, { text: isYoyActive ? yoyTxt(m.netSales, pm.netSales) : `${fmtNum(m.netQty)}개`, options: { align: 'right', bold: true, fill: 'F1F5F9' } }]);
              sCG.addTable([cgH, ...cgR], { x: 4.9, y: 0.85, w: 4.7, colW: [1.15, 1.35, 0.7, 0.7, 0.8], fontSize: 8.5, margin: [3,4,3,4], border: { color: 'CBD5E1', pt: 0.5 } });
            }
          }
        }

        if (document.getElementById('chkPptBreakdown').checked) {
          const isCl = scope === 'all' || scope === 'product';
          const rows = isCl
            ? aggregateByClient(sC, sP).slice(0, 15).map((c, i) => [{ text: String(i+1), options: { align: 'center' } }, truncateLabel(c.unified, 22), { text: fmtNum(c.normQty), options: { align: 'right' } }, { text: fmtNum(c.grossSales), options: { align: 'right' } }, { text: fmtNum(c.returnAmt), options: { align: 'right' } }, { text: fmtNum(c.netSales), options: { align: 'right', bold: true } }, { text: isYoyActive ? fmtNum(c.prevNetSales) : '-', options: { align: 'right' } }, { text: fmtPct(c.retAmtRate), options: { align: 'right' } }])
            : aggregateByProduct(sC, sP, isYoyActive).slice(0, 15).map((p, i) => [{ text: String(i+1), options: { align: 'center' } }, truncateLabel(p.name, 24), { text: fmtNum(p.normQty), options: { align: 'right' } }, { text: fmtNum(p.grossSales), options: { align: 'right' } }, { text: fmtNum(p.returnAmt), options: { align: 'right' } }, { text: fmtNum(p.netSales), options: { align: 'right', bold: true } }, { text: isYoyActive ? fmtNum(p.prevNetSales) : '-', options: { align: 'right' } }, { text: fmtPct(p.retAmtRate), options: { align: 'right' } }]);
          const hdr = [{ text: '순위', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'center' } }, { text: isCl ? '통합거래처명' : '품명', options: { bold: true, fill: '1E293B', color: 'FFFFFF' } }, { text: '정상수량', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '총출고매출', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '반품액', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '순매출(VAT별도)', options: { bold: true, fill: '1D4ED8', color: 'FFFFFF', align: 'right' } }, { text: '전년순매출', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }, { text: '금액반품률', options: { bold: true, fill: '1E293B', color: 'FFFFFF', align: 'right' } }];
          chunkArray(rows, 8).forEach((pg, idx, arr) => {
            const sl = pptx.addSlide();
            sl.addText(`${title} - 세부 실적 TOP 15${arr.length > 1 ? ` (${idx+1}/${arr.length})` : ''}`, { x: 0.4, y: 0.28, w: 9.2, h: 0.38, fontSize: 14.5, bold: true });
            sl.addTable([hdr, ...pg], { x: 0.4, y: 0.82, w: 9.2, colW: [0.5, 2.7, 0.75, 1.05, 0.95, 1.2, 1.15, 0.9], fontSize: 8.5, margin: [3,4,3,4], border: { color: 'CBD5E1', pt: 0.5 } });
          });
        }

        if (document.getElementById('chkPptReturns').checked) {
          const retI = aggregateByProduct(sC, sP, isYoyActive).filter(p => p.returnCount > 0 || p.returnQty > 0).sort((a, b) => (b.returnAmt - a.returnAmt) || (b.returnQty - a.returnQty)).slice(0, 15);
          const rH = [{ text: '품목코드', options: { bold: true, fill: '9F1239', color: 'FFFFFF' } }, { text: '품명', options: { bold: true, fill: '9F1239', color: 'FFFFFF' } }, { text: '정상수량', options: { bold: true, fill: '9F1239', color: 'FFFFFF', align: 'right' } }, { text: '반품수량', options: { bold: true, fill: '9F1239', color: 'FFFFFF', align: 'right' } }, { text: '반품액(VAT별도)', options: { bold: true, fill: '9F1239', color: 'FFFFFF', align: 'right' } }, { text: '수량반품률', options: { bold: true, fill: '9F1239', color: 'FFFFFF', align: 'right' } }, { text: '금액반품률', options: { bold: true, fill: '9F1239', color: 'FFFFFF', align: 'right' } }];
          const rB = retI.length ? retI.map(p => [truncateLabel(p.code, 16), truncateLabel(p.name, 26), { text: fmtNum(p.normQty), options: { align: 'right' } }, { text: fmtNum(p.returnQty), options: { align: 'right', bold: true } }, { text: fmtNum(p.returnAmt), options: { align: 'right' } }, { text: fmtPct(p.retQtyRate), options: { align: 'right' } }, { text: fmtPct(p.retAmtRate), options: { align: 'right', bold: true } }]) : [['-', '반품 발생 품목 없음', '-', '-', '-', '-', '-']];
          chunkArray(rB, 8).forEach((pg, idx, arr) => {
            const sl = pptx.addSlide();
            sl.addText(`${title} - 반품 상위 품목 점검${arr.length > 1 ? ` (${idx+1}/${arr.length})` : ''}`, { x: 0.4, y: 0.28, w: 9.2, h: 0.38, fontSize: 14.5, bold: true });
            sl.addTable([rH, ...pg], { x: 0.4, y: 0.82, w: 9.2, colW: [1.25, 3.25, 0.85, 0.85, 1.2, 0.9, 0.9], fontSize: 8.5, margin: [3,4,3,4], border: { color: 'FECDD3', pt: 0.5 } });
          });
        }

        await pptx.writeFile({ compression: true, fileName: `${title.replace(/[\\/:*?"<>|]/g, '_')}_${periodLbl.replace(/,\s*/g, '_')}.pptx` });
        document.getElementById('pptReportModal').classList.add('hidden');
        showToast('PPT 보고서가 생성되었습니다.', 'success');
      } catch (err) {
        console.error(err);
        showToast('PPT 생성 중 오류가 발생했습니다: ' + (err?.message || err), 'error');
      } finally { btn.disabled = false; btn.innerHTML = orig; refreshIcons(btn); }
    }

    /* ===== [SEC-12] ExcelJS 디자인 서식 엑셀(.xlsx) 통합 다운로드 엔진 (지연 로딩 적용) ===== */
    