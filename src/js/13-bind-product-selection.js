function bindProductSelection() {
      const setPicked = (code, name, checked) => checked ? pickedProducts.set(String(code),name) : pickedProducts.delete(String(code));
      productNode('productsTableBody').addEventListener('change', e => {
        if (!e.target.matches('.sd-pick')) return;
        setPicked(e.target.value,e.target.dataset.name,e.target.checked);
        syncProductSelection();
      });
      productNode('sd-pick-all').addEventListener('change', e => {
        for (const p of listedProducts) setPicked(p.code,p.name,e.target.checked);
        syncProductSelection();
      });
      productNode('sd-clear').onclick = () => { pickedProducts.clear(); syncProductSelection(); };
      productNode('sd-review').onclick = e => {
        e.currentTarget.setAttribute('aria-expanded', String(productNode('sd-pick-list').hidden));
        syncProductSelection();
      };
      productNode('sd-pick-list').onclick = e => {
        const button = e.target.closest('[data-remove-product]');
        if (button) { pickedProducts.delete(button.dataset.removeProduct); syncProductSelection(); }
      };
      productNode('sd-analyze').onclick = () => {
        if (pickedProducts.size) openProductDetailModal(new Set(pickedProducts.keys()));
      };
    }
    function productScope(rows, target) {
      return target instanceof Set ? rows.filter(r => target.has(String(r.code))) : rows.filter(r => String(r.code) === String(target));
    }
    function pickedTitle(codes) { return '선택 제품 ' + fmtNum(codes.size) + '개 합산'; }
    function showPickedBreakdown(codes, data) {
      const details = productNode('sd-picked-details');
      details.hidden = !codes;
      if (!codes) return;
      reportProducts(data);
      details.querySelector('summary').textContent = '합산 제품별 순매출 · ' + formatActiveYmsLabel(data.activeYms);
      details.querySelector('div').innerHTML = [...codes].map(code => {
        const p = data.productIndex.byCode.get(code);
        return `<p><span>${escapeHtml(p?.name || pickedProducts.get(code))} · ${escapeHtml(code)}</span><b>${p ? fmtNum(p.netQty)+'개　'+fmtWon(p.netSales) : '당기 실적 없음'}</b></p>`;
      }).join('');
    }
    function renderProductsTab() {
      const data = getFilteredDatasets();
      const { curr, prev, activeYms, prevYear, isYoyActive } = data;
      const groups = reportGroups(data), totM = calcMetrics(curr);
      const totalUniqueCodes = new Set(curr.map(r => r.code)).size;
      const totGoalInPeriod = activeYms.reduce((s, ym) => s + getGoalAmount(ym, 'ALL'), 0);
      const totGoalRate = totGoalInPeriod > 0 ? (totM.netSales / totGoalInPeriod) * 100 : 0;

      document.querySelectorAll('.abc-filter-btn').forEach(btn => {
        const act = btn.dataset.abc === STATE.selectedAbcFilter;
        btn.className = `abc-filter-btn px-2.5 py-1 rounded-md text-xs transition-all ${act ? 'font-bold bg-blue-600 text-white shadow-sm' : 'font-semibold text-slate-600 hover:text-slate-900'}`;
      });

      document.getElementById('groupSummaryBar').innerHTML =
        `<button type="button" data-group="ALL" class="group-filter-card text-left p-3 rounded-xl border transition-all ${STATE.selectedGroup === 'ALL' ? 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600' : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100'}"><div class="flex justify-between text-xs gap-1"><span class="font-bold text-blue-900">전체 품목그룹</span><span class="text-blue-700 font-bold">100%</span></div><p class="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">${fmtManWon(totM.netSales)}원</p><p class="text-[11px] text-slate-500 mt-0.5 tabular-nums">반품 ${totM.retAmtRate.toFixed(1)}% · ${fmtNum(totM.netQty)}개 · ${fmtNum(totalUniqueCodes)}품목</p>${totGoalInPeriod > 0 ? `<div class="mt-1.5 pt-1.5 border-t border-blue-200/70 flex items-center justify-between text-[11px] tabular-nums"><span class="text-slate-500">목표 ${fmtManWon(totGoalInPeriod)}원</span><span class="font-extrabold ${totGoalRate >= 100 ? 'text-emerald-600' : 'text-blue-700'}">달성 ${totGoalRate.toFixed(1)}%</span></div>` : ''}</button>` +
        groups.map(g => {
          const gGoal = activeYms.reduce((s, ym) => s + getGoalAmount(ym, g.group), 0);
          const gRate = gGoal > 0 ? (g.netSales / gGoal) * 100 : 0;
          const hex = getProductGroupColor(g.group);
          const { r, g: gr, b } = hexToRgb(hex);
          const isSel = STATE.selectedGroup === g.group;
          const cardStyle = isSel
            ? `border-color:${hex}; box-shadow:0 0 0 1.5px ${hex}; background-color:rgba(${r},${gr},${b},0.10);`
            : `border-color:rgba(${r},${gr},${b},0.35); background-color:rgba(${r},${gr},${b},0.03);`;
          return `<button type="button" data-group="${escapeHtml(g.group)}" style="${cardStyle}" class="group-filter-card text-left p-3 rounded-xl border transition-all hover:brightness-[0.98]"><div class="flex items-center justify-between text-xs gap-1"><span class="flex items-center gap-1.5 min-w-0 font-bold text-slate-900"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${hex};"></span><span class="truncate">${escapeHtml(g.group)}</span></span><span class="font-bold shrink-0 tabular-nums" style="color:${hex};">${g.sharePct.toFixed(1)}%</span></div><p class="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">${fmtManWon(g.netSales)}원</p><div class="flex justify-between text-[11px] mt-0.5 tabular-nums"><span class="text-slate-500">반품 ${g.retAmtRate.toFixed(1)}% · ${g.productCount}품목</span>${isYoyActive ? `<span>${renderYoyBadgeHtml(g.netSales, g.prevNetSales, true)}</span>` : ''}</div>${gGoal > 0 ? `<div class="mt-1.5 pt-1.5 flex items-center justify-between text-[11px] tabular-nums" style="border-top:1px solid rgba(${r},${gr},${b},0.2);"><span class="text-slate-500">목표 ${fmtManWon(gGoal)}원</span><span class="font-extrabold" style="color:${hex};">달성 ${gRate.toFixed(1)}%</span></div>` : ''}</button>`;
        }).join('');

      document.getElementById('btnGroupPptLabel').textContent = STATE.selectedGroup === 'ALL' ? 'PPT 다운' : `[${STATE.selectedGroup}] PPT 다운`;

      const detailSec = document.getElementById('groupDetailSection');
      if (STATE.selectedGroup === 'ALL') detailSec.classList.add('hidden');
      else {
        detailSec.classList.remove('hidden');
        const gC = curr.filter(r => r.group === STATE.selectedGroup), gP = prev.filter(r => r.group === STATE.selectedGroup);
        const gM = calcMetrics(gC);
        const gGoalYms = activeYms.filter(ym => getGoalAmount(ym, STATE.selectedGroup) > 0);
        const gGoalYmSet = new Set(gGoalYms);
        const gGoal = gGoalYms.reduce((s, ym) => s + getGoalAmount(ym, STATE.selectedGroup), 0);
        const gActInGoals = gGoal > 0
          ? gC.reduce((s, r) => gGoalYmSet.has(r.ym) ? s + (r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt) : s, 0)
          : 0;
        const gGoalRate = gGoal > 0 ? (gActInGoals / gGoal) * 100 : 0;
        document.getElementById('gdTitle').textContent = gGoal > 0
          ? `${STATE.selectedGroup} 품목그룹 상세 분석 (목표 ${fmtManWon(gGoal)}원 · 달성률 ${gGoalRate.toFixed(1)}%)`
          : `${STATE.selectedGroup} 품목그룹 상세 분석`;
        renderStandardKpiRow('gdKpiRow', gM, calcMetrics(gP), prevYear, isYoyActive, 'emerald');
        const gTs = buildTimeSeries(gC, gP, activeYms, isYoyActive);
        document.getElementById('gdTrendTitle').textContent = gTs.granularity === 'day' ? `${STATE.selectedGroup} 일별 순매출 추이` : `${STATE.selectedGroup} 월별 순매출 추이`;
        renderHtmlLegendButtons('gdHtmlLegendBar', prevYear, isYoyActive, false);
        renderTrendChartInstance('groupTrend', 'chartGroupTrend', gTs, { prevYear, isYoyActive, isRet: false, barCap: 36, fontSize: 11 });

        const gTop = aggregateByClient(gC, gP).slice(0, 10);
        document.getElementById('gdClientsChartTitle').textContent = `${STATE.selectedGroup} 주요 거래처 TOP 10`;
        const gcDs = [{ seriesKey: 'currNet', label: '당기 순매출', data: gTop.map(c => c.netSales), yoyPrevData: isYoyActive ? gTop.map(c => c.prevNetSales) : null, backgroundColor: '#059669', borderRadius: 4, maxBarThickness: isYoyActive ? 16 : 22, hidden: !STATE.topClientVisibility.currNet }];
        if (isYoyActive) gcDs.push({ seriesKey: 'prevNet', label: `전년(${prevYear}) 순매출`, data: gTop.map(c => c.prevNetSales), backgroundColor: '#94a3b8', borderRadius: 4, maxBarThickness: 16, hidden: !STATE.topClientVisibility.prevNet });
        upsertChart('groupClients', 'chartGroupClients', {
          type: 'bar', data: { labels: gTop.map(c => c.unified), datasets: gcDs },
          options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            layout: { padding: { right: STATE.showBarLabels ? (isYoyActive ? 96 : 50) : 8 } },
            plugins: { barValueLabel: { enabled: STATE.showBarLabels }, legend: { display: isYoyActive, position: 'top', labels: { font: { size: 11 } }, onClick: handleTopClientLegendClick }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtWon(c.parsed.x)}` } } },
            scales: { x: { beginAtZero: true, grace: '12%', ticks: { font: { size: 11 }, callback: fmtManWon } }, y: { ticks: { font: { size: 11 } } } }
          }
        });
      }
      renderProductRows();
    }
    function renderProductRows(moreButton = null) {
      const data = getFilteredDatasets();
      const {curr,isYoyActive} = data;
      const prods = moreButton ? listedProducts : getFilteredProductsList();
      const offset = moreButton ? STATE.productRenderLimit : 0;
      if (moreButton) {
        STATE.productRenderLimit += TABLE_PAGE_SIZE;
      } else {
        updateSortHeaderIndicators('products', STATE.productSort);
        document.getElementById('productTableCountBadge').textContent = fmtNum(prods.length) + '개';
      }
      const end = Math.min(prods.length, STATE.productRenderLimit);
      const colSpan = isYoyActive ? 16 : 14;

      const line=data.productSpark ??= window.deskSparks(curr,r=>r.code); const tbody = document.getElementById('productsTableBody');
      if (!prods.length) {
        tbody.innerHTML = `<tr><td colspan="${colSpan}" class="py-10 text-center text-slate-400">조건에 해당하는 제품 데이터가 없습니다.</td></tr>`;
      } else {
        const rowsHtml = prods.slice(offset, end).map((p, idx) => {
          const retRateHtml = p.isHighReturnWarn
            ? `<span class="inline-flex items-center justify-end gap-0.5 whitespace-nowrap text-rose-600 font-bold" title="A등급 핵심 품목 중 반품률 10% 초과 주의"><span class="text-[10px]">▲</span>${p.retAmtRate.toFixed(2)}%</span>`
            : `<span class="whitespace-nowrap ${p.retAmtRate >= HIGH_RETURN_THRESHOLD ? 'text-rose-600 font-bold' : ''}">${p.retAmtRate.toFixed(2)}%</span>`;
          return `<tr class="hover:bg-blue-50/50"><td class="py-2.5 px-2.5 text-center font-semibold text-slate-500"><label class="sd-check"><input type="checkbox" class="sd-pick" ${pickedProducts.has(String(p.code)) ? 'checked' : ''} value="${escapeHtml(p.code)}" data-name="${escapeHtml(p.name)}" aria-label="${escapeHtml(p.name)} 선택">${offset + idx + 1}</label></td><td class="py-2.5 px-2.5 text-center whitespace-nowrap">${renderAbcBadgeHtml(p.abcGrade)}</td><td class="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(p.code)}</td><td class="py-2.5 px-3"><button type="button" data-code="${escapeHtml(p.code)}" class="open-product-modal text-left font-bold text-blue-700 hover:underline">${escapeHtml(p.name)}</button>${p.isNew ? '<span class="ml-1.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800 whitespace-nowrap">NEW</span>' : ''}</td><td class="py-2.5 px-2.5 text-slate-600 whitespace-nowrap">${escapeHtml(p.group)}${p.rawGroup && p.rawGroup !== p.group ? `<span class="ml-1 text-[10px] text-slate-400">(${escapeHtml(p.rawGroup)})</span>` : ''}</td><td class="py-2.5 px-2.5 text-right">${fmtNum(p.normQty)}</td><td class="py-2.5 px-2.5 text-right text-rose-600">${fmtNum(p.returnQty)}</td><td class="py-2.5 px-2.5 text-right">${fmtNum(p.grossSales)}</td><td class="py-2.5 px-2.5 text-right text-rose-600">${fmtNum(p.returnAmt)}</td><td class="py-2.5 px-2.5 text-right font-bold text-blue-900">${fmtNum(p.netSales)}${line(p.code)}</td><td class="yoy-col ${isYoyActive ? '' : 'hidden'} py-2.5 px-2.5 text-right text-slate-500">${fmtNum(p.prevNetSales)}</td><td class="yoy-col ${isYoyActive ? '' : 'hidden'} py-2.5 px-2.5 text-right">${renderYoyBadgeHtml(p.netSales, p.prevNetSales, isYoyActive)}</td><td class="py-2.5 px-2.5 text-right">${p.retQtyRate.toFixed(2)}%</td><td class="py-2.5 px-2.5 text-right">${retRateHtml}</td><td class="py-2.5 px-2.5 text-right font-medium text-blue-700">${p.sharePct.toFixed(1)}%</td><td class="py-2.5 px-3 text-right font-semibold text-slate-600">${p.cumSharePct.toFixed(1)}%</td></tr>`;
        }).join('');
        const moreRowHtml = prods.length > end
          ? `<tr class="bg-slate-50"><td colspan="${colSpan}" class="py-3 text-center"><button type="button" data-more-table="products" class="btn-load-more-rows btn-std btn-secondary !h-8 !px-4 !text-xs">더 보기 (${end} / ${prods.length}개 표시 중 · +${Math.min(TABLE_PAGE_SIZE, prods.length - end)}개)</button></td></tr>`
          : '';
        if (moreButton) {
          // Keep existing rows, selection and scroll position when loading the next page.
          moreButton.closest('tr').outerHTML = rowsHtml + moreRowHtml;
          return;
        }
        tbody.innerHTML = rowsHtml + moreRowHtml;
      }
      listedProducts = prods;
      syncProductSelection();
    }

    