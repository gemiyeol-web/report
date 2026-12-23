function reportCalendar(rows) {
      const cached = calendarCache.get(rows);
      if (cached && cached.length === rows.length && cached.rev === STATE.dataRev) return cached;
      const byYear = new Map(), months = new Set(), yms = new Set();
      for (const {year, mm, ym} of rows) {
        if (!byYear.has(year)) byYear.set(year, new Set());
        byYear.get(year).add(mm);
        months.add(mm);
        yms.add(ym);
      }
      byYear.set('ALL', months);
      const calendar = {length:rows.length, rev:STATE.dataRev, byYear, yms:[...yms].sort()};
      calendarCache.set(rows, calendar);
      return calendar;
    }
    function getCombinedSourceRows() {
      const base = Array.isArray(STATE.allRows) ? STATE.allRows : [];
      if (!STATE.includeForecast || !STATE.forecastItems?.length) return base;
      const activeFc = STATE.forecastItems.filter(f => f && f.enabled !== false && f.date);
      if (!activeFc.length) return base;

      const cacheKey = `${STATE.dataRev}|${STATE.includeForecast}|${activeFc.map(f => `${f.id}:${f.date}:${f.netSales}:${f.qty}:${f.unifiedClient}:${f.group}`).join(';')}`;
      if (COMBINED_ROWS_CACHE.key === cacheKey) return COMBINED_ROWS_CACHE.rows;

      const virtualRows = activeFc.map(f => {
        const dt = String(f.date), amt = Number(f.netSales) || 0, uClient = String(f.unifiedClient || '').trim();
        const rawC = uClient ? `__FC_UNI__:${uClient}` : '마감 예상매출';
        const info = resolveClientInfo(rawC);
        return {
          date: dt, ym: f.ym || dt.slice(0, 7), year: f.year || dt.slice(0, 4), mm: f.mm || dt.slice(5, 7), day: f.day || dt.slice(8, 10),
          group: f.group || '마감예상', outNo: 'FORECAST', rawClient: rawC, displayRawClient: uClient ? `${uClient} (마감예상)` : '마감 예상매출',
          _unified: info.unified, _channel: info.channel, _matched: true,
          code: `FC-${f.id}`, name: `[예상매출] ${f.memo || '마감 예상분'}`, deliveryType: '예상',
          isReturn: false, isForecast: true, forecastId: f.id, forecastMemo: f.memo || '',
          qty: Number(f.qty) || 0, unitPrice: 0, supplyAmt: amt, vatAmt: Math.round(amt * 1.1),
          note: `[마감예상] ${f.memo || ''}`, carryType: 'NORMAL'
        };
      });
      const rows = [...base, ...virtualRows];
      COMBINED_ROWS_CACHE = { key: cacheKey, rows };
      return rows;
    }

    async function handleExcelFilesUpload(fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      let incoming = [];
      for (const f of files) {
        try { incoming = incoming.concat(parseErpWorkbook(await f.arrayBuffer())); }
        catch (err) { showToast(`[${f.name}] 파싱 오류: ${err.message}`, 'error'); }
      }
      if (!incoming.length) { showToast('유효한 출고 데이터를 찾지 못했습니다.', 'error'); return; }
if(files.some(f=>f.name==='납품출고_붙여넣기.xlsx')){
 const months=[...new Set(incoming.map(r=>r.ym))].sort();
 if(STATE.allRows.some(r=>months.includes(r.ym))&&!window.confirm(months.join(', ')+' 매출 전체를 공유 표로 교체합니다. 해당 월 전체 자료가 맞나요?'))return;
}
return applyErpRows(incoming);
}
async function applyErpRows(incoming){

      const ymSet = new Set(incoming.map(r => r.ym));
      STATE.allRows = [...STATE.allRows.filter(r => !ymSet.has(r.ym)), ...incoming];
      STATE.latestShipDate = computeLatestShipDate(STATE.allRows);
      STATE.lastUpdatedAt = formatNowTimestamp();

      let disabledFcCount = 0;
      STATE.forecastItems.forEach(fc => {
        const fcYm = fc.ym || String(fc.date || '').slice(0, 7);
        if (fc.enabled !== false && ymSet.has(fcYm)) { fc.enabled = false; disabledFcCount++; }
      });
      if (disabledFcCount > 0) localStorage.setItem(STORAGE_KEY_FORECASTS, JSON.stringify(STATE.forecastItems));

      precomputeClientMappings();
      rebuildUniqueRawClientsCache();
      await saveStateToIndexedDB(STATE.allRows, { latestShipDate: STATE.latestShipDate, lastUpdatedAt: STATE.lastUpdatedAt });

      const yrs = [...new Set(incoming.map(r => r.year))].sort();
      syncYearsState(yrs[yrs.length - 1]);
      refreshAllViews();
      showToast(disabledFcCount > 0 ? `${fmtNum(incoming.length)}건 반영 완료 (중복 방지를 위해 해당 월 예상매출 ${disabledFcCount}건 자동 해제됨)` : `${fmtNum(incoming.length)}건의 출고 데이터가 반영되었습니다.`, 'success');
    }

    function quickMonthGroups(available) {
  const months = [...available].sort();
  const result = {ALL:[], LAST3:months.slice(-3), H1:months.filter(m=>+m<=6), H2:months.filter(m=>+m>6)};
  for(let q=1; q<=4; q++) result['Q'+q] = months.filter(m=>Math.ceil(+m/3)===q);
  return result;
}
function updateQuickPeriod(available) {
  const select = document.getElementById('quickPeriodSelect');
  const options = quickMonthGroups(available);
  const key = select.value;
  for (const item of select.options) {
    item.disabled = !!item.value && item.value!=='ALL' && !options[item.value]?.length;
  }
  if (!key) return;
  const chosen = options[key];
  if (key!=='ALL' && !chosen?.length) {
    select.value = '';
    STATE.selectedMonths = [];
    showToast('선택한 기간에 데이터가 없어 전체 월을 표시합니다.', 'info');
  } else {
    STATE.selectedMonths = chosen.slice();
  }
  STATE.lastClickedMonth = null;
}

    function syncYearsState(preferredYear = null) {
      const combined = getCombinedSourceRows();
      STATE.availableYears = [...new Set(combined.map(r => r.year))].sort();
      if (!STATE.availableYears.length) { STATE.selectedYear = 'ALL'; STATE.selectedMonths = []; return; }
      if (preferredYear && STATE.availableYears.includes(preferredYear)) STATE.selectedYear = preferredYear;
      else if (STATE.selectedYear !== 'ALL' && !STATE.availableYears.includes(STATE.selectedYear)) STATE.selectedYear = STATE.availableYears[STATE.availableYears.length - 1];
      const validMM = new Set((STATE.selectedYear === 'ALL' ? combined : combined.filter(r => r.year === STATE.selectedYear)).map(r => r.mm));
      STATE.selectedMonths = STATE.selectedMonths.filter(mm => validMM.has(mm));
      updateQuickPeriod(validMM);
      if(!validMM.has(STATE.lastClickedMonth)) STATE.lastClickedMonth=null;
    }

    /* ===== [SEC-04] 동기간(YoY) 매칭, ABC 등급 산출 및 단일 순회 집계 엔진 ===== */
    function applyCarryoverFilter(rows) {
      if (STATE.carryoverMode === 'EXCLUDE_ZERO') return rows.filter(r => r.carryType !== 'ZERO_LOGISTICS');
      if (STATE.carryoverMode === 'ONLY_CARRY') return rows.filter(r => r.carryType !== 'NORMAL');
      return rows;
    }

    function getFilteredDatasets() {
      const combined = getCombinedSourceRows();
      const cacheKey = `${STATE.dataRev}|${combined.length}|${STATE.selectedYear}|${STATE.selectedMonths.join(',')}|${STATE.carryoverMode}|${STATE.compareYoy}|${STATE.includeForecast}`;
      if (FILTER_CACHE.key === cacheKey && FILTER_CACHE.value) return FILTER_CACHE.value;

      const yearRows = STATE.selectedYear === 'ALL' ? combined : combined.filter(r => r.year === STATE.selectedYear);
      const monthSet = STATE.selectedMonths.length > 0 ? new Set(STATE.selectedMonths) : null;
      const periodOnly = monthSet ? yearRows.filter(r => monthSet.has(r.mm)) : yearRows;
      const periodCarryOnly = applyCarryoverFilter(periodOnly);
      const rawPeriodCurr = periodOnly;
      const curr = periodCarryOnly;

      const ymSet = new Set(), mmSet = new Set();
      for (const r of periodOnly) { ymSet.add(r.ym); mmSet.add(r.mm); }
      const activeYms = [...ymSet].sort();

      let prev = [], periodPrevCarry = [], prevYear = null, isYoyActive = false;
      if (STATE.compareYoy && STATE.selectedYear !== 'ALL') {
        prevYear = String(Number(STATE.selectedYear) - 1);
        const prevAll = combined.filter(r => r.year === prevYear);
        if (prevAll.length > 0) {
          isYoyActive = true;
          periodPrevCarry = applyCarryoverFilter(prevAll.filter(r => mmSet.has(r.mm)));
          prev = periodPrevCarry;
        }
      }
      const val = { curr, prev, rawPeriodCurr, periodOnly, periodCarryOnly, periodPrevCarry, activeYms, activeMMList: [...mmSet].sort(), prevYear, isYoyActive };
      FILTER_CACHE = { key: cacheKey, value: val };
      return val;
    }

    function calcMetrics(rows) {
      let grossSales = 0, returnAmt = 0, normQty = 0, returnQty = 0, normCount = 0, returnCount = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r.isReturn) { returnAmt += Math.abs(r.supplyAmt); returnQty += Math.abs(r.qty); returnCount++; }
        else { grossSales += r.supplyAmt; normQty += r.qty; normCount++; }
      }
      const netSales = grossSales - returnAmt;
      return {
        grossSales, returnAmt, netSales, normQty, returnQty, netQty: normQty - returnQty,
        normCount, returnCount, totalCount: normCount + returnCount,
        retQtyRate: normQty > 0 ? (returnQty / normQty) * 100 : 0,
        retAmtRate: grossSales > 0 ? (returnAmt / grossSales) * 100 : 0
      };
    }

    function aggregateByClient(currRows, prevRows) {
      const map = new Map();
      for (const r of currRows) {
        const u = r._unified || resolveUnifiedClient(r.rawClient);
        const ch = r._channel || resolveClientInfo(r.rawClient).channel;
        let it = map.get(u);
        if (!it) { it = { unified: u, channel: ch, rawAccounts: new Set(), currRows: [], prevRows: [] }; map.set(u, it); }
        it.rawAccounts.add(r.displayRawClient || r.rawClient);
        if (it.channel === '기타' && ch !== '기타') it.channel = ch;
        it.currRows.push(r);
      }
      for (const r of prevRows) {
        const it = map.get(r._unified || resolveUnifiedClient(r.rawClient));
        if (it) it.prevRows.push(r);
      }
      const totalNet = calcMetrics(currRows).netSales;
      return [...map.values()].map(it => {
        const m = calcMetrics(it.currRows), pm = calcMetrics(it.prevRows);
        return { unified: it.unified, channel: it.channel, rawAccounts: [...it.rawAccounts].sort(), ...m, prevNetSales: pm.netSales, yoyDiff: m.netSales - pm.netSales, sharePct: totalNet > 0 ? (m.netSales / totalNet) * 100 : 0 };
      }).sort((a, b) => b.netSales - a.netSales);
    }

    function computeProductAbcMap(rows) {
      const map = new Map();
      for (const r of rows) map.set(r.code, (map.get(r.code) || 0) + (r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt));
      const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);
      const positiveTotal = sorted.reduce((s, [, v]) => s + (v > 0 ? v : 0), 0);
      let cum = 0;
      const abcMap = new Map();
      for (const [code, net] of sorted) {
        if (positiveTotal <= 0 || net <= 0) abcMap.set(code, { grade: 'C', cumSharePct: 100 });
        else {
          const prevPct = (cum / positiveTotal) * 100;
          cum += net;
          abcMap.set(code, { grade: prevPct < 70 ? 'A' : (prevPct < 90 ? 'B' : 'C'), cumSharePct: (cum / positiveTotal) * 100 });
        }
      }
      return abcMap;
    }

    