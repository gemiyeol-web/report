async function exportProductDetailExcel() {
      const code = STATE.modalProductCode; if (!code) return;
      const { curr, prev, activeYms, prevYear, isYoyActive } = getFilteredDatasets();
      const pC = productScope(curr,code), pP = productScope(prev,code); if (!pC.length) return;
      await ensureExcelJs(); const pName = code instanceof Set ? pickedTitle(code) : pC[0].name, wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), subBase = `${code instanceof Set ? pName : '['+code+'] '+pName} · 기간: ${periodLbl} · 기준일: ${STATE.latestShipDate || '-'}${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`;
      const mS = buildMonthlySheetData(pC, pP, activeYms, isYoyActive), cS = buildClientSheetData(pC, pP, isYoyActive), retRows = pC.filter(r => r.isReturn);
      const dmQtyS = buildSingleProductDayMonthMatrixSheetData(pC, activeYms);
      addStyledWorksheet(wb, { sheetName: '1_월별추이', title: `[${pName}] 월별 출고·반품 추이 (${periodLbl})`, subtitle: subBase, columns: mS.cols, rows: mS.rows, totalRow: mS.totalRow });
      addStyledWorksheet(wb, { sheetName: '2_거래처별판매분포', title: `[${pName}] 거래처별 판매·반품 분포 (${periodLbl})`, subtitle: subBase, columns: cS.cols, rows: cS.rows, totalRow: cS.totalRow });
      addStyledWorksheet(wb, { sheetName: '3_반품상세내역', title: `[${pName}] 반품 상세 내역 (${periodLbl})`, subtitle: `${subBase} · 총 ${retRows.length}건`, columns: returnDetailCols(true), rows: retRows.map(r => ({ date: r.date, unified: r._unified || resolveUnifiedClient(r.rawClient), rawClient: r.rawClient, group: r.group, code: r.code, name: r.name, retQty: Math.abs(r.qty), retAmt: Math.round(Math.abs(r.supplyAmt)), note: r.note })) });
      addStyledWorksheet(wb, { sheetName: '4_월별_일별_판매수량', title: `[${pName}] 월별·일별 순판매수량(정상-반품) 현황 (${periodLbl})`, subtitle: `${subBase} · 단위: 개 (행: 1~31일 / 열: 연월 / '-'는 해당 월에 없는 일자)`, columns: dmQtyS.cols, rows: dmQtyS.rows, totalRow: dmQtyS.totalRow });
      if (code instanceof Set) {
        const byProduct = buildProductSheetData(aggregateByProduct(pC,pP,isYoyActive),isYoyActive);
        addStyledWorksheet(wb,{sheetName:'5_선택제품별실적',title:pName,subtitle:subBase,columns:byProduct.cols,rows:byProduct.rows,totalRow:byProduct.totalRow});
      }
      await saveExcelWorkbook(wb, `잘넷_제품상세_${pName.replace(/[\\/:*?"<>|]/g, '_').slice(0, 30)}_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    async function downloadCleanedExcel() {
      const { curr, prev, rawPeriodCurr, activeYms, prevYear, isYoyActive } = getFilteredDatasets(); if (!curr.length) return;
      await ensureExcelJs(); const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(activeYms), subBase = `분석 기간: ${periodLbl} · 데이터 기준일: ${STATE.latestShipDate || '-'} · 기준: 공급가(VAT별도)${isYoyActive ? ` · 전년(${prevYear}) 동기간 비교` : ''}`;
      const mS = buildMonthlySheetData(curr, prev, activeYms, isYoyActive, true, 'ALL'), cS = buildClientSheetData(curr, prev, isYoyActive), gS = buildGroupSheetData(curr, prev, isYoyActive, activeYms), pS = buildProductSheetData(aggregateByProduct(curr, prev, isYoyActive), isYoyActive), retRows = curr.filter(r => r.isReturn), coS = buildCarryoverSheetData(rawPeriodCurr), ctS = buildCrosstabSheetData(curr, activeYms);
      addStyledWorksheet(wb, { sheetName: '1_월별추이', title: `1. 월별 매출·반품 추이 (${periodLbl})`, subtitle: subBase, columns: mS.cols, rows: mS.rows, totalRow: mS.totalRow });
      addStyledWorksheet(wb, { sheetName: '2_통합거래처별실적', title: `2. 통합거래처별 실적 집계 (${periodLbl})`, subtitle: subBase, columns: cS.cols, rows: cS.rows, totalRow: cS.totalRow });
      addStyledWorksheet(wb, { sheetName: '3_품목그룹별실적', title: `3. 품목그룹별 실적 (${periodLbl})`, subtitle: subBase, columns: gS.cols, rows: gS.rows, totalRow: gS.totalRow });
      addStyledWorksheet(wb, { sheetName: '4_제품별상세실적', title: `4. 제품별 상세 실적 (${periodLbl})`, subtitle: subBase, columns: pS.cols, rows: pS.rows, totalRow: pS.totalRow });
      addStyledWorksheet(wb, { sheetName: '5_반품상세내역', title: `5. 반품 상세 내역 (${periodLbl})`, subtitle: `${subBase} · 무상/교환 0원 반품 포함`, columns: returnDetailCols(true), rows: retRows.map(r => ({ date: r.date, unified: r._unified || resolveUnifiedClient(r.rawClient), rawClient: r.rawClient, group: r.group, code: r.code, name: r.name, retQty: Math.abs(r.qty), retAmt: Math.round(Math.abs(r.supplyAmt)), note: r.note })) });
      addStyledWorksheet(wb, { sheetName: '6_이월및재고반출내역', title: `6. 이월 및 재고반출 상세 내역 (${periodLbl})`, subtitle: subBase, columns: coS.cols, rows: coS.rows, totalRow: coS.totalRow });
      addStyledWorksheet(wb, { sheetName: '7_월별거래처_크로스탭', title: `7. 월별 × 통합거래처 순매출 크로스탭 (${periodLbl})`, subtitle: subBase, columns: ctS.cols, rows: ctS.rows, totalRow: ctS.totalRow });

      let nextSheetNo = 8;
      const targetYmsForGoals = resolveGoalTargetYms(activeYms);
      const scopedAllGoals = buildScopedPeriodGoalStats(targetYmsForGoals, curr, 'ALL');
      const goalYms = scopedAllGoals.months.filter(m => m.hasGoal).map(m => m.ym);

      if (goalYms.length > 0) {
        const targetGrpNames = getTargetGroupNames();
        const totGoal = scopedAllGoals.grand.goal, totActInGoals = scopedAllGoals.grand.act;
        const totPct = Number(scopedAllGoals.grand.rate.toFixed(2));

        /* 시트 8: 선택 기간 범위 내 분기별 · 반기별 · 연별 목표 달성률 요약 (전체 합계 + 품목그룹별) */
        const periodSummaryRows = [];
        const pushScopedRowsForGroup = (grpLabel, st) => {
          st.quarters.filter(q => q.hasGoal).forEach(q => {
            periodSummaryRows.push({
              group: grpLabel, periodType: '분기별', periodLabel: q.label, months: q.months.join(', '),
              goalAmt: Math.round(q.goal), netSales: Math.round(q.act),
              goalRate: Number(q.rate.toFixed(2)), goalDiff: Math.round(q.diff),
              status: q.act === 0 ? '진행 예정' : (q.rate >= 100 ? '목표 달성' : (q.rate >= 80 ? '순항' : '주의'))
            });
          });
          st.halves.filter(h => h.hasGoal).forEach(h => {
            periodSummaryRows.push({
              group: grpLabel, periodType: '반기별', periodLabel: h.label, months: h.months.join(', '),
              goalAmt: Math.round(h.goal), netSales: Math.round(h.act),
              goalRate: Number(h.rate.toFixed(2)), goalDiff: Math.round(h.diff),
              status: h.act === 0 ? '진행 예정' : (h.rate >= 100 ? '목표 달성' : (h.rate >= 80 ? '순항' : '주의'))
            });
          });
          st.years.filter(y => y.hasGoal).forEach(y => {
            periodSummaryRows.push({
              group: grpLabel, periodType: '연별', periodLabel: y.label, months: y.months.join(', '),
              goalAmt: Math.round(y.goal), netSales: Math.round(y.act),
              goalRate: Number(y.rate.toFixed(2)), goalDiff: Math.round(y.diff),
              status: y.act === 0 ? '진행 예정' : (y.rate >= 100 ? '목표 달성' : (y.rate >= 80 ? '순항' : '주의'))
            });
          });
        };

        pushScopedRowsForGroup('전체 합계', scopedAllGoals);
        targetGrpNames.forEach(grp => {
          const gSt = buildScopedPeriodGoalStats(targetYmsForGoals, curr, grp);
          if (gSt.grand.hasGoal) pushScopedRowsForGroup(grp, gSt);
        });

        addStyledWorksheet(wb, {
          sheetName: `${nextSheetNo}_기간별목표달성요약`,
          title: `${nextSheetNo}. 분기별 · 반기별 · 연별 목표 달성률 요약 (${periodLbl})`,
          subtitle: `${subBase} · 현재 화면에서 선택한 기간 범위 내 포함된 월 기준 산출`,
          columns: [
            { key: 'group', header: '품목그룹', minW: 20 },
            { key: 'periodType', header: '기간구분', align: 'center', minW: 11 },
            { key: 'periodLabel', header: '대상 기간', minW: 22 },
            { key: 'months', header: '포함 연월', minW: 24 },
            { key: 'goalAmt', header: '목표매출(VAT별도)', type: 'int', minW: 17 },
            { key: 'netSales', header: '순매출실적(VAT별도)', type: 'int', highlight: true, minW: 18 },
            { key: 'goalRate', header: '목표달성률(%)', type: 'pct', minW: 14 },
            { key: 'goalDiff', header: '목표대비차액', type: 'int', negativeRed: true, minW: 16 },
            { key: 'status', header: '달성상태', align: 'center', minW: 12 }
          ],
          rows: periodSummaryRows,
          totalRow: {
            group: '전체 합계', periodType: '누계', periodLabel: goalYms.length < targetYmsForGoals.length ? `목표 설정 기간 합계 (${goalYms[0]}~${goalYms[goalYms.length - 1]})` : '선택기간 전체 합계', months: '',
            goalAmt: Math.round(totGoal), netSales: Math.round(totActInGoals),
            goalRate: totPct, goalDiff: Math.round(totActInGoals - totGoal),
            status: totPct >= 100 ? '전체 달성' : '진행 중'
          }
        });
        nextSheetNo++;

        /* 시트 9: 월별 목표 달성 현황 상세 (분기 소계 · 반기 소계 포함) */
        const goalRows = [];
        goalYms.forEach((ym, idx) => {
          const g = getGoalAmount(ym, 'ALL');
          const act = calcMetrics(curr.filter(r => r.ym === ym)).netSales;
          const pct = g > 0 ? Number(((act / g) * 100).toFixed(2)) : 0;
          const diff = Math.round(act - g);
          goalRows.push({
            ym, group: '전체 합계', goalAmt: Math.round(g), netSales: Math.round(act), goalRate: pct, goalDiff: diff,
            status: act === 0 ? '진행 예정' : (pct >= 100 ? '목표 달성' : (pct >= 80 ? '순항' : '주의'))
          });
          targetGrpNames.forEach(grp => {
            const gg = getGoalAmount(ym, grp);
            if (gg > 0) {
              const gAct = calcMetrics(curr.filter(r => r.ym === ym && r.group === grp)).netSales;
              const gPct = Number(((gAct / gg) * 100).toFixed(2));
              goalRows.push({
                ym, group: `  └ ${grp}`, goalAmt: Math.round(gg), netSales: Math.round(gAct), goalRate: gPct, goalDiff: Math.round(gAct - gg),
                status: gAct === 0 ? '진행 예정' : (gPct >= 100 ? '목표 달성' : (gPct >= 80 ? '순항' : '주의'))
              });
            }
          });

          const nextYm = goalYms[idx + 1];
          const currYr = ym.slice(0, 4), currMo = Number(ym.slice(5, 7));
          const currQKey = `${currYr}-Q${Math.ceil(currMo / 3)}`;
          const nextQKey = nextYm ? `${nextYm.slice(0, 4)}-Q${Math.ceil(Number(nextYm.slice(5, 7)) / 3)}` : null;
          if (currQKey !== nextQKey) {
            const qObj = scopedAllGoals.quarters.find(q => q.key === currQKey);
            if (qObj && qObj.hasGoal) {
              goalRows.push({
                ym: qObj.label, group: '[분기 소계] 전체 합계',
                goalAmt: Math.round(qObj.goal), netSales: Math.round(qObj.act),
                goalRate: Number(qObj.rate.toFixed(2)), goalDiff: Math.round(qObj.diff),
                status: qObj.rate >= 100 ? '분기 달성' : '분기 누계'
              });
            }
          }

          const currHKey = `${currYr}-H${currMo <= 6 ? 1 : 2}`;
          const nextHKey = nextYm ? `${nextYm.slice(0, 4)}-H${Number(nextYm.slice(5, 7)) <= 6 ? 1 : 2}` : null;
          if (currHKey !== nextHKey) {
            const hObj = scopedAllGoals.halves.find(h => h.key === currHKey);
            if (hObj && hObj.hasGoal) {
              goalRows.push({
                ym: hObj.label, group: '[반기 소계] 전체 합계',
                goalAmt: Math.round(hObj.goal), netSales: Math.round(hObj.act),
                goalRate: Number(hObj.rate.toFixed(2)), goalDiff: Math.round(hObj.diff),
                status: hObj.rate >= 100 ? '반기 달성' : '반기 누계'
              });
            }
          }
        });

        addStyledWorksheet(wb, {
          sheetName: `${nextSheetNo}_월별목표달성현황`,
          title: `${nextSheetNo}. 품목그룹별 · 월별 목표 매출 달성률 현황 (${periodLbl})`,
          subtitle: `${subBase} · 목표 설정 ${goalYms.length}개월 기준 (분기·반기 소계 포함)`,
          columns: [
            { key: 'ym', header: '대상 연월/구분', align: 'center', minW: 20 },
            { key: 'group', header: '품목그룹', minW: 24 },
            { key: 'goalAmt', header: '목표매출(VAT별도)', type: 'int', minW: 17 },
            { key: 'netSales', header: '순매출실적(VAT별도)', type: 'int', highlight: true, minW: 18 },
            { key: 'goalRate', header: '목표달성률(%)', type: 'pct', minW: 14 },
            { key: 'goalDiff', header: '목표대비차액', type: 'int', negativeRed: true, minW: 16 },
            { key: 'status', header: '달성상태', align: 'center', minW: 12 }
          ],
          rows: goalRows,
          totalRow: {
            ym: '합계', group: `전체 ${targetGrpNames.length}개 그룹 합계`, goalAmt: Math.round(totGoal), netSales: Math.round(totActInGoals),
            goalRate: totPct, goalDiff: Math.round(totActInGoals - totGoal),
            status: totPct >= 100 ? '전체 달성' : '진행 중'
          }
        });
        nextSheetNo++;
      }

      const activeFcRows = curr.filter(r => r.isForecast);
      if (activeFcRows.length > 0) {
        addStyledWorksheet(wb, {
          sheetName: `${nextSheetNo}_예상매출반영내역`, title: `${nextSheetNo}. 마감 예상매출 반영 내역 (${periodLbl})`, subtitle: `${subBase} · 월말 마감 전 조기 보고용 가상 전표 합산 내역 (총 ${activeFcRows.length}건)`,
          columns: [{ key: 'date', header: '기준일자', align: 'center', minW: 13 }, { key: 'unified', header: '통합거래처', minW: 18 }, { key: 'channel', header: '유통채널', align: 'center', minW: 12 }, { key: 'group', header: '품목그룹', align: 'center', minW: 14 }, { key: 'qty', header: '예상수량', type: 'int', minW: 11 }, { key: 'netSales', header: '예상순매출(VAT별도)', type: 'int', highlight: true, minW: 18 }, { key: 'memo', header: '구분 / 메모', minW: 32, maxW: 50 }],
          rows: activeFcRows.map(r => ({ date: r.date, unified: r._unified || resolveUnifiedClient(r.rawClient), channel: r._channel || '기타', group: r.group, qty: r.qty, netSales: Math.round(r.supplyAmt), memo: r.forecastMemo })),
          totalRow: { date: '합계', unified: `총 ${activeFcRows.length}건`, channel: '', group: '', qty: activeFcRows.reduce((s, r) => s + r.qty, 0), netSales: Math.round(activeFcRows.reduce((s, r) => s + r.supplyAmt, 0)), memo: '' }
        });
      }
      await saveExcelWorkbook(wb, `잘넷_매출정제분석_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    /* ===== [SEC-13] 이벤트 바인딩 및 앱 초기화 ===== */
    