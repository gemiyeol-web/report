function normalizeExcelDate(val) {
      if (val === null || val === undefined || val === '') return null;
      if (val instanceof Date && !isNaN(val.getTime())) return `${val.getFullYear()}-${String(val.getMonth()+1).padStart(2,'0')}-${String(val.getDate()).padStart(2,'0')}`;
      if (typeof val === 'number' && val > 20000 && val < 90000) {
      ensureSheetJs();
        if (typeof XLSX !== 'undefined' && XLSX.SSF && typeof XLSX.SSF.parse_date_code === 'function') {
          const p = XLSX.SSF.parse_date_code(val);
          if (p && p.y && p.m && p.d) return `${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`;
        }
        const d = new Date(Math.round((val - 25569) * 86400) * 1000);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
      }
      const m = String(val).trim().match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
      return m ? `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}` : null;
    }
    const cleanStr = (v) => (v === null || v === undefined || String(v).trim() === '') ? null : String(v).trim();
    const getTargetGroupNames = () => (Array.isArray(STATE.targetGroupConfigs) && STATE.targetGroupConfigs.length
      ? STATE.targetGroupConfigs.map(g => g.name)
      : DEFAULT_TARGET_GROUP_CONFIGS.map(g => g.name));

    /* 동적 품목그룹 매핑 규칙:
       - 사용자 설정(STATE.targetGroupConfigs)의 rawGroups에 명시된 원본 품목그룹은 해당 그룹명으로 매핑
       - 미지정(미분류 포함) 나머지 전체는 isFallback 그룹(기본: 벤타/보네이도/UVH)으로 통합 */
    function normalizeGroupName(rawGroup) {
      const s = cleanStr(rawGroup);
      const cfgs = Array.isArray(STATE.targetGroupConfigs) && STATE.targetGroupConfigs.length
        ? STATE.targetGroupConfigs
        : DEFAULT_TARGET_GROUP_CONFIGS;
      const fallbackCfg = cfgs.find(c => c.isFallback) || cfgs[cfgs.length - 1];
      const fallbackName = fallbackCfg ? fallbackCfg.name : '벤타/보네이도/UVH';

      if (!s || s === '미분류') return fallbackName;
      if (s === '마감예상') return '마감예상';

      const compact = s.replace(/\s+/g, '');
      for (const cfg of cfgs) {
        if (cfg.name.replace(/\s+/g, '') === compact) return cfg.name;
        if (Array.isArray(cfg.rawGroups) && cfg.rawGroups.some(rg => String(rg || '').replace(/\s+/g, '') === compact)) {
          return cfg.name;
        }
      }
      return fallbackName;
    }

    function recomputeProductGroups() {
      for (const r of STATE.allRows) {
        if (r.isForecast && r.group === '마감예상') continue;
        const rawG = r.rawGroup || r.group;
        r.group = normalizeGroupName(rawG);
      }
      STATE.dataRev++;
      FILTER_CACHE.key = '';
      COMBINED_ROWS_CACHE.key = '';
    }

    function getGoalAmount(ym, group = 'ALL') {
      const entry = STATE.monthlyGoals?.[ym];
      if (!entry) return 0;
      if (typeof entry === 'number') {
        return group === 'ALL' ? (Number(entry) || 0) : 0;
      }
      if (typeof entry === 'object') {
        if (group === 'ALL') {
          const byCfg = getTargetGroupNames().reduce((sum, g) => sum + (Number(entry[g]) || 0), 0);
          if (byCfg > 0) return byCfg;
          return Object.values(entry).reduce((sum, v) => sum + (Number(v) > 0 ? Number(v) : 0), 0);
        }
        return Number(entry[group]) || 0;
      }
      return 0;
    }

    function hasAnyGroupGoalForYear(yearStr) {
      const grpNames = getTargetGroupNames();
      return ['01','02','03','04','05','06','07','08','09','10','11','12'].some(mm => {
        const entry = STATE.monthlyGoals?.[`${yearStr}-${mm}`];
        return entry && typeof entry === 'object' && grpNames.some(g => (Number(entry[g]) || 0) > 0);
      });
    }

    /* 현재 화면에 선택된 연월(activeYms) 범위 내에서만 분기·반기·연간(선택기간 누계) 목표 및 실적 산출 */
    /* ZALNET V8.1: 목표가 입력된 연도는 '전체년도' 선택 시에도 누락 없이 포함 */
    function resolveGoalTargetYms(activeYms) {
      const baseYms = [...new Set(activeYms || [])].filter(Boolean).sort();
      const allMonths = ['01','02','03','04','05','06','07','08','09','10','11','12'];
      const selMonths = (Array.isArray(STATE.selectedMonths) && STATE.selectedMonths.length > 0)
        ? [...new Set(STATE.selectedMonths)].sort()
        : allMonths;

      if (STATE.selectedYear && STATE.selectedYear !== 'ALL') {
        return selMonths.map(mm => `${STATE.selectedYear}-${mm}`);
      }

      const goalYearSet = new Set();
      Object.keys(STATE.monthlyGoals || {}).forEach(ym => {
        if (/^\d{4}-\d{2}$/.test(ym) && getGoalAmount(ym, 'ALL') > 0) {
          goalYearSet.add(ym.slice(0, 4));
        }
      });

      const dataYearSet = new Set(baseYms.map(ym => ym.slice(0, 4)));
      const matchedYears = [...goalYearSet].filter(y => dataYearSet.size === 0 || dataYearSet.has(y)).sort();
      const targetYears = matchedYears.length > 0 ? matchedYears : [...goalYearSet].sort();

      if (targetYears.length === 0) return baseYms;

      const out = [];
      targetYears.forEach(y => {
        selMonths.forEach(mm => {
          const ym = `${y}-${mm}`;
          if (getGoalAmount(ym, 'ALL') > 0) out.push(ym);
        });
      });
      return out.length > 0 ? out : baseYms;
    }
    function buildScopedPeriodGoalStats(activeYms, rowsInScope, group = 'ALL') {
      const sortedYms = [...new Set(activeYms || [])].sort();
      if (!sortedYms.length) return { months: [], quarters: [], halves: [], years: [], grand: { goal: 0, act: 0, rate: 0, diff: 0, hasGoal: false } };

      const rowsByYm = new Map();
      for (const r of (rowsInScope || [])) {
        if (group !== 'ALL' && r.group !== group) continue;
        const net = r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt;
        rowsByYm.set(r.ym, (rowsByYm.get(r.ym) || 0) + net);
      }

      const monthItems = sortedYms.map(ym => {
        const goal = getGoalAmount(ym, group);
        const act = rowsByYm.get(ym) || 0;
        const rate = goal > 0 ? (act / goal) * 100 : 0;
        return { ym, year: ym.slice(0, 4), mm: ym.slice(5, 7), goal, act, rate, diff: act - goal, hasGoal: goal > 0 };
      });

      const groupBuckets = (items, keyFn) => {
        const map = new Map();
        for (const it of items) {
          const meta = keyFn(it);
          let b = map.get(meta.key);
          if (!b) { b = { ...meta, months: [], goalMonths: [], goal: 0, goalAct: 0, totalAct: 0, goalMonthCount: 0 }; map.set(meta.key, b); }
          b.months.push(it.ym);
          b.totalAct += it.act;
          if (it.hasGoal) {
            b.goalMonths.push(it.ym);
            b.goal += it.goal;
            b.goalAct += it.act;
            b.goalMonthCount++;
          }
        }
        return [...map.values()].map(b => {
          const hasGoal = b.goal > 0;
          const act = hasGoal ? b.goalAct : b.totalAct;
          return {
            ...b,
            months: hasGoal ? b.goalMonths : b.months,
            act,
            rate: hasGoal ? (act / b.goal) * 100 : 0,
            diff: act - b.goal,
            hasGoal
          };
        });
      };

      const quarters = groupBuckets(monthItems, it => {
        const q = Math.ceil(Number(it.mm) / 3);
        return { key: `${it.year}-Q${q}`, year: it.year, q, label: `${it.year}년 ${q}분기 (${q}Q)`, shortLabel: `${q}분기 (${q}Q)` };
      });

      const halves = groupBuckets(monthItems, it => {
        const h = Number(it.mm) <= 6 ? 1 : 2;
        return { key: `${it.year}-H${h}`, year: it.year, h, label: `${it.year}년 ${h === 1 ? '상반기 (1~6월)' : '하반기 (7~12월)'}`, shortLabel: h === 1 ? '상반기' : '하반기' };
      });

      const years = groupBuckets(monthItems, it => ({
        key: it.year, year: it.year, label: `${it.year}년 선택기간 누계`, shortLabel: `${it.year}년`
      }));

      const goalOnlyMonths = monthItems.filter(x => x.hasGoal);
      const grandGoal = goalOnlyMonths.reduce((s, x) => s + x.goal, 0);
      const grandAct = goalOnlyMonths.reduce((s, x) => s + x.act, 0);
      const grandTotalAct = monthItems.reduce((s, x) => s + x.act, 0);
      return {
        months: monthItems,
        quarters,
        halves,
        years,
        grand: {
          goal: grandGoal,
          act: grandAct,
          totalAct: grandTotalAct,
          goalMonthCount: goalOnlyMonths.length,
          rate: grandGoal > 0 ? (grandAct / grandGoal) * 100 : 0,
          diff: grandAct - grandGoal,
          hasGoal: grandGoal > 0
        }
      };
    }

    function classifyCarryoverRow(r) {
      const note = String(r.note || ''), hasKw = /이월|반출/.test(note);
      const outYm = String(r.outNo || '').match(/^(\d{6})/);
      if (hasKw && Number(r.supplyAmt) === 0) return 'ZERO_LOGISTICS';
      if (hasKw && Number(r.supplyAmt) !== 0) return 'PRICED_CARRYOVER';
      if (outYm && outYm[1] < String(r.ym || '').replace('-', '')) return 'PREV_SLIP_NEXT_MONTH';
      return 'NORMAL';
    }

    function parseErpWorkbook(buf) {
      ensureSheetJs();
      const wb = XLSX.read(buf, { type: 'array', cellDates: false });
      const ws = wb.Sheets[wb.SheetNames.includes('납품출고처리현황') ? '납품출고처리현황' : wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
return parseErpMatrix(matrix);
}
function parseErpMatrix(matrix){
      let hIdx = 0;
      for (let i = 0; i < Math.min(15, matrix.length); i++) {
        const rc = (matrix[i] || []).map(c => String(c || '').replace(/\s+/g, ''));
        if (rc.includes('출고일자') && (rc.includes('거래처') || rc.includes('품명'))) { hIdx = i; break; }
      }
      const col = {};
      (matrix[hIdx] || []).forEach((c, i) => { const h = String(c || '').replace(/\s+/g, ''); if (h) col[h] = i; });

      const out = [];
      for (let r = hIdx + 1; r < matrix.length; r++) {
        const row = matrix[r];
        if (!row || !row.length) continue;
        const rf = cleanStr(row[col['반품']]);
        if (rf === '< 총 계 >' || rf === '<총계>') continue;
        const dateStr = normalizeExcelDate(row[col['출고일자']]);
        if (!dateStr) continue;
        const qty = Number(row[col['출고수량']]) || 0, supplyAmt = Number(row[col['금액(공급가)']]) || 0;
        const deliveryType = cleanStr(row[col['납기']]) || '';
        const rawGrp = cleanStr(row[col['품목그룹']]) || '미분류';
        const rec = {
          date: dateStr, ym: dateStr.slice(0, 7), year: dateStr.slice(0, 4), mm: dateStr.slice(5, 7), day: dateStr.slice(8, 10),
          rawGroup: rawGrp, group: normalizeGroupName(rawGrp), outNo: cleanStr(row[col['출고번호']]) || '',
          rawClient: cleanStr(row[col['거래처']]) || '(미지정)', code: cleanStr(row[col['품목코드']]) || '(코드없음)',
          name: cleanStr(row[col['품명']]) || '(품명없음)', deliveryType,
          isReturn: (deliveryType === '반품') || (qty < 0),
          qty, unitPrice: Number(row[col['단가']]) || 0, supplyAmt, vatAmt: Number(row[col['금액(부가세포함)']]) || 0,
          note: cleanStr(row[col['비고']]) || ''
        };
        rec.carryType = classifyCarryoverRow(rec);
        out.push(rec);
      }
      return out;
    }

    const calendarCache = new WeakMap();
    