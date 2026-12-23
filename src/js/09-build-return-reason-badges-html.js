function buildReturnReasonBadgesHtml(rows) {
      const rets = rows.filter(r => r.isReturn);
      if (!rets.length) return '';
      const cats = { '단순변심': 0, '파손/불량': 0, '주문실수/오출고': 0, '이월/반출': 0, '기타사유': 0 };
      for (const r of rets) cats[classifyReturnNoteCategory(r.note)]++;
      return `<span class="font-bold text-rose-800 mr-1">반품 사유 요약(총 ${fmtNum(rets.length)}건):</span>` +
        Object.entries(cats).filter(([, cnt]) => cnt > 0).map(([k, cnt]) =>
          `<span class="px-2 py-0.5 rounded-full bg-white border border-rose-200 text-rose-700 font-semibold">${k} ${fmtNum(cnt)}건 (${((cnt/rets.length)*100).toFixed(0)}%)</span>`
        ).join('');
    }

    /* ===== [SEC-06] 종합 대시보드 렌더링 (1줄 게이지 스트랩, 도넛 2종, 요일별, 이상 징후) ===== */
    function countWeekdaysInRange(year, month1to12, startDay, endDay) {
      let cnt = 0;
      for (let d = startDay; d <= endDay; d++) {
        const dow = new Date(year, month1to12 - 1, d).getDay();
        if (dow !== 0 && dow !== 6) cnt++;
      }
      return cnt;
    }

    function renderDashboardGoalPaceCard(curr, prev, activeYms, prevYear, isYoyActive) {
      const container = document.getElementById('dashboardGoalPaceCard');
      document.getElementById('goalStrapTooltip')?.classList.add('hidden');
      if (!container || !activeYms.length) { container?.classList.add('hidden'); return; }
      container.classList.remove('hidden');

      const targetYear = STATE.selectedYear !== 'ALL' ? STATE.selectedYear : (activeYms[activeYms.length - 1]?.slice(0, 4) || String(new Date().getFullYear()));
      const targetYearNum = Number(targetYear);
      const targetGrpNames = getTargetGroupNames();
      const activeGoalGrp = targetGrpNames.includes(STATE.goalGroupFilter) ? STATE.goalGroupFilter : 'ALL';
      const prevYearStr = prevYear || String(targetYearNum - 1);
      // 전체 누적에서도 목표 카드는 표시된 한 해의 목표와 같은 해 실적만 비교한다.
      const byMonthCurr = new Map(), byMonthPrev = new Map();
      const byGroupMonthCurr = new Map(targetGrpNames.map(g => [g, new Map()]));
      const addNet = (map, r) => map.set(r.mm, (map.get(r.mm) || 0) + (r.isReturn ? -Math.abs(r.supplyAmt) : r.supplyAmt));
      for (const r of curr) {
        if (r.year !== targetYear) continue;
        const groupMap = byGroupMonthCurr.get(r.group);
        if (groupMap) addNet(groupMap, r);
        if (activeGoalGrp === 'ALL' || r.group === activeGoalGrp) addNet(byMonthCurr, r);
      }
      if (isYoyActive) for (const r of prev) {
        if (activeGoalGrp === 'ALL' || r.group === activeGoalGrp) addNet(byMonthPrev, r);
      }

      const allMonths = Array.from({length:12}, (_, i) => String(i + 1).padStart(2, '0'));
      const selSet = new Set(STATE.selectedMonths);
      const summaryMonths = allMonths.filter(mm => !selSet.size || selSet.has(mm));
      const periodName = months => formatSidebarPeriod(months.map(mm => targetYear + '-' + mm));
      const periodTitle = summaryMonths.length === 12 ? targetYear + '년' : periodName(summaryMonths);
      const activeUnit = ['year','half','quarter','month'].includes(STATE.goalStrapUnit) ? STATE.goalStrapUnit : 'quarter';
      const span = {year:12, half:6, quarter:3, month:1}[activeUnit];
      const segments = [];
      for (let start = 0; start < 12; start += span) {
        const months = allMonths.slice(start, start + span).filter(mm => !selSet.size || selSet.has(mm));
        if (!months.length) continue;
        const index = start / span;
        const shortLabel = activeUnit === 'month' ? (start + 1) + '월'
          : activeUnit === 'quarter' ? (index + 1) + 'Q'
          : activeUnit === 'half' ? (index ? '하반기' : '상반기')
          : months.length === 12 ? '연간 전체' : '선택 월 합계';
        const title = periodName(months) + (span === 1 ? '' : ' · ' + shortLabel);
        segments.push({months, shortLabel, title, index});
      }
      // 목표가 있는 달만 분모와 분자에 함께 포함한다. 매출이 없는 목표 월도 유지한다.
      const goalStats = (months, group, actuals) => {
        let goal = 0, act = 0;
        const goalMonths = [];
        for (const mm of months) {
          const amount = getGoalAmount(targetYear + '-' + mm, group);
          if (amount <= 0) continue;
          goalMonths.push(mm);
          goal += amount;
          act += actuals.get(mm) || 0;
        }
        return {goal, act, goalMonths, rate: goal > 0 ? act / goal * 100 : 0};
      };
      const {goal:totalGoal, act:totalAct, rate:overallPct} = goalStats(summaryMonths, activeGoalGrp, byMonthCurr);

      const unitBtns = [{ id: 'year', label: '연간' }, { id: 'half', label: '반기' }, { id: 'quarter', label: '분기' }, { id: 'month', label: '월별' }]
        .map(u => `<button type="button" data-goal-unit="${u.id}" class="goal-unit-btn px-2 py-0.5 rounded text-[11px] transition-all ${activeUnit === u.id ? 'font-bold bg-indigo-600 text-white shadow-sm' : 'font-medium text-slate-600 hover:text-slate-900'}">${u.label}</button>`).join('');

      const grpTabsHtml = ['ALL', ...targetGrpNames].map(g => {
        const isAct = activeGoalGrp === g;
        const lbl = g === 'ALL' ? '전체' : g;
        return `<button type="button" data-goal-grp="${escapeHtml(g)}" class="goal-grp-btn px-2 py-0.5 rounded text-[11px] transition-all whitespace-nowrap ${isAct ? 'font-bold bg-blue-600 text-white shadow-sm' : 'font-medium text-slate-600 hover:text-slate-900'}">${escapeHtml(lbl)}</button>`;
      }).join('');

      const segHtml = segments.map(seg => {
        const {goalMonths, goal:segGoal, act:segAct} = goalStats(seg.months, activeGoalGrp, byMonthCurr);
        const segPrevAct = isYoyActive ? goalMonths.reduce((s, mm) => s + (byMonthPrev.get(mm) || 0), 0) : 0;
        const isSelSeg = selSet.size > 0 && seg.months.length === selSet.size;

        let paceNote = '';
        if (seg.months.length === 1 && segGoal > 0) {
          const mo = Number(seg.months[0]), ym = `${targetYear}-${seg.months[0]}`, dim = new Date(targetYearNum, mo, 0).getDate();
          const refDay = STATE.latestShipDate?.startsWith(ym) ? Math.min(dim, Math.max(1, Number(STATE.latestShipDate.slice(8, 10)) || 1)) : (STATE.latestShipDate && STATE.latestShipDate < `${ym}-01` ? 0 : dim);
          const eBiz = refDay > 0 ? countWeekdaysInRange(targetYearNum, mo, 1, refDay) : 0;
          const rBiz = refDay < dim ? countWeekdaysInRange(targetYearNum, mo, refDay + 1, dim) : 0;
          const diff = segAct - segGoal;
          paceNote = diff >= 0 ? `경과 ${eBiz}일 · 목표 달성 완료` : (rBiz > 0 ? `경과 ${eBiz}일 · 잔여 ${rBiz}영업일 (일평균 ${fmtManWon(Math.abs(diff) / rBiz)}원 필요)` : `경과 ${eBiz}일 · 잔여 영업일 없음`);
        }

        const grpLabel = activeGoalGrp === 'ALL' ? '' : ` [${activeGoalGrp}]`;
        const partialNote = (goalMonths.length > 0 && goalMonths.length < seg.months.length) ? `${goalMonths.map(m => `${Number(m)}월`).join('·')} 목표기준` : '';
        const tipPayload = escapeHtml(JSON.stringify({ title: `${seg.title}${grpLabel}`, partialNote, goal: segGoal, act: segAct, prevAct: segPrevAct, isYoy: isYoyActive, prevYear: prevYearStr, paceNote }));

        return '<button type="button" class="goal-strap-seg'+(isSelSeg?' ring-2':'')+'" data-seg-months="'+seg.months.join(',')+'" data-seg-has-goal="'+(segGoal>0?'1':'0')+'" data-target-year="'+targetYear+'" data-tip="'+tipPayload+'"></button>';
      }).join('');

      const level = n=>Math.min(100,Math.max(0,n));
      const ring=(value,color)=>{
        const pos=level(value);
        return `<span class="gc-dial" style="--gc-ink:${color};--gc-value:${pos}" aria-hidden="true">
          <svg viewBox="0 0 52 52" fill="none"><circle cx="26" cy="26" r="21" stroke="currentColor" opacity=".12" stroke-width="5.5"/>
          <circle class="gc-value" cx="26" cy="26" r="21" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" pathLength="100" stroke-dasharray="${pos} 100" transform="rotate(-90 26 26)" opacity="${pos?1:0}"/></svg>
          <b>${value.toFixed(1)}%</b></span>`;
      };
      const minis=hasAnyGroupGoalForYear(targetYear)?targetGrpNames.map(g=>{
        const {goal:amount, act:actual, rate} = goalStats(summaryMonths, g, byGroupMonthCurr.get(g));
        const hex=getProductGroupColor(g),name=escapeHtml(g);
        const tip=amount?fmtWon(actual)+' / '+fmtWon(amount)+' ('+rate.toFixed(1)+'%)':'목표 미설정';
        return `<button type="button" class="goal-grp-btn gc-mini" data-goal-grp="${name}" aria-pressed="${activeGoalGrp===g}" title="${name} · ${tip}" style="--gc-ink:${hex}">
          <span class="gc-copy"><strong>${name}</strong><small>${amount?fmtManWon(actual)+' / '+fmtManWon(amount):'목표 미설정'}</small></span>
          ${amount?ring(rate,hex):'<span class="gc-empty">—</span>'}</button>`
      }).join(''):'';
      const summary=totalGoal>0?`<strong>${overallPct.toFixed(1)}%</strong><small title="${fmtWon(totalAct)} / ${fmtWon(totalGoal)}">${fmtManWon(totalAct)} / ${fmtManWon(totalGoal)}</small>`:'<small>목표 미설정</small>';
      container.innerHTML=`<div class="gc-wrap">
        <div class="gc-top"><h3><i data-lucide="target"></i>${periodTitle} 목표</h3>
          <div class="gc-grps">${grpTabsHtml}</div>
          <div class="gc-units">${unitBtns}</div>
          <button class="btn-quick-edit-goal btn-std btn-secondary" type="button" data-open-goal-year="${targetYear}"><i data-lucide="settings-2"></i>목표 설정</button></div>
        <div class="gc-main"><div class="gc-pct">${summary}</div><div class="gc-track gc-${activeUnit}">${segHtml}</div></div>
        ${minis?'<div class="gc-minis">'+minis+'</div>':''}</div>`;
      const strokes=['#376ff5','#12bfd4','#9060ee','#5366f9'];
      container.querySelectorAll('.goal-strap-seg').forEach((btn,i)=>{
        const stats=JSON.parse(btn.dataset.tip);
        const done=stats.goal>0, rate=done?stats.act*100/stats.goal:0;
        const short=segments[i].shortLabel;
        const pct=rate.toFixed(activeUnit==='month' && segments.length > 6 ? 0 : 1)+'%';
        btn.setAttribute('aria-label',stats.title+' '+(done?pct:'목표 미설정, 목표 설정 열기'));
        btn.setAttribute('aria-pressed',String(btn.classList.contains('ring-2')));
        btn.style.setProperty('--gc-level',level(rate)+'%');
        btn.style.setProperty('--gc-ink',strokes[segments[i].index%4]);
        // When actual sales exceed the target, the full rail represents actual sales.
        if (done && stats.act > stats.goal) {
          btn.classList.add('gc-over');
          btn.style.setProperty('--gc-target', (stats.goal / stats.act * 100) + '%');
        }
        btn.innerHTML='<span class="gc-ticks"><b>'+short+'</b><em>'+(done?pct:'미설정')+'</em></span>'+
          '<span class="gc-rail">'+(done?'<i></i>':'')+'</span>';
      });


    }

    