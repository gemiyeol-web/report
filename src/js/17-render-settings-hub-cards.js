function renderSettingsHubCards() {
      const hubData = document.getElementById('hubCardDataSummary');
      if (hubData) hubData.innerHTML = !STATE.allRows.length ? `<p>저장된 매출 데이터: <strong>없음</strong></p><p>ERP 엑셀을 업로드하면 브라우저에 자동 보관됩니다.</p>` : `<p>데이터 기준일: <strong class="text-blue-700">${STATE.latestShipDate || '-'}</strong></p><p>누적 데이터: <strong>${STATE.availableYears.join('년, ')}년</strong> · 총 <strong>${fmtNum(STATE.allRows.length)}건</strong></p>`;

      const hubAlias = document.getElementById('hubCardAliasSummary');
      if (hubAlias) {
        const unmappedCnt = STATE.uniqueRawClientsCache.filter(it => !resolveClientInfo(it.raw).matched).length;
        hubAlias.innerHTML = `<p>등록된 통합 매핑 규칙: <strong class="text-indigo-700">${fmtNum(STATE.aliasRules.length)}개</strong></p><p>미등록 거래처 감지: <strong class="${unmappedCnt > 0 ? 'text-amber-600' : 'text-emerald-600'}">${fmtNum(unmappedCnt)}개</strong></p>`;
      }

      const hubCh = document.getElementById('hubCardChannelSummary');
      if (hubCh) hubCh.innerHTML = `<p>운영 중인 유통채널: <strong class="text-violet-700">${STATE.channels.length}개</strong></p><div class="flex flex-wrap gap-1 pt-0.5">${STATE.channels.map(c => renderChannelBadgeHtml(c, false)).join('')}</div>`;

      const hubGoal = document.getElementById('hubCardGoalSummary');
      if (hubGoal) {
        const targetYr = STATE.selectedYear !== 'ALL' ? STATE.selectedYear : (STATE.availableYears[STATE.availableYears.length - 1] || String(new Date().getFullYear()));
        const yrKeys = Object.keys(STATE.monthlyGoals).filter(k => k.startsWith(`${targetYr}-`) && getGoalAmount(k, 'ALL') > 0);
        const yrSum = yrKeys.reduce((s, k) => s + getGoalAmount(k, 'ALL'), 0);
        hubGoal.innerHTML = `<p>${targetYr}년 목표 설정 월: <strong class="text-emerald-700">${yrKeys.length}개월</strong> (${getTargetGroupNames().length}개 품목그룹 연동)</p><p>${targetYr}년 설정 목표 합계: <strong>${fmtWon(yrSum)}</strong></p>`;
      }

      const hubFc = document.getElementById('hubCardForecastSummary');
      if (hubFc) {
        const activeFc = STATE.forecastItems.filter(f => f.enabled !== false);
        const fcSum = activeFc.reduce((s, f) => s + (Number(f.netSales) || 0), 0);
        hubFc.innerHTML = activeFc.length > 0 ? `활성 예상매출: <strong class="text-sky-700">${activeFc.length}건 / 합계 ${fmtWon(fcSum)}</strong> (상단 토글 상태: <strong>${STATE.includeForecast ? '반영 ON' : '제외 OFF'}</strong>)` : `등록된 활성 마감 예상매출: <strong>없음</strong> (월말 마감 전 오후 예상 출고분을 등록해 합산 보고할 수 있습니다)`;
      }
    }

    function renderUnmappedClientsCard() {
      const card = document.getElementById('unmappedClientsCard');
      if (!card || !STATE.uniqueRawClientsCache.length) { STATE.selectedUnmappedRaws.clear(); card?.classList.add('hidden'); return; }
      const uniqueUnified = [...new Set(STATE.aliasRules.map(r => r.unified))];
      const allUnmapped = [];
      for (const item of STATE.uniqueRawClientsCache) {
        if (!resolveClientInfo(item.raw).matched) {
          const matchedU = uniqueUnified.find(u => item.raw.includes(u) || (u.length >= 2 && item.raw.toLowerCase().includes(u.toLowerCase())));
          const suggested = matchedU || item.raw.replace(/^\(주\)|^주식회사\s*|\(주\)$|_.*$/g, '').trim() || item.raw;
          allUnmapped.push({ raw: item.raw, cnt: item.count, suggested, suggestedCh: matchedU ? resolveUnifiedClientChannel(matchedU) : '기타', hasSimilar: !!matchedU });
        }
      }
      const unmappedRawSet = new Set(allUnmapped.map(x => x.raw));
      for (const s of [...STATE.selectedUnmappedRaws]) if (!unmappedRawSet.has(s)) STATE.selectedUnmappedRaws.delete(s);
      if (!allUnmapped.length) { STATE.selectedUnmappedRaws.clear(); card.classList.add('hidden'); return; }

      card.classList.remove('hidden');
      document.getElementById('unmappedCountBadge').textContent = `${allUnmapped.length}개 미등록`;
      const kw = (document.getElementById('inputUnmappedSearch')?.value || '').trim().toLowerCase();
      const filtered = kw ? allUnmapped.filter(it => it.raw.toLowerCase().includes(kw) || it.suggested.toLowerCase().includes(kw)) : allUnmapped;
      const visibleList = filtered.sort((a, b) => (b.hasSimilar - a.hasSimilar) || (b.cnt - a.cnt)).slice(0, 30);

      document.getElementById('unmappedClientsWrap').innerHTML = !visibleList.length
        ? `<p class="text-xs text-amber-800/70 py-2">검색어와 일치하는 미등록 거래처가 없습니다.</p>`
        : visibleList.map(it => {
            const isChecked = STATE.selectedUnmappedRaws.has(it.raw);
            return `<div data-raw="${escapeHtml(it.raw)}" class="unmapped-chip-item inline-flex items-center rounded-lg text-xs bg-white border transition-colors ${isChecked ? 'border-blue-500 ring-1 ring-blue-400 bg-blue-50/40' : (it.hasSimilar ? 'border-amber-400 text-amber-950 font-semibold' : 'border-slate-200 text-slate-700')}"><label class="pl-2 pr-1 py-1 flex items-center cursor-pointer"><input type="checkbox" value="${escapeHtml(it.raw)}" data-suggested="${escapeHtml(it.suggested)}" data-ch="${escapeHtml(it.suggestedCh)}" ${isChecked ? 'checked' : ''} class="unmapped-batch-chk rounded text-blue-600 cursor-pointer" /></label><button type="button" data-raw="${escapeHtml(it.raw)}" data-uni="${escapeHtml(it.suggested)}" data-ch="${escapeHtml(it.suggestedCh)}" class="btn-quick-alias inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 hover:bg-amber-100/60 rounded-r-lg transition-colors"><span>${escapeHtml(it.raw)}</span><span class="text-slate-400">→</span><span class="text-blue-700 font-bold">${escapeHtml(it.suggested)}</span><span class="text-[10px] px-1 rounded bg-slate-100 text-slate-500">${escapeHtml(it.suggestedCh)}</span><span class="text-[10px] text-slate-400">(${fmtNum(it.cnt)}건)</span></button></div>`;
          }).join('');
      updateUnmappedBatchBarUI();
    }

    function buildAliasRuleRowHtml(rule, idx) {
      const ch = STATE.channels.includes(rule.channel) ? rule.channel : '기타', matchCnt = getPatternMatchCount(rule.raw);
      const matchBadge = STATE.allRows.length > 0 ? (matchCnt > 0 ? `<span class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">${fmtNum(matchCnt)}건 매칭</span>` : `<span class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-400 tabular-nums">0건</span>`) : '';
      if (STATE.editingAliasIdx === idx) {
        return `<tr class="bg-blue-50/70"><td class="py-2 px-3"><div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-slate-600 font-mono"><i data-lucide="lock" class="w-3 h-3 text-slate-400 shrink-0"></i><span>${escapeHtml(rule.raw)}</span></div></td><td class="py-2 px-3"><input type="text" id="editAliasUnified_${idx}" data-unified-ac="true" data-channel-target="editAliasChannel_${idx}" autocomplete="off" value="${escapeHtml(rule.unified)}" class="h-8 px-2.5 text-xs font-bold text-blue-700 border border-blue-400 rounded-lg bg-white w-full focus:outline-none" /></td><td class="py-2 px-3"><select id="editAliasChannel_${idx}" class="h-8 px-2 text-xs border border-blue-400 rounded-lg bg-white w-full font-semibold">${STATE.channels.map(c => `<option value="${escapeHtml(c)}" ${c === ch ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}</select></td><td class="py-2 px-3 text-right whitespace-nowrap"><button type="button" data-idx="${idx}" class="btn-save-alias text-xs font-bold text-emerald-700 hover:underline mr-2">저장</button><button type="button" class="btn-cancel-alias text-xs text-slate-500 hover:underline">취소</button></td></tr>`;
      }
      return `<tr class="hover:bg-slate-50"><td class="py-2 px-3 font-mono text-slate-700"><span>${escapeHtml(rule.raw)}</span>${matchBadge}</td><td class="py-2 px-3"><button type="button" data-idx="${idx}" class="btn-edit-alias font-bold text-blue-700 hover:underline text-left">${escapeHtml(rule.unified)}</button></td><td class="py-2 px-3">${renderChannelBadgeHtml(ch)}</td><td class="py-2 px-3 text-right whitespace-nowrap"><button type="button" data-idx="${idx}" class="btn-edit-alias text-xs text-slate-600 hover:text-blue-600 mr-2">수정</button><button type="button" data-idx="${idx}" class="btn-del-alias text-xs text-rose-600 hover:underline">삭제</button></td></tr>`;
    }

    function renderAliasRulesTable() {
      const chOpts = STATE.channels.map(ch => `<option value="${escapeHtml(ch)}">${escapeHtml(ch)}</option>`).join('');
      ['selectAliasChannel', 'selectBatchUnmappedChannel'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { const prev = el.value; el.innerHTML = chOpts; if (prev && STATE.channels.includes(prev)) el.value = prev; }
      });
      const chFilterSel = document.getElementById('selectAliasFilterChannel');
      let filterChannel = chFilterSel?.value || 'ALL';
      if (chFilterSel) {
        if (filterChannel !== 'ALL' && !STATE.channels.includes(filterChannel)) filterChannel = 'ALL';
        chFilterSel.innerHTML = `<option value="ALL">전체 유통채널</option>` + STATE.channels.map(ch => `<option value="${escapeHtml(ch)}" ${filterChannel === ch ? 'selected' : ''}>${escapeHtml(ch)}</option>`).join('');
      }
      const uniqueUnified = [...new Set(STATE.aliasRules.map(r => r.unified))].sort((a, b) => a.localeCompare(b, 'ko'));
      const bulkSel = document.getElementById('selectBulkRenameFrom');
      if (bulkSel) bulkSel.innerHTML = uniqueUnified.map(u => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join('');

      const filterKw = (document.getElementById('inputAliasFilterSearch')?.value || '').trim().toLowerCase();
      const filteredList = STATE.aliasRules.map((rule, idx) => ({ rule, idx })).filter(({ rule }) => {
        const ch = STATE.channels.includes(rule.channel) ? rule.channel : '기타';
        if (filterChannel !== 'ALL' && ch !== filterChannel) return false;
        if (filterKw && !String(rule.raw || '').toLowerCase().includes(filterKw) && !String(rule.unified || '').toLowerCase().includes(filterKw)) return false;
        return true;
      });
      const countBadge = document.getElementById('aliasFilterCountBadge');
      if (countBadge) countBadge.textContent = (filterChannel !== 'ALL' || filterKw) ? `검색 ${filteredList.length}개 / 전체 ${STATE.aliasRules.length}개` : `전체 ${STATE.aliasRules.length}개`;
      const tbody = document.getElementById('aliasRulesTbody');
      if (!tbody) return;
      tbody.innerHTML = !filteredList.length ? `<tr><td colspan="4" class="py-8 text-center text-slate-400">조건에 일치하는 매핑 규칙이 없습니다.</td></tr>` : filteredList.map(({ rule, idx }) => buildAliasRuleRowHtml(rule, idx)).join('');
      refreshIcons(tbody);
    }

    