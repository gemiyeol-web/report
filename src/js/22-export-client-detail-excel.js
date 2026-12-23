async function exportClientDetailExcel() {
      const detail = getClientDetailFilteredData(); if (!detail) return;
      await ensureExcelJs(); const { label, fC, fP, prods, activeYms, prevYear, isYoyActive } = detail;
      const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), subBase = `거래처: ${label} · 기간: ${periodLbl} · 기준일: ${STATE.latestShipDate || '-'}${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`;
      const mS = buildMonthlySheetData(fC, fP, activeYms, isYoyActive), pS = buildProductSheetData(prods, isYoyActive), retRows = fC.filter(r => r.isReturn);
      addStyledWorksheet(wb, { sheetName: '1_월별추이', title: `[${label}] 월별 매출·반품 추이 (${periodLbl})`, subtitle: subBase, columns: mS.cols, rows: mS.rows, totalRow: mS.totalRow });
      addStyledWorksheet(wb, { sheetName: '2_출고품목리스트', title: `[${label}] 출고 품목 상세 실적 (${periodLbl})`, subtitle: `${subBase} · 총 ${prods.length}개 품목`, columns: pS.cols, rows: pS.rows, totalRow: pS.totalRow });
      addStyledWorksheet(wb, { sheetName: '3_반품상세내역', title: `[${label}] 반품 상세 내역 (${periodLbl})`, subtitle: `${subBase} · 총 ${retRows.length}건`, columns: returnDetailCols(false), rows: retRows.map(r => ({ date: r.date, rawClient: r.rawClient, group: r.group, code: r.code, name: r.name, retQty: Math.abs(r.qty), retAmt: Math.round(Math.abs(r.supplyAmt)), note: r.note })) });
      await saveExcelWorkbook(wb, `잘넷_거래처상세_${label.replace(/[\\/:*?"<>|]/g, '_')}_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    async function exportClientReturnsOnlyExcel() {
      const detail = getClientDetailFilteredData(); if (!detail) return;
      await ensureExcelJs(); const { label, fC, fP, activeYms, isYoyActive } = detail;
      const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms);
      const retProds = aggregateByProduct(fC, fP, isYoyActive).filter(p => p.returnCount > 0 || p.returnQty > 0).sort((a, b) => (b.returnAmt - a.returnAmt) || (b.returnQty - a.returnQty));
      const pS = buildProductSheetData(retProds, isYoyActive), retRows = fC.filter(r => r.isReturn);
      addStyledWorksheet(wb, { sheetName: '1_반품품목요약', title: `[${label}] 반품 다발 품목 요약 (${periodLbl})`, subtitle: `기준일: ${STATE.latestShipDate || '-'} · 반품 발생 ${retProds.length}개 품목`, columns: pS.cols, rows: pS.rows, totalRow: pS.totalRow });
      addStyledWorksheet(wb, { sheetName: '2_반품상세내역', title: `[${label}] 반품 건별 상세 내역 (${periodLbl})`, subtitle: `무상/교환 0원 반품 포함 (총 ${retRows.length}건)`, columns: returnDetailCols(false), rows: retRows.map(r => ({ date: r.date, rawClient: r.rawClient, group: r.group, code: r.code, name: r.name, retQty: Math.abs(r.qty), retAmt: Math.round(Math.abs(r.supplyAmt)), note: r.note })) });
      await saveExcelWorkbook(wb, `잘넷_거래처반품_${label.replace(/[\\/:*?"<>|]/g, '_')}_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    async function exportClientsOnlyExcel() {
      const { periodCarryOnly, periodPrevCarry, prevYear, isYoyActive, activeYms } = getFilteredDatasets();
      if (!periodCarryOnly.length) return;
      await ensureExcelJs();
      const fC = STATE.selectedClientChannelFilter === 'ALL' ? periodCarryOnly : periodCarryOnly.filter(r => (r._channel || resolveClientInfo(r.rawClient).channel) === STATE.selectedClientChannelFilter);
      const fP = STATE.selectedClientChannelFilter === 'ALL' ? periodPrevCarry : periodPrevCarry.filter(r => (r._channel || resolveClientInfo(r.rawClient).channel) === STATE.selectedClientChannelFilter);
      const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), cS = buildClientSheetData(fC, fP, isYoyActive);
      addStyledWorksheet(wb, { sheetName: '통합거래처별_실적집계', title: `잘넷 통합거래처별 실적 집계 (${periodLbl})`, subtitle: `채널: ${STATE.selectedClientChannelFilter === 'ALL' ? '전체' : STATE.selectedClientChannelFilter} · 기준일: ${STATE.latestShipDate || '-'} · 기준: 공급가(VAT별도)${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`, columns: cS.cols, rows: cS.rows, totalRow: cS.totalRow });
      await saveExcelWorkbook(wb, `잘넷_통합거래처별실적_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    async function exportGroupDetailExcel() {
      if (STATE.selectedGroup === 'ALL') return;
      const { curr, prev, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      const gC = curr.filter(r => r.group === STATE.selectedGroup), gP = prev.filter(r => r.group === STATE.selectedGroup);
      if (!gC.length) return;
      await ensureExcelJs(); const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), grp = STATE.selectedGroup;
      const subBase = `품목그룹: ${grp} · 기간: ${periodLbl} · 기준일: ${STATE.latestShipDate || '-'}${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`;
      const mS = buildMonthlySheetData(gC, gP, activeYms, isYoyActive, true, grp), cS = buildClientSheetData(gC, gP, isYoyActive), pS = buildProductSheetData(aggregateByProduct(gC, gP, isYoyActive), isYoyActive);
      addStyledWorksheet(wb, { sheetName: '1_월별추이', title: `[${grp}] 월별 매출·반품 추이 (${periodLbl})`, subtitle: subBase, columns: mS.cols, rows: mS.rows, totalRow: mS.totalRow });
      addStyledWorksheet(wb, { sheetName: '2_거래처별실적', title: `[${grp}] 거래처별 매출 실적 (${periodLbl})`, subtitle: subBase, columns: cS.cols, rows: cS.rows, totalRow: cS.totalRow });
      addStyledWorksheet(wb, { sheetName: '3_소속제품상세실적', title: `[${grp}] 소속 제품별 상세 실적 (${periodLbl})`, subtitle: subBase, columns: pS.cols, rows: pS.rows, totalRow: pS.totalRow });

      const targetYmsForGroup = resolveGoalTargetYms(activeYms);
      const grpScoped = buildScopedPeriodGoalStats(targetYmsForGroup, gC, grp);
      if (grpScoped.grand.hasGoal) {
        const periodRows = [
          ...grpScoped.quarters.filter(q => q.hasGoal).map(q => ({ periodType: '분기별', periodLabel: q.label, months: q.months.join(', '), goalAmt: Math.round(q.goal), netSales: Math.round(q.act), goalRate: Number(q.rate.toFixed(2)), goalDiff: Math.round(q.diff), status: q.act === 0 ? '진행 예정' : (q.rate >= 100 ? '목표 달성' : '진행 중') })),
          ...grpScoped.halves.filter(h => h.hasGoal).map(h => ({ periodType: '반기별', periodLabel: h.label, months: h.months.join(', '), goalAmt: Math.round(h.goal), netSales: Math.round(h.act), goalRate: Number(h.rate.toFixed(2)), goalDiff: Math.round(h.diff), status: h.act === 0 ? '진행 예정' : (h.rate >= 100 ? '목표 달성' : '진행 중') })),
          ...grpScoped.years.filter(y => y.hasGoal).map(y => ({ periodType: '연별', periodLabel: y.label, months: y.months.join(', '), goalAmt: Math.round(y.goal), netSales: Math.round(y.act), goalRate: Number(y.rate.toFixed(2)), goalDiff: Math.round(y.diff), status: y.act === 0 ? '진행 예정' : (y.rate >= 100 ? '목표 달성' : '진행 중') }))
        ];
        addStyledWorksheet(wb, {
          sheetName: '4_기간별목표달성요약',
          title: `[${grp}] 분기별 · 반기별 · 연별 목표 달성률 요약 (${periodLbl})`,
          subtitle: `${subBase} · 현재 선택 기간 내 포함된 월 기준 산출`,
          columns: [
            { key: 'periodType', header: '구분', align: 'center', minW: 11 },
            { key: 'periodLabel', header: '대상 기간', minW: 22 },
            { key: 'months', header: '포함 연월', minW: 22 },
            { key: 'goalAmt', header: '목표매출(VAT별도)', type: 'int', minW: 17 },
            { key: 'netSales', header: '순매출실적(VAT별도)', type: 'int', highlight: true, minW: 18 },
            { key: 'goalRate', header: '목표달성률(%)', type: 'pct', minW: 14 },
            { key: 'goalDiff', header: '목표대비차액', type: 'int', negativeRed: true, minW: 16 },
            { key: 'status', header: '달성상태', align: 'center', minW: 12 }
          ],
          rows: periodRows,
          totalRow: {
            periodType: '합계', periodLabel: '선택기간 전체 합계', months: '',
            goalAmt: Math.round(grpScoped.grand.goal), netSales: Math.round(grpScoped.grand.act),
            goalRate: Number(grpScoped.grand.rate.toFixed(2)), goalDiff: Math.round(grpScoped.grand.diff),
            status: grpScoped.grand.rate >= 100 ? '전체 달성' : '진행 중'
          }
        });
      }
      await saveExcelWorkbook(wb, `잘넷_품목그룹상세_${grp.replace(/[\\/:*?"<>|]/g, '_')}_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    async function exportProductsOnlyExcel() {
      const { curr, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      if (!curr.length) return;
      await ensureExcelJs();
      const prods = getFilteredProductsList();
      const fC = STATE.selectedGroup === 'ALL' ? curr : curr.filter(r => r.group === STATE.selectedGroup);
      const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms);
      const filterDesc = [
        STATE.selectedGroup !== 'ALL' ? `품목그룹: ${STATE.selectedGroup}` : '전체 품목그룹',
        STATE.selectedAbcFilter !== 'ALL' ? `ABC등급: ${STATE.selectedAbcFilter}등급` : '',
        STATE.highReturnOnly ? '반품주의/15%↑' : '',
        STATE.newProductOnly ? '신규(NEW) 품목만' : ''
      ].filter(Boolean).join(' / ');
      const subBase = `필터: ${filterDesc} · 기준일: ${STATE.latestShipDate || '-'}${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`;

      const pS = buildProductSheetData(prods, isYoyActive);
      const mQtyS = buildProductQtyCrosstabSheetData(prods, fC, 'month', activeYms);
      const uniqueDayCount = new Set(fC.map(r => r.date).filter(Boolean)).size;

      addStyledWorksheet(wb, { sheetName: '1_제품별_상세실적', title: `잘넷 제품별 상세 실적 (${periodLbl})`, subtitle: subBase, columns: pS.cols, rows: pS.rows, totalRow: pS.totalRow });
      addStyledWorksheet(wb, { sheetName: '2_월별_판매수량', title: `잘넷 제품별 월별 순판매수량(정상-반품) (${periodLbl})`, subtitle: `${subBase} · 단위: 개`, columns: mQtyS.cols, rows: mQtyS.rows, totalRow: mQtyS.totalRow });
      if (uniqueDayCount <= 93) {
        const dQtyS = buildProductQtyCrosstabSheetData(prods, fC, 'day', activeYms);
        addStyledWorksheet(wb, { sheetName: '3_일별_판매수량', title: `잘넷 제품별 일별 순판매수량(정상-반품) (${periodLbl})`, subtitle: `${subBase} · 단위: 개`, columns: dQtyS.cols, rows: dQtyS.rows, totalRow: dQtyS.totalRow });
      } else {
        showToast(`조회 일수가 ${uniqueDayCount}일(93일 초과)이므로 속도 보호를 위해 일별 수량 시트는 생략되었습니다.`, 'info');
      }
      await saveExcelWorkbook(wb, `잘넷_제품별상세실적_${STATE.selectedGroup === 'ALL' ? '전체' : STATE.selectedGroup}_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    /* 개별 제품 상세 모달 전용: 행=일(1~31일) × 열=월(연월) 순판매수량(정상-반품) 매트릭스 시트 빌더 */
    function buildSingleProductDayMonthMatrixSheetData(pRows, activeYms) {
      const ymSet = new Set(activeYms || []);
      const cellMap = new Map();
      for (const r of pRows) {
        const ym = r.ym, dNum = Number(r.day);
        if (!ym || !dNum) continue;
        ymSet.add(ym);
        const key = `${ym}|${dNum}`;
        const netQ = r.isReturn ? -Math.abs(r.qty) : r.qty;
        cellMap.set(key, (cellMap.get(key) || 0) + netQ);
      }
      const yms = [...ymSet].sort();
      const maxDayMap = new Map();
      yms.forEach(ym => {
        const yr = Number(ym.slice(0, 4)), mo = Number(ym.slice(5, 7));
        maxDayMap.set(ym, (yr && mo) ? new Date(yr, mo, 0).getDate() : 31);
      });

      const cols = [
        { key: 'dayLabel', header: '일자', align: 'center', minW: 10 },
        ...yms.map(ym => ({ key: `m_${ym}`, header: ym, type: 'int', negativeRed: true, minW: 12 })),
        { key: 'totalQty', header: '일자별 합계', type: 'int', highlight: true, negativeRed: true, minW: 14 }
      ];

      const monthTotals = new Map();
      let grandTotal = 0;
      const rows = [];
      for (let d = 1; d <= 31; d++) {
        const rowObj = { dayLabel: `${d}일` };
        let daySum = 0;
        for (const ym of yms) {
          if (d > (maxDayMap.get(ym) || 31)) {
            rowObj[`m_${ym}`] = '-';
          } else {
            const v = Math.round(cellMap.get(`${ym}|${d}`) || 0);
            rowObj[`m_${ym}`] = v;
            daySum += v;
            monthTotals.set(ym, (monthTotals.get(ym) || 0) + v);
          }
        }
        rowObj.totalQty = daySum;
        grandTotal += daySum;
        rows.push(rowObj);
      }

      const totalRow = { dayLabel: '월별 합계', totalQty: grandTotal };
      for (const ym of yms) totalRow[`m_${ym}`] = monthTotals.get(ym) || 0;
      return { cols, rows, totalRow };
    }

    