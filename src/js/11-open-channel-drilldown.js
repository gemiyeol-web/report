function openChannelDrilldown(channelName, switchToClientsTab = true) {
      STATE.selectedClientChannelFilter = channelName;
      STATE.clientRenderLimit = TABLE_PAGE_SIZE;
      const chClients = getChannelFilteredClientsList().map(c => c.unified);
      STATE.selectedGlobalClients = chClients;
      STATE.clientDetailDismissed = false;
      STATE.selectedClientRawAccount = 'ALL';
      STATE.selectedClientGroupFilter = 'ALL';
      STATE.cdShowAllProducts = false;

      if (chClients.length === 1) {
        STATE.clientDetailMode = 'SINGLE';
        STATE.selectedClientUnified = chClients[0];
      } else if (chClients.length > 1) {
        STATE.clientDetailMode = 'FILTERED';
        STATE.selectedClientUnified = null;
      } else {
        STATE.clientDetailMode = 'SINGLE';
        STATE.selectedClientUnified = null;
      }

      if (switchToClientsTab && STATE.activeTab !== 'clients') {
        switchTab('clients');
      } else {
        renderClientsTab();
        refreshIcons(document.getElementById('panel-clients'));
      }

      const card = document.getElementById('clientDetailCard');
      if (card && !card.classList.contains('hidden')) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function attachCumulativeShare(list) {
      const totalNet = list.reduce((s, item) => s + (Number(item.netSales) || 0), 0);
      let runningNet = 0;
      return list.map(item => {
        runningNet += Number(item.netSales) || 0;
        const cumSharePct = totalNet > 0 ? Math.min(100, Math.max(0, (runningNet / totalNet) * 100)) : 0;
        return { ...item, cumSharePct };
      });
    }

    function getActiveClientDrilldownContext() {
      const { periodCarryOnly, periodPrevCarry, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      const isMultiFiltered = STATE.clientDetailMode === 'FILTERED' && STATE.selectedGlobalClients.length > 1;
      const targetList = isMultiFiltered ? STATE.selectedGlobalClients : (STATE.selectedClientUnified ? [STATE.selectedClientUnified] : []);
      if (!targetList.length) return null;
      const targetSet = new Set(targetList);
      const allC = periodCarryOnly.filter(r => targetSet.has(r._unified || resolveUnifiedClient(r.rawClient)));
      const allP = isYoyActive ? periodPrevCarry.filter(r => targetSet.has(r._unified || resolveUnifiedClient(r.rawClient))) : [];
      if (!allC.length) return null;
      return { isMultiFiltered, targetList, unified: isMultiFiltered ? null : targetList[0], allC, allP, activeYms, prevYear, isYoyActive };
    }

    function reportClients(data) {
      return data.clients ??= aggregateByClient(data.periodCarryOnly,data.periodPrevCarry);
    }
    function renderClientsTab() {
      renderGlobalClientPopover();
      renderClientRows();
      const activeCtx = getActiveClientDrilldownContext();
      const detailCard = document.getElementById('clientDetailCard'), reopenBtn = document.getElementById('btnReopenFilteredDetail');
      if (activeCtx && !STATE.clientDetailDismissed) { detailCard.classList.remove('hidden'); reopenBtn.classList.add('hidden'); renderClientDetailCard(); }
      else { detailCard.classList.add('hidden'); reopenBtn.classList.toggle('hidden', !(STATE.selectedGlobalClients.length > 0 && STATE.clientDetailDismissed)); }
    }
    function renderClientRows(moreButton = null) {
      const offset = moreButton ? STATE.clientRenderLimit : 0;
      if (moreButton) STATE.clientRenderLimit += TABLE_PAGE_SIZE;
      const data = getFilteredDatasets();
      const { periodCarryOnly, isYoyActive } = data;
      const kw = (document.getElementById('clientSearchInput').value || '').trim().toLowerCase();
      let clients = reportClients(data);

      if (STATE.selectedClientChannelFilter !== 'ALL') clients = clients.filter(c => c.channel === STATE.selectedClientChannelFilter);
      if (kw) clients = clients.filter(c => c.unified.toLowerCase().includes(kw) || c.rawAccounts.some(r => r.toLowerCase().includes(kw)));
      clients = attachCumulativeShare(sortListByColumn(clients, STATE.clientSort));
      updateSortHeaderIndicators('clients', STATE.clientSort);

      const activeCtx = getActiveClientDrilldownContext();
      const highlightedSet = new Set(activeCtx ? activeCtx.targetList : []);
      const visibleClients = clients.slice(0, STATE.clientRenderLimit);
      const colSpan = isYoyActive ? 15 : 13;

      const line=data.clientSpark ??= window.deskSparks(periodCarryOnly,r=>r._unified||resolveUnifiedClient(r.rawClient)); const tbody = document.getElementById('clientsTableBody');
      if (!clients.length) {
        tbody.innerHTML = `<tr><td colspan="${colSpan}" class="py-10 text-center text-slate-400">표시할 거래처 데이터가 없습니다.</td></tr>`;
      } else {
        const rowsHtml = visibleClients.slice(offset).map((c, idx) => `<tr data-unified="${escapeHtml(c.unified)}" class="client-row cursor-pointer ${highlightedSet.has(c.unified) ? 'bg-blue-50/80' : 'hover:bg-slate-50'}"><td class="py-2.5 px-3 text-center font-semibold text-slate-500">${offset + idx + 1}</td><td class="py-2.5 px-2.5 text-center">${renderChannelBadgeHtml(c.channel, true)}</td><td class="py-2.5 px-3 font-bold text-slate-900">${escapeHtml(c.unified)}${c.rawAccounts.length > 1 ? `<span class="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-blue-50 text-blue-700 border border-blue-200">${c.rawAccounts.length}개 통합</span>` : ''}</td><td class="py-2.5 px-2.5 text-right text-slate-600">${fmtNum(c.totalCount)}</td><td class="py-2.5 px-2.5 text-right">${fmtNum(c.normQty)}</td><td class="py-2.5 px-2.5 text-right text-rose-600">${fmtNum(c.returnQty)}</td><td class="py-2.5 px-2.5 text-right">${fmtNum(c.grossSales)}</td><td class="py-2.5 px-2.5 text-right text-rose-600">${fmtNum(c.returnAmt)}</td><td class="py-2.5 px-2.5 text-right font-bold text-blue-900">${fmtNum(c.netSales)}${line(c.unified)}</td><td class="yoy-col ${isYoyActive ? '' : 'hidden'} py-2.5 px-2.5 text-right text-slate-500">${fmtNum(c.prevNetSales)}</td><td class="yoy-col ${isYoyActive ? '' : 'hidden'} py-2.5 px-2.5 text-right">${renderYoyBadgeHtml(c.netSales, c.prevNetSales, isYoyActive)}</td><td class="py-2.5 px-2.5 text-right">${c.retQtyRate.toFixed(2)}%</td><td class="py-2.5 px-2.5 text-right ${c.retAmtRate >= HIGH_RETURN_THRESHOLD ? 'text-rose-600 font-bold' : ''}">${c.retAmtRate.toFixed(2)}%</td><td class="py-2.5 px-2.5 text-right font-medium text-blue-700">${c.sharePct.toFixed(1)}%</td><td class="py-2.5 px-3 text-right font-semibold text-slate-600">${c.cumSharePct.toFixed(1)}%</td></tr>`).join('');
        const moreRowHtml = clients.length > visibleClients.length
          ? `<tr class="bg-slate-50"><td colspan="${colSpan}" class="py-3 text-center"><button type="button" data-more-table="clients" class="btn-load-more-rows btn-std btn-secondary !h-8 !px-4 !text-xs">더 보기 (${visibleClients.length} / ${clients.length}개 표시 중 · +${Math.min(TABLE_PAGE_SIZE, clients.length - visibleClients.length)}개)</button></td></tr>`
          : '';
        if (moreButton) moreButton.closest('tr').outerHTML = rowsHtml + moreRowHtml;
        else tbody.innerHTML = rowsHtml + moreRowHtml;
      }


    }

    function openClientDetail(u) {
      STATE.selectedClientUnified = u;
      STATE.clientDetailMode = STATE.selectedGlobalClients.length > 1 ? 'SINGLE_OVERRIDE' : 'SINGLE';
      STATE.clientDetailDismissed = false; STATE.selectedClientRawAccount = 'ALL'; STATE.selectedClientGroupFilter = 'ALL'; STATE.cdShowAllProducts = false;
      renderClientsTab();
      const card = document.getElementById('clientDetailCard');
      card.classList.remove('hidden'); card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function getClientDetailFilteredData() {
      const ctx = getActiveClientDrilldownContext();
      if (!ctx) return null;
      const { isMultiFiltered, targetList, unified, allC, allP, activeYms, prevYear, isYoyActive } = ctx;
      let fC = allC, fP = allP, accSuffix = '통합 전체';
      if (isMultiFiltered) {
        if (STATE.selectedClientRawAccount.startsWith('UNI:')) {
          const subUni = STATE.selectedClientRawAccount.slice(4);
          fC = allC.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === subUni);
          fP = allP.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === subUni);
          accSuffix = subUni;
        } else accSuffix = `${targetList.length}개사 합산`;
      } else if (STATE.selectedClientRawAccount !== 'ALL') {
        fC = allC.filter(r => r.rawClient === STATE.selectedClientRawAccount);
        fP = allP.filter(r => r.rawClient === STATE.selectedClientRawAccount);
        accSuffix = STATE.selectedClientRawAccount;
      }
      if (STATE.selectedClientGroupFilter !== 'ALL') {
        fC = fC.filter(r => r.group === STATE.selectedClientGroupFilter);
        fP = fP.filter(r => r.group === STATE.selectedClientGroupFilter);
      }
      const baseName = isMultiFiltered ? (targetList.length <= 3 ? targetList.join('+') : `${targetList[0]} 외 ${targetList.length - 1}개사`) : unified;
      const label = `${baseName} (${accSuffix}${STATE.selectedClientGroupFilter === 'ALL' ? '' : ` · ${STATE.selectedClientGroupFilter}`})`;

      let prods = aggregateByProduct(fC, fP, isYoyActive);
      const pKw = (document.getElementById('cdProductSearch').value || '').trim().toLowerCase();
      if (pKw) prods = prods.filter(p => p.name.toLowerCase().includes(pKw) || p.code.toLowerCase().includes(pKw));
      prods = sortListByColumn(prods, STATE.cdProductSort);
      return { isMultiFiltered, targetList, unified, rawAccount: STATE.selectedClientRawAccount, label, allC, allP, fC, fP, prods, activeYms, prevYear, isYoyActive };
    }

    function renderClientDetailCard() {
      const ctx = getActiveClientDrilldownContext();
      if (!ctx) { document.getElementById('clientDetailCard').classList.add('hidden'); return; }
      const { isMultiFiltered, targetList, unified, allC, allP, activeYms, prevYear, isYoyActive } = ctx;

      const backBtn = document.getElementById('btnBackToMultiFiltered');
      if (STATE.clientDetailMode === 'SINGLE_OVERRIDE' && STATE.selectedGlobalClients.length > 1) {
        backBtn.classList.remove('hidden');
        document.getElementById('btnBackToMultiFilteredLabel').textContent = `선택 ${STATE.selectedGlobalClients.length}개사 합산 보기`;
      } else backBtn.classList.add('hidden');

      let accC = allC, accP = allP, baseTitle = '';
      if (isMultiFiltered) {
        const activeSubUni = STATE.selectedClientRawAccount.startsWith('UNI:') ? STATE.selectedClientRawAccount.slice(4) : 'ALL';
        if (activeSubUni !== 'ALL' && !targetList.includes(activeSubUni)) STATE.selectedClientRawAccount = 'ALL';
        accC = STATE.selectedClientRawAccount === 'ALL' ? allC : allC.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === activeSubUni);
        accP = STATE.selectedClientRawAccount === 'ALL' ? allP : allP.filter(r => (r._unified || resolveUnifiedClient(r.rawClient)) === activeSubUni);
        const chPrefix = STATE.selectedClientChannelFilter !== 'ALL' ? `[${STATE.selectedClientChannelFilter} 채널] ` : '';
        const groupTitle = targetList.length <= 3 ? targetList.join(', ') : `${targetList[0]} 외 ${targetList.length - 1}개사`;
        baseTitle = STATE.selectedClientRawAccount === 'ALL' ? `${chPrefix}${groupTitle} (총 ${targetList.length}개사 합산)` : `${chPrefix}${groupTitle} › ${activeSubUni}`;
        document.getElementById('cdRawAccountPills').innerHTML =
          `<button type="button" data-raw="ALL" class="cd-raw-pill btn-std !h-7 !px-2.5 !text-xs ${STATE.selectedClientRawAccount === 'ALL' ? 'btn-primary' : 'btn-secondary'}">선택 전체 합산 (${targetList.length}개사)</button>` +
          targetList.map(uName => `<button type="button" data-raw="UNI:${escapeHtml(uName)}" class="cd-raw-pill btn-std !h-7 !px-2.5 !text-xs ${STATE.selectedClientRawAccount === `UNI:${uName}` ? 'btn-indigo' : 'btn-secondary'}">${escapeHtml(uName)}</button>`).join('');
      } else {
        const rawSet = new Set([...allC.map(r => r.rawClient), ...allP.map(r => r.rawClient)]), raws = [...rawSet].sort();
        if (STATE.selectedClientRawAccount !== 'ALL' && !rawSet.has(STATE.selectedClientRawAccount)) STATE.selectedClientRawAccount = 'ALL';
        accC = STATE.selectedClientRawAccount === 'ALL' ? allC : allC.filter(r => r.rawClient === STATE.selectedClientRawAccount);
        accP = STATE.selectedClientRawAccount === 'ALL' ? allP : allP.filter(r => r.rawClient === STATE.selectedClientRawAccount);
        const chPrefix = STATE.selectedClientChannelFilter !== 'ALL' ? `[${STATE.selectedClientChannelFilter} 채널] ` : '';
        baseTitle = STATE.selectedClientRawAccount === 'ALL' ? `${chPrefix}${unified} (통합 전체)` : `${chPrefix}${unified} › ${STATE.selectedClientRawAccount}`;
        document.getElementById('cdRawAccountPills').innerHTML =
          `<button type="button" data-raw="ALL" class="cd-raw-pill btn-std !h-7 !px-2.5 !text-xs ${STATE.selectedClientRawAccount === 'ALL' ? 'btn-primary' : 'btn-secondary'}">전체 통합 (${raws.length}개)</button>` +
          raws.map(r => `<button type="button" data-raw="${escapeHtml(r)}" class="cd-raw-pill btn-std !h-7 !px-2.5 !text-xs ${STATE.selectedClientRawAccount === r ? 'btn-indigo' : 'btn-secondary'}">${escapeHtml(r)}</button>`).join('');
      }

      const cGroups = aggregateByGroup(accC, accP);
      if (STATE.selectedClientGroupFilter !== 'ALL' && !cGroups.some(g => g.group === STATE.selectedClientGroupFilter)) STATE.selectedClientGroupFilter = 'ALL';
      const fC = STATE.selectedClientGroupFilter === 'ALL' ? accC : accC.filter(r => r.group === STATE.selectedClientGroupFilter);
      const fP = STATE.selectedClientGroupFilter === 'ALL' ? accP : accP.filter(r => r.group === STATE.selectedClientGroupFilter);

      document.getElementById('cdTitle').textContent = STATE.selectedClientGroupFilter === 'ALL' ? baseTitle : `${baseTitle}  [${STATE.selectedClientGroupFilter}]`;
      document.getElementById('cdPeriodBadge').textContent = `${formatActiveYmsLabel(activeYms)} (${STATE.timeGranularity === 'day' ? '일별 보기' : '월별 보기'})`;
      renderStandardKpiRow('cdKpiRow', calcMetrics(fC), calcMetrics(fP), prevYear, isYoyActive, 'blue');

      const ts = buildTimeSeries(fC, fP, activeYms, isYoyActive);
      document.getElementById('cdChartTitle').textContent = ts.granularity === 'day' ? `${formatActiveYmsLabel(activeYms)} 일별 순매출 추이` : '선택 기간 월별 순매출 추이';
      renderHtmlLegendButtons('cdHtmlLegendBar', prevYear, isYoyActive, false);

      document.getElementById('cdChartSideBox').innerHTML = `
        <div class="space-y-2"><div class="flex items-center justify-between"><span class="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">거래처 내 품목그룹 구성</span>${STATE.selectedClientGroupFilter !== 'ALL' ? `<button type="button" data-cd-grp="ALL" class="cd-group-filter-btn text-[11px] font-bold text-blue-600 hover:underline">전체 초기화</button>` : `<span class="text-[11px] text-slate-400">클릭 시 필터링</span>`}</div>
        <div class="max-h-48 overflow-y-auto custom-scroll divide-y divide-slate-100 text-xs tabular-nums">${cGroups.map(g => {
          const isAct = STATE.selectedClientGroupFilter === g.group;
          return `<button type="button" data-cd-grp="${escapeHtml(g.group)}" class="cd-group-filter-btn w-full text-left py-2 px-2 rounded-lg transition-colors ${isAct ? 'bg-indigo-50 ring-1 ring-indigo-300' : 'hover:bg-slate-50'}"><div class="flex items-center justify-between mb-1"><span class="font-bold ${isAct ? 'text-indigo-800' : 'text-slate-800'} truncate">${escapeHtml(g.group)}</span><span class="font-bold text-slate-900">${fmtManWon(g.netSales)}원 <span class="text-slate-400 font-normal">(${g.sharePct.toFixed(1)}%)</span></span></div><div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="h-full ${isAct ? 'bg-indigo-600' : 'bg-blue-500'} rounded-full" style="width:${Math.min(100, Math.max(2, g.sharePct))}%"></div></div></button>`;
        }).join('')}</div></div>
        <div class="pt-2 border-t border-slate-100 flex justify-between text-[11px] text-slate-500 tabular-nums"><span>계정 전체 합계</span><strong class="text-slate-800">${fmtWon(calcMetrics(accC).netSales)}</strong></div>`;

      renderTrendChartInstance('clientDetailTrend', 'chartClientDetailTrend', ts, { prevYear, isYoyActive, isRet: false, barCap: 36, fontSize: 11 });

      let prods = aggregateByProduct(fC, fP, isYoyActive);
      const totalC = prods.length, pKw = (document.getElementById('cdProductSearch').value || '').trim().toLowerCase();
      if (pKw) prods = prods.filter(p => p.name.toLowerCase().includes(pKw) || p.code.toLowerCase().includes(pKw));
      prods = sortListByColumn(prods, STATE.cdProductSort);
      updateSortHeaderIndicators('cdProduct', STATE.cdProductSort);
      const disp = STATE.cdShowAllProducts ? prods : prods.slice(0, 10);

      document.getElementById('cdProductListTitle').textContent = STATE.cdShowAllProducts ? '전체 출고 품목 리스트' : '주력 품목 TOP 10';
      document.getElementById('cdProductCountBadge').textContent = `총 ${totalC}개`;
      document.getElementById('btnToggleCdAllProducts').textContent = STATE.cdShowAllProducts ? 'TOP 10만 보기' : `전체 보기 (${totalC}개)`;
      document.getElementById('cdProductTbody').innerHTML = !disp.length
        ? `<tr><td colspan="${isYoyActive ? 6 : 5}" class="py-6 text-center text-slate-400">일치하는 품목이 없습니다.</td></tr>`
        : disp.map(p => `<tr class="hover:bg-blue-50/50"><td class="py-2 px-2.5"><button type="button" data-code="${escapeHtml(p.code)}" class="open-product-modal text-left font-semibold text-blue-700 hover:underline">${escapeHtml(p.name)}</button><div class="text-[10px] text-slate-400 font-mono">${escapeHtml(p.code)} · ${escapeHtml(p.group)}</div></td><td class="py-2 px-2 text-right">${fmtNum(p.normQty)}</td><td class="py-2 px-2 text-right text-rose-600">${fmtNum(p.returnQty)}</td><td class="py-2 px-2 text-right font-bold">${fmtNum(p.netSales)}</td><td class="yoy-col ${isYoyActive ? '' : 'hidden'} py-2 px-2 text-right">${renderYoyBadgeHtml(p.netSales, p.prevNetSales, isYoyActive)}</td><td class="py-2 px-2.5 text-right ${p.retAmtRate >= HIGH_RETURN_THRESHOLD ? 'text-rose-600 font-bold' : ''}">${p.retAmtRate.toFixed(1)}%</td></tr>`).join('');

      let retP = aggregateByProduct(fC, fP, isYoyActive).filter(p => p.returnCount > 0 || p.returnQty > 0);
      retP = sortListByColumn(retP, STATE.cdReturnSort).slice(0, 15);
      updateSortHeaderIndicators('cdReturn', STATE.cdReturnSort);
      document.getElementById('cdReturnTbody').innerHTML = !retP.length
        ? `<tr><td colspan="5" class="py-6 text-center text-slate-400">반품 내역이 없습니다.</td></tr>`
        : retP.map(p => `<tr data-code="${escapeHtml(p.code)}" class="cd-return-row cursor-pointer hover:bg-rose-50/60 transition-colors"><td class="py-2 px-2.5"><button type="button" data-code="${escapeHtml(p.code)}" class="open-product-modal text-left font-medium text-slate-800 hover:text-blue-700 hover:underline">${escapeHtml(p.name)}</button></td><td class="py-2 px-2 text-right font-semibold text-rose-600">${fmtNum(p.returnQty)}</td><td class="py-2 px-2 text-right text-rose-600">${fmtNum(p.returnAmt)}</td><td class="py-2 px-2 text-right font-bold ${p.retAmtRate >= HIGH_RETURN_THRESHOLD ? 'text-rose-600' : ''}">${p.retAmtRate.toFixed(1)}%</td><td class="py-2 px-2 text-center"><button type="button" data-code="${escapeHtml(p.code)}" class="btn-open-prod-ret-reason px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100">사유</button></td></tr>`).join('');
    }

    