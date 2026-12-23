function addStyledWorksheet(wb, { sheetName, title, subtitle, columns, rows, totalRow = null }) {
      const ws = wb.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 4 }] });
      const colCount = columns.length;
      ws.mergeCells(1, 1, 1, colCount);
      const r1 = ws.getRow(1); r1.height = 30;
      Object.assign(ws.getCell(1, 1), { value: title, font: { name: '맑은 고딕', size: 13, bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }, alignment: { vertical: 'middle', horizontal: 'left', indent: 1 } });

      ws.mergeCells(2, 1, 2, colCount);
      const r2 = ws.getRow(2); r2.height = 20;
      Object.assign(ws.getCell(2, 1), { value: subtitle, font: { name: '맑은 고딕', size: 9.5, italic: true, color: { argb: 'FF334155' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } }, alignment: { vertical: 'middle', horizontal: 'left', indent: 1 } });
      ws.getRow(3).height = 8;

      const r4 = ws.getRow(4); r4.height = 26;
      columns.forEach((col, i) => {
        const cell = r4.getCell(i + 1);
        cell.value = col.header; cell.font = { name: '맑은 고딕', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: col.highlight ? 'FF1D4ED8' : 'FF1E293B' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = { top: { style: 'thin', color: { argb: 'FFCBD5E1' } }, bottom: { style: 'medium', color: { argb: 'FF0F172A' } }, left: { style: 'thin', color: { argb: 'FF475569' } }, right: { style: 'thin', color: { argb: 'FF475569' } } };
      });
      ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: colCount } };

      rows.forEach((rowObj, rIdx) => {
        const r = ws.getRow(5 + rIdx); r.height = 21;
        columns.forEach((col, cIdx) => {
          const cell = r.getCell(cIdx + 1), val = rowObj[col.key];
          cell.value = val; cell.font = { name: '맑은 고딕', size: 9.5, bold: !!col.highlight, color: { argb: col.highlight ? 'FF1E3A8A' : 'FF0F172A' } };
          let bg = col.highlight ? 'FFEFF6FF' : (rIdx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF');
          if (col.type === 'int') {
            if (val === '-') {
              cell.alignment = { vertical: 'middle', horizontal: 'center' };
              cell.font = { ...cell.font, color: { argb: 'FF94A3B8' } };
            } else {
              cell.numFmt = '#,##0'; cell.alignment = { vertical: 'middle', horizontal: 'right' };
              if ((col.negativeRed && Number(val) < 0) || (col.roseText && Number(val) > 0)) cell.font = { ...cell.font, color: { argb: 'FFDC2626' } };
            }
          } else if (col.type === 'pct') {
            cell.numFmt = '0.00"%"'; cell.alignment = { vertical: 'middle', horizontal: 'right' };
            if (col.warnHighReturn && Number(val) >= HIGH_RETURN_THRESHOLD) { bg = 'FFFEF2F2'; cell.font = { name: '맑은 고딕', size: 9.5, bold: true, color: { argb: 'FFDC2626' } }; }
          } else cell.alignment = { vertical: 'middle', horizontal: col.align || 'left' };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
          cell.border = { top: { style: 'thin', color: { argb: 'FFE2E8F0' } }, bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } }, left: { style: 'thin', color: { argb: 'FFE2E8F0' } }, right: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
        });
      });

      if (totalRow) {
        const tr = ws.getRow(5 + rows.length); tr.height = 25;
        columns.forEach((col, cIdx) => {
          const cell = tr.getCell(cIdx + 1);
          cell.value = totalRow[col.key] ?? ''; cell.font = { name: '맑은 고딕', size: 10, bold: true, color: { argb: col.highlight ? 'FF1E3A8A' : 'FF0F172A' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
          if (col.type === 'int') { cell.numFmt = '#,##0'; cell.alignment = { vertical: 'middle', horizontal: 'right' }; }
          else if (col.type === 'pct') { cell.numFmt = '0.00"%"'; cell.alignment = { vertical: 'middle', horizontal: 'right' }; }
          else cell.alignment = { vertical: 'middle', horizontal: 'center' };
          cell.border = { top: { style: 'medium', color: { argb: 'FF475569' } }, bottom: { style: 'double', color: { argb: 'FF0F172A' } }, left: { style: 'thin', color: { argb: 'FFCBD5E1' } }, right: { style: 'thin', color: { argb: 'FFCBD5E1' } } };
        });
      }
      columns.forEach((col, i) => {
        let maxLen = String(col.header).length * 1.6 + 4;
        rows.slice(0, 200).forEach(r => { const v = r[col.key]; if (v != null) maxLen = Math.max(maxLen, typeof v === 'number' ? fmtNum(v).length + 3 : String(v).length * 1.35 + 2); });
        ws.getColumn(i + 1).width = Math.min(Math.max(maxLen, col.minW || 11), col.maxW || 44);
      });
    }

    async function saveExcelWorkbook(wb, filename) {
      const buf = await wb.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function commonMetricCols(isYoyActive, includeShare = true) {
      return [
        { key: 'normQty', header: '정상수량', type: 'int', minW: 11 },
        { key: 'returnQty', header: '반품수량', type: 'int', roseText: true, minW: 11 },
        { key: 'netSales', header: '순매출(VAT별도)', type: 'int', highlight: true, minW: 16 },
        { key: 'grossSales', header: '총출고매출(VAT별도)', type: 'int', minW: 16 },
        { key: 'returnAmt', header: '반품액(VAT별도)', type: 'int', roseText: true, minW: 15 },
        ...(isYoyActive ? [{ key: 'prevNetSales', header: '전년순매출(VAT별도)', type: 'int', minW: 16 }, { key: 'yoyDiff', header: '전년대비증감액', type: 'int', negativeRed: true, minW: 15 }] : []),
        { key: 'retQtyRate', header: '수량반품률(%)', type: 'pct', minW: 13 },
        { key: 'retAmtRate', header: '금액반품률(%)', type: 'pct', warnHighReturn: true, minW: 13 },
        ...(includeShare ? [{ key: 'sharePct', header: '매출비중(%)', type: 'pct', minW: 12 }, { key: 'cumSharePct', header: '누적비율(%)', type: 'pct', minW: 12 }] : [])
      ];
    }

    function buildMonthlySheetData(curr, prev, activeYms, isYoyActive, includeGoals = false, goalGroup = 'ALL') {
      const tot = calcMetrics(curr), pTot = calcMetrics(prev);
      const hasAnyGoal = includeGoals && activeYms.some(ym => getGoalAmount(ym, goalGroup) > 0);
      const cols = [
        { key: 'ym', header: '연월', align: 'center', minW: 12 },
        { key: 'totalCount', header: '출고건수', type: 'int', minW: 10 },
        { key: 'netQty', header: '순판매수량', type: 'int', minW: 11 },
        ...commonMetricCols(isYoyActive, false),
        ...(hasAnyGoal ? [
          { key: 'goalAmt', header: '목표매출(VAT별도)', type: 'int', minW: 16 },
          { key: 'goalRate', header: '목표달성률(%)', type: 'pct', minW: 13 },
          { key: 'goalDiff', header: '목표대비차액', type: 'int', negativeRed: true, minW: 15 }
        ] : [])
      ];
      let totGoal = 0, netInGoalMonths = 0;
      const rows = activeYms.map(ym => {
        const m = calcMetrics(curr.filter(r => r.ym === ym)), pm = calcMetrics(prev.filter(r => r.mm === ym.slice(5,7)));
        const g = hasAnyGoal ? getGoalAmount(ym, goalGroup) : 0;
        if (g > 0) { totGoal += g; netInGoalMonths += m.netSales; }
        return {
          ym, totalCount: m.totalCount, netQty: m.netQty, normQty: m.normQty, returnQty: m.returnQty,
          netSales: Math.round(m.netSales), grossSales: Math.round(m.grossSales), returnAmt: Math.round(m.returnAmt),
          prevNetSales: Math.round(pm.netSales), yoyDiff: Math.round(m.netSales - pm.netSales),
          retQtyRate: Number(m.retQtyRate.toFixed(2)), retAmtRate: Number(m.retAmtRate.toFixed(2)),
          ...(hasAnyGoal ? {
            goalAmt: Math.round(g),
            goalRate: g > 0 ? Number(((m.netSales / g) * 100).toFixed(2)) : 0,
            goalDiff: g > 0 ? Math.round(m.netSales - g) : 0
          } : {})
        };
      });
      const totalRow = {
        ym: '합계', totalCount: tot.totalCount, netQty: tot.netQty, normQty: tot.normQty, returnQty: tot.returnQty,
        netSales: Math.round(tot.netSales), grossSales: Math.round(tot.grossSales), returnAmt: Math.round(tot.returnAmt),
        prevNetSales: Math.round(pTot.netSales), yoyDiff: Math.round(tot.netSales - pTot.netSales),
        retQtyRate: Number(tot.retQtyRate.toFixed(2)), retAmtRate: Number(tot.retAmtRate.toFixed(2)),
        ...(hasAnyGoal ? {
          goalAmt: Math.round(totGoal),
          goalRate: totGoal > 0 ? Number(((netInGoalMonths / totGoal) * 100).toFixed(2)) : 0,
          goalDiff: Math.round(netInGoalMonths - totGoal)
        } : {})
      };
      return { cols, rows, totalRow };
    }
    function buildGroupSheetData(curr, prev, isYoyActive, activeYms = []) {
      const grps = attachCumulativeShare(aggregateByGroup(curr, prev)), tot = calcMetrics(curr), pTot = calcMetrics(prev);
      const goalPoolYms = resolveGoalTargetYms(activeYms);
      const hasGrpGoals = goalPoolYms.length > 0 && grps.some(g => goalPoolYms.some(ym => getGoalAmount(ym, g.group) > 0));
      const hasUnsetGoalMonths = hasGrpGoals && activeYms.some(ym => getGoalAmount(ym, 'ALL') <= 0);
      const cols = [
        { key: 'rank', header: '순위', align: 'center', minW: 7 },
        { key: 'group', header: '품목그룹', minW: 18 },
        ...(hasGrpGoals ? [
          { key: 'goalAmt', header: hasUnsetGoalMonths ? '목표매출(설정월)' : '목표매출(VAT별도)', type: 'int', minW: 16 },
          { key: 'goalRate', header: hasUnsetGoalMonths ? '목표달성률(설정월%)' : '목표달성률(%)', type: 'pct', minW: 15 },
          { key: 'goalDiff', header: hasUnsetGoalMonths ? '목표대비차액(설정월)' : '목표대비차액', type: 'int', negativeRed: true, minW: 16 }
        ] : []),
        ...commonMetricCols(isYoyActive, true)
      ];
      let totGoal = 0, totActInGoals = 0;
      const rows = grps.map((g, i) => {
        const gGoalYms = hasGrpGoals ? goalPoolYms.filter(ym => getGoalAmount(ym, g.group) > 0) : [];
        const gGoalYmSet = new Set(gGoalYms);
        const gGoal = gGoalYms.reduce((s, ym) => s + getGoalAmount(ym, g.group), 0);
        const gActInGoals = gGoal > 0
          ? curr.reduce((s, r) => (r.group === g.group && gGoalYmSet.has(r.ym)) ? s + (r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt) : s, 0)
          : 0;
        if (gGoal > 0) { totGoal += gGoal; totActInGoals += gActInGoals; }
        return {
          rank: i + 1, group: g.group,
          ...(hasGrpGoals ? {
            goalAmt: Math.round(gGoal),
            goalRate: gGoal > 0 ? Number(((gActInGoals / gGoal) * 100).toFixed(2)) : 0,
            goalDiff: gGoal > 0 ? Math.round(gActInGoals - gGoal) : 0
          } : {}),
          normQty: g.normQty, returnQty: g.returnQty, netSales: Math.round(g.netSales), grossSales: Math.round(g.grossSales), returnAmt: Math.round(g.returnAmt), prevNetSales: Math.round(g.prevNetSales), yoyDiff: Math.round(g.yoyDiff), retQtyRate: Number(g.retQtyRate.toFixed(2)), retAmtRate: Number(g.retAmtRate.toFixed(2)), sharePct: Number(g.sharePct.toFixed(2)), cumSharePct: Number(g.cumSharePct.toFixed(2))
        };
      });
      const totalRow = {
        rank: '합계', group: `총 ${grps.length}개 품목그룹`,
        ...(hasGrpGoals ? {
          goalAmt: Math.round(totGoal),
          goalRate: totGoal > 0 ? Number(((totActInGoals / totGoal) * 100).toFixed(2)) : 0,
          goalDiff: Math.round(totActInGoals - totGoal)
        } : {}),
        normQty: tot.normQty, returnQty: tot.returnQty, netSales: Math.round(tot.netSales), grossSales: Math.round(tot.grossSales), returnAmt: Math.round(tot.returnAmt), prevNetSales: Math.round(pTot.netSales), yoyDiff: Math.round(tot.netSales - pTot.netSales), retQtyRate: Number(tot.retQtyRate.toFixed(2)), retAmtRate: Number(tot.retAmtRate.toFixed(2)), sharePct: 100, cumSharePct: 100
      };
      return { cols, rows, totalRow };
    }

    