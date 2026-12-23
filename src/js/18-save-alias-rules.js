function saveAliasRules(deferMainRefresh = false) {
      localStorage.setItem(STORAGE_KEY_ALIASES, JSON.stringify(STATE.aliasRules));
      precomputeClientMappings();
      renderAliasRulesTable();
      renderUnmappedClientsCard();
      if (deferMainRefresh) STATE.aliasDirty = true;
      else if (STATE.allRows.length > 0) { STATE.aliasDirty = false; refreshAllViews(); }
    }

    function closeAliasModalAndSync() {
      hideUnifiedClientAutocomplete(); STATE.editingAliasIdx = null;
      document.getElementById('modalSettingsAlias').classList.add('hidden');
      if (STATE.aliasDirty) { STATE.aliasDirty = false; refreshAllViews(); }
      else renderSettingsHubCards();
    }

    function updateUnmappedBatchBarUI() {
      const bar = document.getElementById('unmappedBatchBar'), badge = document.getElementById('unmappedSelectedCountBadge');
      if (!bar || !badge) return;
      const cnt = STATE.selectedUnmappedRaws.size;
      bar.classList.toggle('hidden', cnt === 0);
      if (cnt > 0) badge.textContent = `선택됨: ${cnt}개`;
    }

    function openMonthlyGoalModal(preferredYear = null) {
      const sel = document.getElementById('selectGoalYear'), curYr = String(new Date().getFullYear());
      const yrs = [...new Set([...STATE.availableYears, curYr, String(Number(curYr) + 1), ...(preferredYear ? [String(preferredYear)] : [])])].sort();
      const defaultYr = preferredYear ? String(preferredYear) : (STATE.selectedYear !== 'ALL' ? STATE.selectedYear : (STATE.availableYears[STATE.availableYears.length - 1] || curYr));
      sel.innerHTML = yrs.map(y => `<option value="${y}" ${y === defaultYr ? 'selected' : ''}>${y}년</option>`).join('');
      const bulkGrpSel = document.getElementById('selectBulkGoalGroup');
      if (bulkGrpSel) {
        bulkGrpSel.innerHTML = getTargetGroupNames().map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
      }
      const newTgPicker = document.getElementById('inputNewTargetGroupColorPicker'), newTgRgb = document.getElementById('inputNewTargetGroupRgb');
      if (newTgPicker && newTgRgb) {
        const distinctHex = pickDistinctRandomColor(getTargetGroupNames().map(g => getProductGroupColor(g)));
        newTgPicker.value = distinctHex;
        newTgRgb.value = formatRgbString(distinctHex);
      }
      STATE.editingTargetGroupId = null;
      renderTargetGroupEditor();
      renderGoalMonthsGrid(defaultYr);
      const modal = document.getElementById('modalSettingsGoal');
      modal.classList.remove('hidden'); refreshIcons(modal);
    }

    let activeUnifiedAcInput = null;
    function getUnifiedClientCandidates() {
      const map = new Map();
      for (const r of STATE.aliasRules) {
        const u = String(r.unified || '').trim();
        if (!u) continue;
        const ch = STATE.channels.includes(r.channel) ? r.channel : '기타';
        const it = map.get(u) || { unified: u, channel: ch, ruleCount: 0 };
        it.ruleCount++; if (it.channel === '기타' && ch !== '기타') it.channel = ch;
        map.set(u, it);
      }
      return [...map.values()].sort((a, b) => (b.ruleCount - a.ruleCount) || a.unified.localeCompare(b.unified, 'ko'));
    }
    function hideUnifiedClientAutocomplete() { document.getElementById('unifiedClientAcDropdown')?.classList.add('hidden'); activeUnifiedAcInput = null; }
    function showUnifiedClientAutocomplete(inputEl) {
      const dd = document.getElementById('unifiedClientAcDropdown');
      if (!dd || !inputEl) return;
      activeUnifiedAcInput = inputEl;
      const kw = inputEl.value.trim().toLowerCase(), all = getUnifiedClientCandidates();
      const matched = kw ? all.filter(c => c.unified.toLowerCase().includes(kw)) : all;
      if (!matched.length) { dd.classList.add('hidden'); return; }
      dd.innerHTML = `<div class="px-2.5 py-1 text-[10px] font-bold text-slate-400 border-b border-slate-100 flex justify-between"><span>기존 등록 통합 거래처 선택 (${matched.length}개)</span><span>유통채널 자동 연동</span></div>` +
        matched.slice(0, 40).map(c => `<button type="button" data-ac-unified="${escapeHtml(c.unified)}" data-ac-channel="${escapeHtml(c.channel)}" class="unified-ac-item w-full px-3 py-2 text-left hover:bg-blue-50 flex items-center justify-between gap-2 transition-colors"><span class="font-bold text-slate-800 truncate">${escapeHtml(c.unified)}</span><span class="flex items-center gap-1.5 shrink-0">${renderChannelBadgeHtml(c.channel)}<span class="text-[10px] text-slate-400 tabular-nums">${c.ruleCount}건</span></span></button>`).join('');
      const rect = inputEl.getBoundingClientRect(), dropW = Math.max(rect.width, 250);
      dd.style.width = `${dropW}px`; dd.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - dropW - 12))}px`;
      if (window.innerHeight - rect.bottom < 210 && rect.top > 220) { dd.style.top = 'auto'; dd.style.bottom = `${window.innerHeight - rect.top + 4}px`; }
      else { dd.style.bottom = 'auto'; dd.style.top = `${rect.bottom + 4}px`; }
      dd.classList.remove('hidden');
    }

    function renderSettingsSummary() {
      const el = document.getElementById('settingsDataSummary');
      if (!el) return;
      if (!STATE.allRows.length) { el.innerHTML = `<p>저장된 매출 데이터: <strong>없음</strong></p><p>등록된 별칭 규칙: <strong>${STATE.aliasRules.length}개</strong> · 유통채널: <strong>${STATE.channels.length}개</strong></p>`; return; }
      el.innerHTML = [
        `<p>데이터 기준일: <strong class="text-blue-700">${STATE.latestShipDate || '-'}</strong></p>`,
        ...(STATE.lastUpdatedAt ? [`<p>최종 업로드 일시: <strong>${STATE.lastUpdatedAt}</strong></p>`] : []),
        ...STATE.availableYears.map(y => { const yRows = STATE.allRows.filter(r => r.year === y), yms = [...new Set(yRows.map(r => r.ym))].sort(); return `<p>${y}년 데이터: <strong>${fmtNum(yRows.length)}건</strong> (${yms[0]} ~ ${yms[yms.length-1]})</p>`; }),
        `<p>별칭 규칙: <strong>${STATE.aliasRules.length}개</strong> · 유통채널: <strong>${STATE.channels.length}개</strong></p>`
      ].join('');
    }

    function exportJsonBackup() {
      const payload = { version: '4.6', exportedAt: new Date().toISOString(), meta: { latestShipDate: STATE.latestShipDate, lastUpdatedAt: STATE.lastUpdatedAt }, allRows: STATE.allRows, aliasRules: STATE.aliasRules, channels: STATE.channels, channelColors: STATE.channelColors, targetGroupConfigs: STATE.targetGroupConfigs, groupColors: STATE.groupColors, monthlyGoals: STATE.monthlyGoals, forecastItems: STATE.forecastItems };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = `잘넷_매출분석기_백업_${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function importJsonBackup(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = JSON.parse(e.target.result);
          if (Array.isArray(data.channels) && data.channels.length) { STATE.channels = data.channels; if (!STATE.channels.includes('기타')) STATE.channels.push('기타'); localStorage.setItem(STORAGE_KEY_CHANNELS, JSON.stringify(STATE.channels)); }
          if (data.channelColors && typeof data.channelColors === 'object') { STATE.channelColors = { ...DEFAULT_CHANNEL_COLORS, ...data.channelColors }; localStorage.setItem(STORAGE_KEY_CHANNEL_COLORS, JSON.stringify(STATE.channelColors)); }
          if (Array.isArray(data.aliasRules)) { STATE.aliasRules = data.aliasRules.map(r => ({ ...r, channel: STATE.channels.includes(r.channel) ? r.channel : '기타' })); localStorage.setItem(STORAGE_KEY_ALIASES, JSON.stringify(STATE.aliasRules)); }
          if (Array.isArray(data.targetGroupConfigs) && data.targetGroupConfigs.length) { STATE.targetGroupConfigs = data.targetGroupConfigs; localStorage.setItem(STORAGE_KEY_TARGET_GROUPS, JSON.stringify(STATE.targetGroupConfigs)); }
          if (data.groupColors && typeof data.groupColors === 'object') { STATE.groupColors = { ...DEFAULT_GROUP_COLORS, ...data.groupColors }; localStorage.setItem(STORAGE_KEY_GROUP_COLORS, JSON.stringify(STATE.groupColors)); }
          if (data.monthlyGoals && typeof data.monthlyGoals === 'object') { STATE.monthlyGoals = data.monthlyGoals; localStorage.setItem(STORAGE_KEY_GOALS, JSON.stringify(STATE.monthlyGoals)); }
          if (Array.isArray(data.forecastItems)) { STATE.forecastItems = data.forecastItems; localStorage.setItem(STORAGE_KEY_FORECASTS, JSON.stringify(STATE.forecastItems)); }

          const rawRows = Array.isArray(data.allRows) ? data.allRows : [...(data.prevRows || []), ...(data.currentRows || [])];
          STATE.allRows = rawRows.map(r => { const rawG = r.rawGroup || r.group; const rec = { ...r, rawGroup: rawG, group: normalizeGroupName(rawG) }; rec.carryType = r.carryType || classifyCarryoverRow(rec); return rec; });
          STATE.latestShipDate = data.meta?.latestShipDate || computeLatestShipDate(STATE.allRows);
          STATE.lastUpdatedAt = data.meta?.lastUpdatedAt || formatNowTimestamp();
          precomputeClientMappings(); rebuildUniqueRawClientsCache();
          await saveStateToIndexedDB(STATE.allRows, { latestShipDate: STATE.latestShipDate, lastUpdatedAt: STATE.lastUpdatedAt });
          syncYearsState();
      pickedProducts.clear();
          STATE.selectedGlobalClients = []; STATE.selectedClientChannelFilter = 'ALL'; STATE.selectedClientUnified = null; STATE.clientDetailMode = 'SINGLE'; STATE.clientDetailDismissed = false; STATE.selectedClientRawAccount = 'ALL'; STATE.selectedClientGroupFilter = 'ALL'; STATE.selectedGroup = 'ALL'; STATE.selectedAbcFilter = 'ALL';
          renderChannelManageTable(); renderAliasRulesTable(); refreshAllViews();
          showToast('JSON 백업 복원 및 브라우저 저장이 완료되었습니다.', 'success');
        } catch (err) { showToast('유효하지 않은 백업 JSON 파일입니다: ' + err.message, 'error'); }
      };
      reader.readAsText(file);
    }

    async function resetAllSalesData() {
      if (!(await showConfirmModal('저장된 모든 연도의 매출 데이터를 초기화할까요? (거래처 별칭 규칙·유통채널·목표 설정은 유지됩니다)'))) return;
      STATE.allRows = []; STATE.latestShipDate = null; STATE.lastUpdatedAt = null; STATE.availableYears = []; STATE.selectedYear = 'ALL'; STATE.selectedMonths = [];
      pickedProducts.clear();
      STATE.selectedGlobalClients = []; STATE.selectedClientChannelFilter = 'ALL'; STATE.selectedClientUnified = null; STATE.clientDetailMode = 'SINGLE'; STATE.clientDetailDismissed = false; STATE.selectedClientRawAccount = 'ALL'; STATE.selectedClientGroupFilter = 'ALL'; STATE.selectedGroup = 'ALL'; STATE.selectedAbcFilter = 'ALL';
      precomputeClientMappings(); rebuildUniqueRawClientsCache();
      await saveStateToIndexedDB([], {});
      document.getElementById('clientDetailCard').classList.add('hidden');
      refreshAllViews();
      showToast('저장된 매출 데이터가 초기화되었습니다.', 'info');
    }

    /* ===== [SEC-11] 600 DPI 초고화질 16:9 PPT 보고서 생성 엔진 (지연 로딩 적용) ===== */
    