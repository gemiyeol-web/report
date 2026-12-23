function aggregateByProduct(currRows, prevRows, isYoyActive = false, abcMap = null) {
      const effectiveAbcMap = abcMap || computeProductAbcMap(currRows);
      const totalNet = calcMetrics(currRows).netSales;
      const map = new Map();
      for (const r of currRows) {
        let it = map.get(r.code);
        if (!it) { it = { code: r.code, name: r.name, group: r.group, rawGroups: new Set(), currRows: [], prevRows: [] }; map.set(r.code, it); }
        if (r.rawGroup) it.rawGroups.add(r.rawGroup);
        it.currRows.push(r);
      }
      for (const r of prevRows) { const it = map.get(r.code); if (it) it.prevRows.push(r); }
      return [...map.values()].map(it => {
        const m = calcMetrics(it.currRows), pm = calcMetrics(it.prevRows);
        const abcGrade = (effectiveAbcMap.get(it.code) || { grade: 'C' }).grade;
        return {
          code: it.code, name: it.name, group: it.group, rawGroup: [...it.rawGroups].join(', '), abcGrade,
          isHighReturnWarn: abcGrade === 'A' && (m.retAmtRate > ABC_A_WARN_RETURN_THRESHOLD || m.retQtyRate > ABC_A_WARN_RETURN_THRESHOLD),
          ...m, prevNetSales: pm.netSales, yoyDiff: m.netSales - pm.netSales,
          sharePct: totalNet > 0 ? (m.netSales / totalNet) * 100 : 0,
          isNew: isYoyActive && pm.grossSales === 0 && pm.returnAmt === 0 && (m.grossSales > 0 || m.returnAmt > 0)
        };
      }).sort((a, b) => b.netSales - a.netSales);
    }

    function aggregateByGroup(currRows, prevRows) {
      const map = new Map();
      for (const r of currRows) {
        let it = map.get(r.group);
        if (!it) { it = { group: r.group, codes: new Set(), currRows: [], prevRows: [] }; map.set(r.group, it); }
        it.codes.add(r.code); it.currRows.push(r);
      }
      for (const r of prevRows) { const it = map.get(r.group); if (it) it.prevRows.push(r); }
      const totalNet = calcMetrics(currRows).netSales;
      return [...map.values()].map(it => {
        const m = calcMetrics(it.currRows), pm = calcMetrics(it.prevRows);
        return { group: it.group, productCount: it.codes.size, ...m, prevNetSales: pm.netSales, yoyDiff: m.netSales - pm.netSales, sharePct: totalNet > 0 ? (m.netSales / totalNet) * 100 : 0 };
      }).sort((a, b) => b.netSales - a.netSales);
    }

    function aggregateByChannel(currRows, prevRows) {
      const map = new Map();
      for (const r of currRows) {
        const ch = r._channel || resolveClientInfo(r.rawClient).channel;
        let it = map.get(ch);
        if (!it) { it = { channel: ch, currRows: [], prevRows: [] }; map.set(ch, it); }
        it.currRows.push(r);
      }
      for (const r of prevRows) {
        const it = map.get(r._channel || resolveClientInfo(r.rawClient).channel);
        if (it) it.prevRows.push(r);
      }
      const totalNet = calcMetrics(currRows).netSales;
      return [...map.values()].map(it => {
        const m = calcMetrics(it.currRows), pm = calcMetrics(it.prevRows);
        return { channel: it.channel, ...m, prevNetSales: pm.netSales, yoyDiff: m.netSales - pm.netSales, sharePct: totalNet > 0 ? (m.netSales / totalNet) * 100 : 0 };
      }).sort((a, b) => b.netSales - a.netSales);
    }

    /* 단일 순회(Single-Pass) 시계열 집계 엔진 */
    function buildTimeSeries(currRows, prevRows, activeYms, isYoyActive, forceGranularity = null) {
      const gran = forceGranularity || STATE.timeGranularity || 'month';
      const accum = (map, key, r) => {
        let b = map.get(key);
        if (!b) { b = { gross: 0, ret: 0, normQty: 0, retQty: 0 }; map.set(key, b); }
        if (r.isReturn) { b.ret += Math.abs(r.supplyAmt); b.retQty += Math.abs(r.qty); }
        else { b.gross += r.supplyAmt; b.normQty += r.qty; }
      };
      const finalize = (keys, labelFn, currMap, prevMap, prevKeyFn) => {
        const gross = [], ret = [], net = [], normQty = [], retQty = [], netQty = [], retRate = [], prevNet = [];
        for (const k of keys) {
          const c = currMap.get(k) || { gross: 0, ret: 0, normQty: 0, retQty: 0 };
          gross.push(c.gross); ret.push(c.ret); net.push(c.gross - c.ret);
          normQty.push(c.normQty); retQty.push(c.retQty); netQty.push(c.normQty - c.retQty);
          retRate.push(c.gross > 0 ? Number(((c.ret / c.gross) * 100).toFixed(2)) : 0);
          if (isYoyActive) {
            const p = prevMap.get(prevKeyFn(k)) || { gross: 0, ret: 0 };
            prevNet.push(p.gross - p.ret);
          }
        }
        return { granularity: gran, labels: keys.map(labelFn), gross, ret, net, normQty, retQty, netQty, retRate, prevNet };
      };

      const currMap = new Map(), prevMap = new Map();
      if (gran === 'day') {
        const isSingleMonth = activeYms.length === 1;
        const targetMm = (activeYms[0] || '').slice(5, 7);
        if (isSingleMonth) {
          for (const r of currRows) accum(currMap, r.day, r);
          if (isYoyActive) for (const r of prevRows) if (r.mm === targetMm) accum(prevMap, r.day, r);
          const keys = [...new Set([...currMap.keys(), ...prevMap.keys()])].sort();
          return finalize(keys, d => `${targetMm}/${d}`, currMap, prevMap, d => d);
        } else {
          if (isYoyActive) {
            for (const r of currRows) accum(currMap, `${r.mm}-${r.day}`, r);
            for (const r of prevRows) accum(prevMap, `${r.mm}-${r.day}`, r);
            const keys = [...new Set([...currMap.keys(), ...prevMap.keys()])].sort();
            return finalize(keys, md => md, currMap, prevMap, md => md);
          }
          for (const r of currRows) accum(currMap, r.date, r);
          const keys = [...currMap.keys()].sort();
          const multiYear = new Set(keys.map(k => k.slice(0, 4))).size > 1;
          return finalize(keys, dt => multiYear ? dt.slice(2) : dt.slice(5), currMap, prevMap, dt => dt.slice(5));
        }
      }
      for (const r of currRows) accum(currMap, r.ym, r);
      if (isYoyActive) for (const r of prevRows) accum(prevMap, r.mm, r);
      const yms = [...activeYms].sort();
      return finalize(yms, ym => ym, currMap, prevMap, ym => ym.slice(5, 7));
    }

    function sortListByColumn(list, sortObj) {
      const { key, dir } = sortObj || { key: 'netSales', dir: 'desc' };
      const mult = dir === 'asc' ? 1 : -1;
      return [...list].sort((a, b) => {
        const va = a[key], vb = b[key];
        if (typeof va === 'string' || typeof vb === 'string') return String(va ?? '').localeCompare(String(vb ?? ''), 'ko') * mult;
        return ((Number(va) || 0) - (Number(vb) || 0)) * mult;
      });
    }

    function updateSortHeaderIndicators(tableName, sortObj) {
      document.querySelectorAll(`th[data-sort-table="${tableName}"]`).forEach(th => {
        const arrow = th.querySelector('.sort-arrow');
        if (!arrow) return;
        const active = th.dataset.sortKey === sortObj.key;
        arrow.textContent = active ? (sortObj.dir === 'asc' ? '▲' : '▼') : '⇅';
        arrow.className = active ? 'sort-arrow ml-1 text-blue-600 font-bold' : 'sort-arrow ml-1 text-slate-300';
      });
    }

    function updateGranularityButtonsUI() {
      document.querySelectorAll('.gran-mode-btn').forEach(btn => {
        const active = btn.dataset.gran === STATE.timeGranularity;
        btn.className = `gran-mode-btn px-2.5 py-1 rounded-md text-xs transition-all ${active ? 'font-bold bg-blue-600 text-white shadow-sm' : 'font-medium text-slate-600 hover:text-slate-900'}`;
      });
    }

    /* ===== [SEC-05] 메인 컨트롤러 (활성 탭 지연 렌더링) & 상단 필터 렌더링 ===== */
    function renderActiveTabOnly() {
      const tab = STATE.activeTab;
      if (tab === 'dashboard') { renderDashboard(); STATE.dirtyTabs.dashboard = false; }
      else if (tab === 'clients') { renderClientsTab(); STATE.dirtyTabs.clients = false; }
      else if (tab === 'products') { renderProductsTab(); STATE.dirtyTabs.products = false; }
      else if (tab === 'settings') { renderSettingsHubCards(); renderUnmappedClientsCard(); renderSettingsSummary(); STATE.dirtyTabs.settings = false; }
      const panelEl = document.getElementById(`panel-${tab}`);
      refreshIcons(panelEl || document);
    }

    function refreshAllViews() {
      FILTER_CACHE.key = '';
      STATE.clientRenderLimit = TABLE_PAGE_SIZE;
      STATE.productRenderLimit = TABLE_PAGE_SIZE;
      STATE.dirtyTabs = { dashboard: true, clients: true, products: true, settings: true };

      const combined = getCombinedSourceRows();
      const hasData = combined.length > 0;
      document.getElementById('emptyStateHero').classList.toggle('hidden', hasData);
      document.getElementById('periodFilterBar').classList.toggle('hidden', !hasData);
      if(!hasData) { document.getElementById('quickPeriodSelect').value=''; STATE.lastClickedMonth=null; }
      document.getElementById('btnHeaderResetSales').disabled = STATE.allRows.length === 0;
      document.getElementById('btnOpenPptModal').disabled = !hasData;
      document.getElementById('btnDownloadExcel').disabled = !hasData;
      updateGranularityButtonsUI();

      const refBadge = document.getElementById('headerRefDateBadge'), statusEl = document.getElementById('headerDatasetStatus');
      if (!hasData) {
        refBadge.classList.add('hidden');
        statusEl.textContent = 'ERP 납품출고처리현황 엑셀 파일을 업로드해 주세요. (브라우저 자동 저장)';
      } else {
        refBadge.classList.remove('hidden');
        refBadge.textContent = `데이터 기준일: ${STATE.latestShipDate || '-'}${STATE.lastUpdatedAt ? ` (업데이트: ${STATE.lastUpdatedAt})` : ''}`;
        const sum = STATE.availableYears.map(y => `${y}년(${reportCalendar(combined).byYear.get(y)?.size || 0}개월)`).join(' · ');
        statusEl.textContent = `저장 데이터: ${sum}  |  총 ${fmtNum(STATE.allRows.length)}건`;
      }

      renderPeriodFilterBar();
      renderCarryoverPopover();
      const { isYoyActive } = getFilteredDatasets();
      document.querySelectorAll('th.yoy-col').forEach(el => el.classList.toggle('hidden', !isYoyActive));

      renderActiveTabOnly();
      syncAllSearchClearButtons();
    }

    function getChannelFilteredClientsList() {
      let list = reportClients(getFilteredDatasets());
      if (STATE.selectedClientChannelFilter !== 'ALL') list = list.filter(c => c.channel === STATE.selectedClientChannelFilter);
      return list;
    }

    function renderGlobalClientPopover() {
      const chFilterSel = document.getElementById('clientChannelFilterSelect');
      if (chFilterSel) {
        if (STATE.selectedClientChannelFilter !== 'ALL' && !STATE.channels.includes(STATE.selectedClientChannelFilter)) STATE.selectedClientChannelFilter = 'ALL';
        chFilterSel.innerHTML = `<option value="ALL">전체 채널</option>` + STATE.channels.map(ch => `<option value="${escapeHtml(ch)}" ${STATE.selectedClientChannelFilter === ch ? 'selected' : ''}>${escapeHtml(ch)}</option>`).join('');
      }
      const btn = document.getElementById('btnGlobalClientMenu'), lbl = document.getElementById('btnGlobalClientMenuLabel'), sel = STATE.selectedGlobalClients;
      btn.className = `btn-std ${sel.length ? 'btn-primary' : 'btn-secondary'} !h-9 !px-3 !text-xs`;
      lbl.textContent = !sel.length ? '분석 대상 거래처 선택: 전체 ▾' : (sel.length === 1 ? `선택 거래처: ${sel[0]} ▾` : `선택 거래처: ${sel[0]} 외 ${sel.length - 1}곳 ▾`);

      const scopeNote = document.getElementById('globalClientChannelScopeNote');
      if (scopeNote) scopeNote.textContent = STATE.selectedClientChannelFilter === 'ALL' ? '표시 범위: 전체 유통채널' : `표시 범위: [${STATE.selectedClientChannelFilter}] 채널 소속 거래처`;

      const channelClients = getChannelFilteredClientsList();
      const kw = (document.getElementById('globalClientSearchInput')?.value || '').trim().toLowerCase();
      const filtered = kw ? channelClients.filter(c => c.unified.toLowerCase().includes(kw)) : channelClients;
      const selSet = new Set(sel);
      const listEl = document.getElementById('globalClientCheckboxList');
      if (!listEl) return;
      listEl.innerHTML = !filtered.length
        ? `<p class="py-4 text-center text-slate-400">일치하는 거래처가 없습니다.</p>`
        : filtered.map(c => `<label class="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-slate-50 cursor-pointer"><span class="flex items-center gap-2 min-w-0"><input type="checkbox" value="${escapeHtml(c.unified)}" ${selSet.has(c.unified) ? 'checked' : ''} class="global-client-chk rounded text-blue-600" /><span class="font-medium text-slate-800 truncate">${escapeHtml(c.unified)}</span></span><span class="flex items-center gap-1.5 shrink-0">${renderChannelBadgeHtml(c.channel)}<span class="text-[11px] text-slate-400 tabular-nums">${fmtManWon(c.netSales)}원</span></span></label>`).join('');
    }

    