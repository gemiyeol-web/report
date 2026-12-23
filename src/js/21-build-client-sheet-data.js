function buildClientSheetData(curr, prev, isYoyActive) {
      const clients = attachCumulativeShare(aggregateByClient(curr, prev)), tot = calcMetrics(curr), pTot = calcMetrics(prev);
      const cols = [
        { key: 'rank', header: '순위', align: 'center', minW: 7 },
        { key: 'channel', header: '유통채널', align: 'center', minW: 12 },
        { key: 'unified', header: '통합거래처명', minW: 18 },
        { key: 'rawAccounts', header: '원본계정목록', minW: 22, maxW: 40 },
        { key: 'totalCount', header: '출고건수', type: 'int', minW: 10 },
        ...commonMetricCols(isYoyActive, true)
      ];
      const rows = clients.map((c, i) => ({
        rank: i + 1,
        channel: c.channel,
        unified: c.unified,
        rawAccounts: (c.rawAccounts || []).join(', '),
        totalCount: c.totalCount,
        normQty: c.normQty,
        returnQty: c.returnQty,
        netSales: Math.round(c.netSales),
        grossSales: Math.round(c.grossSales),
        returnAmt: Math.round(c.returnAmt),
        prevNetSales: Math.round(c.prevNetSales),
        yoyDiff: Math.round(c.yoyDiff),
        retQtyRate: Number(c.retQtyRate.toFixed(2)),
        retAmtRate: Number(c.retAmtRate.toFixed(2)),
        sharePct: Number(c.sharePct.toFixed(2)),
        cumSharePct: Number(c.cumSharePct.toFixed(2))
      }));
      const totalRow = {
        rank: '합계',
        channel: '',
        unified: `총 ${clients.length}개 거래처`,
        rawAccounts: '',
        totalCount: tot.totalCount,
        normQty: tot.normQty,
        returnQty: tot.returnQty,
        netSales: Math.round(tot.netSales),
        grossSales: Math.round(tot.grossSales),
        returnAmt: Math.round(tot.returnAmt),
        prevNetSales: Math.round(pTot.netSales),
        yoyDiff: Math.round(tot.netSales - pTot.netSales),
        retQtyRate: Number(tot.retQtyRate.toFixed(2)),
        retAmtRate: Number(tot.retAmtRate.toFixed(2)),
        sharePct: 100,
        cumSharePct: 100
      };
      return { cols, rows, totalRow };
    }

    function buildProductSheetData(prods, isYoyActive) {
      const enriched = attachCumulativeShare(prods);
      const totNormQty = enriched.reduce((s, p) => s + p.normQty, 0), totRetQty = enriched.reduce((s, p) => s + p.returnQty, 0), totNet = enriched.reduce((s, p) => s + p.netSales, 0), totGross = enriched.reduce((s, p) => s + p.grossSales, 0), totRetAmt = enriched.reduce((s, p) => s + p.returnAmt, 0), totPrevNet = enriched.reduce((s, p) => s + p.prevNetSales, 0);
      const cols = [{ key: 'rank', header: '순위', align: 'center', minW: 7 }, { key: 'abcGrade', header: 'ABC등급', align: 'center', minW: 10 }, { key: 'code', header: '품목코드', align: 'center', minW: 15 }, { key: 'name', header: '품명', minW: 28, maxW: 46 }, { key: 'group', header: '품목그룹', align: 'center', minW: 13 }, ...(isYoyActive ? [{ key: 'isNew', header: '신규구분', align: 'center', minW: 10 }] : []), ...commonMetricCols(isYoyActive, true)];
      const rows = enriched.map((p, i) => ({ rank: i + 1, abcGrade: `${p.abcGrade || 'C'}등급`, code: p.code, name: p.name, group: p.group, isNew: p.isNew ? 'NEW' : '', normQty: p.normQty, returnQty: p.returnQty, netSales: Math.round(p.netSales), grossSales: Math.round(p.grossSales), returnAmt: Math.round(p.returnAmt), prevNetSales: Math.round(p.prevNetSales), yoyDiff: Math.round(p.yoyDiff), retQtyRate: Number(p.retQtyRate.toFixed(2)), retAmtRate: Number(p.retAmtRate.toFixed(2)), sharePct: Number((p.sharePct || 0).toFixed(2)), cumSharePct: Number((p.cumSharePct || 0).toFixed(2)) }));
      const totalRow = { rank: '합계', abcGrade: '', code: '', name: `총 ${enriched.length}개 품목`, group: '', isNew: '', normQty: totNormQty, returnQty: totRetQty, netSales: Math.round(totNet), grossSales: Math.round(totGross), returnAmt: Math.round(totRetAmt), prevNetSales: Math.round(totPrevNet), yoyDiff: Math.round(totNet - totPrevNet), retQtyRate: totNormQty > 0 ? Number(((totRetQty / totNormQty) * 100).toFixed(2)) : 0, retAmtRate: totGross > 0 ? Number(((totRetAmt / totGross) * 100).toFixed(2)) : 0, sharePct: 100, cumSharePct: 100 };
      return { cols, rows, totalRow };
    }

    /* 제품별 월별·일별 순판매수량(정상-반품) 크로스탭 시트 데이터 빌더 */
    function buildProductQtyCrosstabSheetData(prods, sourceRows, bucketType = 'month', fallbackYms = []) {
      const bucketSet = new Set(bucketType === 'month' ? fallbackYms : []);
      const prodMatrix = new Map();
      for (const r of sourceRows) {
        const bKey = bucketType === 'month' ? r.ym : r.date;
        if (!bKey) continue;
        bucketSet.add(bKey);
        let pMap = prodMatrix.get(r.code);
        if (!pMap) { pMap = new Map(); prodMatrix.set(r.code, pMap); }
        const netQ = r.isReturn ? -Math.abs(r.qty) : r.qty;
        pMap.set(bKey, (pMap.get(bKey) || 0) + netQ);
      }
      const buckets = [...bucketSet].sort();
      const cols = [
        { key: 'rank', header: '순위', align: 'center', minW: 7 },
        { key: 'abcGrade', header: 'ABC등급', align: 'center', minW: 10 },
        { key: 'code', header: '품목코드', align: 'center', minW: 15 },
        { key: 'name', header: '품명', minW: 28, maxW: 44 },
        { key: 'group', header: '품목그룹', align: 'center', minW: 13 },
        ...buckets.map(b => ({ key: `b_${b}`, header: b, type: 'int', negativeRed: true, minW: bucketType === 'month' ? 11 : 12 })),
        { key: 'totalQty', header: '합계 순판매수량', type: 'int', highlight: true, negativeRed: true, minW: 15 }
      ];
      const bucketTotals = new Map();
      let grandTotalQty = 0;
      const rows = prods.map((p, idx) => {
        const pMap = prodMatrix.get(p.code);
        let rowSum = 0;
        const rowObj = { rank: idx + 1, abcGrade: `${p.abcGrade || 'C'}등급`, code: p.code, name: p.name, group: p.group };
        for (const b of buckets) {
          const v = Math.round(pMap?.get(b) || 0);
          rowObj[`b_${b}`] = v;
          rowSum += v;
          bucketTotals.set(b, (bucketTotals.get(b) || 0) + v);
        }
        rowObj.totalQty = rowSum;
        grandTotalQty += rowSum;
        return rowObj;
      });
      const totalRow = { rank: '합계', abcGrade: '', code: '', name: `총 ${prods.length}개 품목`, group: '', totalQty: grandTotalQty };
      for (const b of buckets) totalRow[`b_${b}`] = bucketTotals.get(b) || 0;
      return { cols, rows, totalRow };
    }

    function buildCarryoverSheetData(rawRows) {
      const typeLabelMap = { ZERO_LOGISTICS: '0원 물류이월·재고반출', PRICED_CARRYOVER: '유상 이월정산 매출', PREV_SLIP_NEXT_MONTH: '전월전표 익월출고' };
      const cRows = rawRows.filter(r => r.carryType !== 'NORMAL');
      const cols = [{ key: 'category', header: '이월·반출 구분', align: 'center', minW: 20 }, { key: 'outNo', header: '출고번호', align: 'center', minW: 15 }, { key: 'date', header: '출고일자', align: 'center', minW: 13 }, { key: 'unified', header: '통합거래처', minW: 16 }, { key: 'rawClient', header: '원본거래처', minW: 20 }, { key: 'group', header: '품목그룹', align: 'center', minW: 13 }, { key: 'code', header: '품목코드', align: 'center', minW: 15 }, { key: 'name', header: '품명', minW: 28 }, { key: 'qty', header: '출고수량', type: 'int', negativeRed: true, minW: 11 }, { key: 'supplyAmt', header: '공급가(VAT별도)', type: 'int', highlight: true, negativeRed: true, minW: 16 }, { key: 'note', header: '비고', minW: 30, maxW: 48 }];
      const rows = cRows.map(r => ({ category: typeLabelMap[r.carryType] || r.carryType, outNo: r.outNo, date: r.date, unified: r._unified || resolveUnifiedClient(r.rawClient), rawClient: r.rawClient, group: r.group, code: r.code, name: r.name, qty: r.qty, supplyAmt: Math.round(r.supplyAmt), note: r.note }));
      return { cols, rows, totalRow: { category: '합계', outNo: '', date: '', unified: `총 ${rows.length}건`, rawClient: '', group: '', code: '', name: '', qty: rows.reduce((s, r) => s + r.qty, 0), supplyAmt: rows.reduce((s, r) => s + r.supplyAmt, 0), note: '' } };
    }

    function buildCrosstabSheetData(curr, activeYms) {
      const yms = [...activeYms].sort(), clients = aggregateByClient(curr, []);
      const cols = [{ key: 'rank', header: '순위', align: 'center', minW: 7 }, { key: 'channel', header: '유통채널', align: 'center', minW: 12 }, { key: 'unified', header: '통합거래처명', minW: 18 }, ...yms.map(ym => ({ key: `m_${ym}`, header: ym, type: 'int', minW: 14 })), { key: 'total', header: '합계 순매출(VAT별도)', type: 'int', highlight: true, minW: 17 }];
      const matrixMap = new Map();
      for (const r of curr) {
        const u = r._unified || resolveUnifiedClient(r.rawClient);
        let uMap = matrixMap.get(u); if (!uMap) { uMap = new Map(); matrixMap.set(u, uMap); }
        uMap.set(r.ym, (uMap.get(r.ym) || 0) + (r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt));
      }
      const rows = clients.map((c, idx) => {
        const row = { rank: idx + 1, channel: c.channel, unified: c.unified, total: Math.round(c.netSales) }, uMap = matrixMap.get(c.unified);
        yms.forEach(ym => { row[`m_${ym}`] = Math.round(uMap?.get(ym) || 0); });
        return row;
      });
      const totalRow = { rank: '합계', channel: '', unified: `총 ${clients.length}개 거래처`, total: Math.round(calcMetrics(curr).netSales) };
      yms.forEach(ym => { totalRow[`m_${ym}`] = rows.reduce((s, r) => s + (r[`m_${ym}`] || 0), 0); });
      return { cols, rows, totalRow };
    }

    const returnDetailCols = (includeUnified = true) => [
      { key: 'date', header: '출고일자', align: 'center', minW: 13 },
      ...(includeUnified ? [{ key: 'unified', header: '통합거래처', minW: 16 }] : []),
      { key: 'rawClient', header: '원본거래처', minW: 20 }, { key: 'group', header: '품목그룹', align: 'center', minW: 13 },
      { key: 'code', header: '품목코드', align: 'center', minW: 15 }, { key: 'name', header: '품명', minW: 28 },
      { key: 'retQty', header: '반품수량', type: 'int', roseText: true, minW: 11 }, { key: 'retAmt', header: '반품공급가(VAT별도)', type: 'int', roseText: true, minW: 16 },
      { key: 'note', header: '비고(사유)', minW: 32, maxW: 50 }
    ];

    async function exportCarryoverOnlyExcel() {
      const { rawPeriodCurr, activeYms } = getFilteredDatasets(); if (!rawPeriodCurr.length) return;
      await ensureExcelJs(); const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), co = buildCarryoverSheetData(rawPeriodCurr);
      addStyledWorksheet(wb, { sheetName: '이월및재고반출내역', title: `잘넷 이월·재고반출 상세 내역 (${periodLbl})`, subtitle: `데이터 기준일: ${STATE.latestShipDate || '-'} · 기준: 공급가(VAT별도)`, columns: co.cols, rows: co.rows, totalRow: co.totalRow });
      await saveExcelWorkbook(wb, `잘넷_이월및재고반출_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    async function exportGroupShareExcel() {
      const { curr, prev, activeYms, prevYear, isYoyActive } = getFilteredDatasets(); if (!curr.length) return;
      await ensureExcelJs(); const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), gs = buildGroupSheetData(curr, prev, isYoyActive, activeYms);
      addStyledWorksheet(wb, { sheetName: '품목그룹별_실적비중', title: `잘넷 품목그룹별 매출 비중 및 실적 (${periodLbl})`, subtitle: `기준일: ${STATE.latestShipDate || '-'} · 기준: 공급가(VAT별도)${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`, columns: gs.cols, rows: gs.rows, totalRow: gs.totalRow });
      await saveExcelWorkbook(wb, `잘넷_품목그룹별실적_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    