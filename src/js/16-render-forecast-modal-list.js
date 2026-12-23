function renderForecastModalList() {
      const tbody = document.getElementById('forecastListTbody'), totalEl = document.getElementById('forecastModalTotalSummary');
      if (!tbody) return;
      const enabledSum = STATE.forecastItems.filter(f => f.enabled !== false).reduce((s, f) => s + (Number(f.netSales) || 0), 0);
      if (totalEl) totalEl.textContent = `활성 반영 합계: ${fmtWon(enabledSum)}`;
      if (!STATE.forecastItems.length) { tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-400">등록된 마감 예상매출 내역이 없습니다. 위 폼에서 예상 출고액을 입력해 보세요.</td></tr>`; return; }
      tbody.innerHTML = [...STATE.forecastItems].sort((a, b) => b.date.localeCompare(a.date)).map(f => {
        const isEn = f.enabled !== false, uClient = f.unifiedClient || '마감 예상매출', ch = f.unifiedClient ? resolveUnifiedClientChannel(f.unifiedClient) : '기타';
        return `<tr class="${isEn ? 'bg-white hover:bg-sky-50/40' : 'bg-slate-50/80 text-slate-400'}"><td class="py-2 px-2.5 text-center"><input type="checkbox" data-fc-id="${escapeHtml(f.id)}" ${isEn ? 'checked' : ''} class="chk-toggle-forecast rounded text-sky-600 cursor-pointer" /></td><td class="py-2 px-2.5 text-center font-mono">${escapeHtml(f.date)}</td><td class="py-2 px-2.5 font-semibold ${isEn ? 'text-slate-900' : 'line-through'}">${escapeHtml(f.memo || '-')}</td><td class="py-2 px-2.5"><div class="flex items-center gap-1 flex-wrap"><span class="font-medium">${escapeHtml(uClient)}</span>${renderChannelBadgeHtml(ch)}<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${escapeHtml(f.group || '마감예상')}</span></div></td><td class="py-2 px-2.5 text-right font-bold ${isEn ? 'text-sky-700' : 'text-slate-400'}">${fmtWon(f.netSales)}</td><td class="py-2 px-2.5 text-right whitespace-nowrap"><button type="button" data-fc-id="${escapeHtml(f.id)}" class="btn-edit-forecast text-xs text-slate-600 hover:text-sky-700 mr-2">수정</button><button type="button" data-fc-id="${escapeHtml(f.id)}" class="btn-del-forecast text-xs text-rose-600 hover:underline">삭제</button></td></tr>`;
      }).join('');
    }

    function renderGoalMonthsGrid(yearStr) {
      const mList = ['01','02','03','04','05','06','07','08','09','10','11','12'];
      const grpNames = getTargetGroupNames();
      const colTotals = new Array(12).fill(0);
      let grandTotal = 0;

      const bodyRowsHtml = grpNames.map(grp => {
        let rowSum = 0;
        const hex = getProductGroupColor(grp);
        const cells = mList.map((mm, mIdx) => {
          const ym = `${yearStr}-${mm}`;
          const wonVal = getGoalAmount(ym, grp);
          rowSum += wonVal;
          colTotals[mIdx] += wonVal;
          const mwVal = wonVal > 0 ? Math.round(wonVal / 10000) : '';
          return `<td class="p-1.5 border-l border-slate-200"><input type="number" data-ym="${ym}" data-grp="${escapeHtml(grp)}" value="${mwVal}" placeholder="0" class="goal-month-input h-8 px-1.5 text-xs font-bold text-right border border-slate-300 rounded-md bg-white w-[74px] focus:outline-none focus:border-emerald-500" /></td>`;
        }).join('');
        grandTotal += rowSum;
        return `<tr class="hover:bg-slate-50"><td class="py-2 px-3 font-bold text-slate-800 whitespace-nowrap sticky left-0 bg-white z-10 border-r border-slate-200"><span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${hex};"></span><span>${escapeHtml(grp)}</span></span></td>${cells}<td data-goal-row-total="${escapeHtml(grp)}" class="py-2 px-3 text-right font-extrabold text-emerald-700 bg-emerald-50/40 border-l border-slate-200 whitespace-nowrap">${fmtManWon(rowSum)}원</td></tr>`;
      }).join('');

      const footerCells = mList.map((mm, mIdx) => `<td data-goal-col-total="${yearStr}-${mm}" class="py-2 px-2 text-right font-bold text-slate-800 border-l border-slate-200 whitespace-nowrap">${fmtManWon(colTotals[mIdx])}</td>`).join('');

      document.getElementById('goalMonthsGrid').innerHTML = `
        <table class="w-full text-xs text-left border-collapse">
          <thead class="bg-slate-100 text-slate-700 border-b border-slate-200">
            <tr>
              <th class="py-2.5 px-3 font-bold whitespace-nowrap sticky left-0 bg-slate-100 z-10 border-r border-slate-200">품목그룹 (만원)</th>
              ${mList.map(mm => `<th class="py-2.5 px-2 font-bold text-center border-l border-slate-200 whitespace-nowrap">${Number(mm)}월</th>`).join('')}
              <th class="py-2.5 px-3 font-bold text-right bg-emerald-50 text-emerald-900 border-l border-slate-200 whitespace-nowrap">연간 합계</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">${bodyRowsHtml}</tbody>
          <tfoot class="bg-slate-100 border-t-2 border-slate-300">
            <tr>
              <td class="py-2 px-3 font-extrabold text-slate-900 whitespace-nowrap sticky left-0 bg-slate-100 z-10 border-r border-slate-200">월별 합계</td>
              ${footerCells}
              <td id="goalGridGrandTotal" class="py-2 px-3 text-right font-extrabold text-blue-800 bg-blue-50 border-l border-slate-200 whitespace-nowrap">${fmtManWon(grandTotal)}원</td>
            </tr>
          </tfoot>
        </table>`;
      document.getElementById('goalModalYearTotalText').textContent = `${yearStr}년 연간 목표 합계: ${fmtWon(grandTotal)}`;
    }

    function recalcGoalModalGridTotals() {
      const yearStr = document.getElementById('selectGoalYear').value;
      const mList = ['01','02','03','04','05','06','07','08','09','10','11','12'];
      const rowSums = new Map(getTargetGroupNames().map(g => [g, 0]));
      const colSums = new Map(mList.map(mm => [`${yearStr}-${mm}`, 0]));
      let grand = 0;
      document.querySelectorAll('.goal-month-input').forEach(inp => {
        const won = (Number(inp.value) || 0) * 10000;
        const grp = inp.dataset.grp, ym = inp.dataset.ym;
        if (rowSums.has(grp)) rowSums.set(grp, rowSums.get(grp) + won);
        if (colSums.has(ym)) colSums.set(ym, colSums.get(ym) + won);
        grand += won;
      });
      rowSums.forEach((v, g) => {
        const el = document.querySelector(`[data-goal-row-total="${CSS.escape(g)}"]`);
        if (el) el.textContent = `${fmtManWon(v)}원`;
      });
      colSums.forEach((v, ym) => {
        const el = document.querySelector(`[data-goal-col-total="${ym}"]`);
        if (el) el.textContent = fmtManWon(v);
      });
      const gEl = document.getElementById('goalGridGrandTotal');
      if (gEl) gEl.textContent = `${fmtManWon(grand)}원`;
      document.getElementById('goalModalYearTotalText').textContent = `${yearStr}년 연간 목표 합계: ${fmtWon(grand)}`;
    }

    function parseTargetGoalsWorkbook(buf) {
      ensureSheetJs();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
return parseTargetGoalMatrix(matrix);
}
function parseTargetGoalMatrix(matrix){
      let headerRowIdx = -1, yearStr = document.getElementById('selectGoalYear')?.value || '2026';
      const monthCols = {};
      for (let r = 0; r < Math.min(10, matrix.length); r++) {
        const row = matrix[r] || [];
        let foundM = 0;
        row.forEach((cell, cIdx) => {
          const s = String(cell || '').trim();
          if (/^20\d{2}$/.test(s)) yearStr = s;
          const mMatch = s.match(/^(\d{1,2})월$/);
          if (mMatch) {
            monthCols[String(Number(mMatch[1])).padStart(2, '0')] = cIdx;
            foundM++;
          }
        });
        if (foundM >= 6) { headerRowIdx = r; break; }
      }
      if (headerRowIdx < 0) throw new Error('월별(1월~12월) 헤더를 찾을 수 없습니다.');

      const validGroups = new Set(getTargetGroupNames());
      const parsed = {};
      for (let r = headerRowIdx + 1; r < matrix.length; r++) {
        const row = matrix[r] || [];
        const labelCell = row.find(c => typeof c === 'string' && c.trim() !== '');
        if (!labelCell) continue;
        const lbl = labelCell.trim();
        if (lbl === '합계' || lbl === '총계') continue;
        const mappedGrp = normalizeGroupName(lbl);
        if (!validGroups.has(mappedGrp)) continue;
        Object.entries(monthCols).forEach(([mm, cIdx]) => {
          const ym = `${yearStr}-${mm}`;
          const val = Number(String(row[cIdx] ?? 0).replace(/,/g, '')) || 0;
          if (!parsed[ym]) parsed[ym] = {};
          parsed[ym][mappedGrp] = (parsed[ym][mappedGrp] || 0) + val;
        });
      }
      return { yearStr, goals: parsed };
    }
function applyTargetGoals({yearStr,goals}){
          Object.assign(STATE.monthlyGoals, goals);
          const sel = document.getElementById('selectGoalYear');
          if (![...sel.options].some(o => o.value === yearStr)) {
            const opt = document.createElement('option');
            opt.value = yearStr; opt.textContent = `${yearStr}년`;
            sel.appendChild(opt);
          }
          sel.value = yearStr;
          renderGoalMonthsGrid(yearStr);
          showToast(`${yearStr}년 품목그룹별 목표 엑셀을 불러왔습니다. [목표 매출 저장]을 눌러 반영하세요.`, 'success');
}
    function saveMonthlyGoalsToStorage() { localStorage.setItem(STORAGE_KEY_GOALS, JSON.stringify(STATE.monthlyGoals)); refreshAllViews(); }

    function saveChannelsToStorage() {
      localStorage.setItem(STORAGE_KEY_CHANNELS, JSON.stringify(STATE.channels));
      localStorage.setItem(STORAGE_KEY_CHANNEL_COLORS, JSON.stringify(STATE.channelColors));
      precomputeClientMappings(); renderChannelManageTable(); renderAliasRulesTable(); refreshAllViews();
    }

    function renderChannelManageTable() {
      const tbody = document.getElementById('channelManageTbody');
      if (!tbody) return;
      tbody.innerHTML = STATE.channels.map((ch, idx) => {
        const isEtc = ch === '기타', hex = getChannelColor(ch), rgbStr = formatRgbString(hex);
        const ruleCnt = STATE.aliasRules.filter(r => (r.channel || '기타') === ch).length;
        if (STATE.editingChannelIdx === idx) {
          return `<tr class="bg-violet-50/70"><td class="py-2.5 px-3">${isEtc ? `<div class="flex items-center gap-1.5 font-bold text-slate-700"><span>기타</span><span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">기본 채널</span></div>` : `<input type="text" id="editChannelInput_${idx}" value="${escapeHtml(ch)}" class="h-8 px-2.5 text-xs font-bold border border-violet-400 rounded-lg bg-white w-full focus:outline-none" />`}</td><td class="py-2.5 px-3 space-y-1.5"><div class="flex items-center gap-1.5"><input type="color" id="editChannelPicker_${idx}" data-edit-picker="${idx}" value="${hex}" class="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0" /><span class="text-[10px] font-bold text-slate-400">RGB</span><input type="text" id="editChannelRgb_${idx}" data-edit-rgb="${idx}" value="${rgbStr}" class="h-7 px-2 text-xs font-mono border border-violet-300 rounded bg-white w-28 tabular-nums" /><button type="button" data-edit-distinct="${idx}" class="text-[11px] font-bold text-violet-700 hover:underline whitespace-nowrap">임의추천</button></div><div class="flex items-center gap-1 flex-wrap">${CHANNEL_PALETTE_PRESETS.map(p => `<button type="button" data-idx="${idx}" data-edit-palette="${p}" class="w-4 h-4 rounded-full border border-white shadow-sm hover:scale-110 transition-transform cursor-pointer" style="background-color:${p};"></button>`).join('')}</div></td><td class="py-2.5 px-3 text-center tabular-nums text-slate-600">${fmtNum(ruleCnt)}건</td><td class="py-2.5 px-3 text-right whitespace-nowrap"><button type="button" data-idx="${idx}" class="btn-save-channel text-xs font-bold text-emerald-700 hover:underline mr-2">저장</button><button type="button" class="btn-cancel-channel text-xs text-slate-500 hover:underline">취소</button></td></tr>`;
        }
        return `<tr class="hover:bg-slate-50"><td class="py-2.5 px-3">${renderChannelBadgeHtml(ch)}${isEtc ? `<span class="ml-1 text-[10px] text-slate-400">(기본)</span>` : ''}</td><td class="py-2.5 px-3 font-mono text-[11px] text-slate-600 tabular-nums"><div class="flex items-center gap-2"><span class="w-3.5 h-3.5 rounded-sm border border-slate-300 shrink-0" style="background-color:${hex};"></span><span>rgb(${rgbStr})</span><span class="text-slate-400 uppercase">${hex}</span></div></td><td class="py-2.5 px-3 text-center tabular-nums font-semibold text-slate-700">${fmtNum(ruleCnt)}건</td><td class="py-2.5 px-3 text-right whitespace-nowrap"><button type="button" data-idx="${idx}" class="btn-edit-channel text-xs text-slate-600 hover:text-violet-700 ${isEtc ? '' : 'mr-2'}">수정</button>${isEtc ? '' : `<button type="button" data-idx="${idx}" class="btn-del-channel text-xs text-rose-600 hover:underline">삭제</button>`}</td></tr>`;
      }).join('');
    }

    