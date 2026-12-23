function syncAllSearchClearButtons() {
      document.querySelectorAll('.search-clear-btn').forEach(btn => {
        const inp = document.getElementById(btn.dataset.target);
        if (inp) btn.classList.toggle('hidden', !inp.value);
      });
    }

    function handleDropExcel(e) {
      e.preventDefault(); e.currentTarget.classList.remove('border-blue-500', 'bg-blue-50/40');
      if (e.dataTransfer?.files?.length) handleExcelFilesUpload(e.dataTransfer.files);
    }

    function updateTrendModeButtons() {
      const bN = document.getElementById('btnTrendModeNet'), bA = document.getElementById('btnTrendModeAll'), bR = document.getElementById('btnTrendModeRet');
      bN.className = bA.className = bR.className = 'btn-std btn-secondary !h-8 !px-2.5 !text-xs';
      if (STATE.trendLineMode === 'ret') bR.className = 'btn-std btn-primary !h-8 !px-2.5 !text-xs';
      else if (STATE.seriesVisibility.grossSales || STATE.seriesVisibility.returnAmt) bA.className = 'btn-std btn-primary !h-8 !px-2.5 !text-xs';
      else bN.className = 'btn-std btn-primary !h-8 !px-2.5 !text-xs';
    }

    document.addEventListener('DOMContentLoaded', async () => {
      loadSettingsFromStorage();
      renderChannelManageTable();
      renderAliasRulesTable();

      const loaded = await loadStateFromIndexedDB();
      STATE.allRows = (loaded.rows || []).map(r => {
        const rawG = r.rawGroup || r.group;
        const rec = { ...r, rawGroup: rawG, group: normalizeGroupName(rawG) };
        rec.carryType = r.carryType || classifyCarryoverRow(rec);
        return rec;
      });
      STATE.latestShipDate = loaded.meta?.latestShipDate || computeLatestShipDate(STATE.allRows);
      STATE.lastUpdatedAt = loaded.meta?.lastUpdatedAt || null;
      precomputeClientMappings();
      rebuildUniqueRawClientsCache();
      syncYearsState();
      refreshAllViews();
      refreshIcons();
document.querySelectorAll("button[data-paste]").forEach(b=>b.disabled=false);
      const missingLibs = [];
      if (typeof XLSX === 'undefined' && !document.getElementById('office-xlsx')) missingLibs.push('엑셀 파서(SheetJS)');
      if (typeof Chart === 'undefined') missingLibs.push('차트(Chart.js)');
      if (missingLibs.length) {
        showToast(`외부 라이브러리 로드 실패(${missingLibs.join(', ')}). 사내 방화벽 또는 네트워크 연결을 확인해 주세요.`, 'error');
      }

      document.getElementById('inputMainExcel').addEventListener('change', (e) => { handleExcelFilesUpload(e.target.files); e.target.value = ''; });
      document.getElementById('inputHeroExcel').addEventListener('change', (e) => { handleExcelFilesUpload(e.target.files); e.target.value = ''; });
      document.getElementById('inputModalExcel').addEventListener('change', (e) => { handleExcelFilesUpload(e.target.files); e.target.value = ''; document.getElementById('modalSettingsData').classList.add('hidden'); });
      document.getElementById('btnHeaderResetSales').addEventListener('click', resetAllSalesData);
      document.getElementById('inputHeroJson').addEventListener('change', (e) => { importJsonBackup(e.target.files[0]); e.target.value = ''; });
      document.getElementById('inputJsonRestore').addEventListener('change', (e) => { importJsonBackup(e.target.files[0]); e.target.value = ''; document.getElementById('modalSettingsData').classList.add('hidden'); });
      document.getElementById('btnLoadSampleData').addEventListener('click', loadDemoSampleData);

      document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

      document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetId = btn.dataset.closeModal;
          if (targetId === 'modalSettingsAlias') { closeAliasModalAndSync(); return; }
          document.getElementById(targetId)?.classList.add('hidden');
        });
      });

      document.getElementById('btnOpenModalData').addEventListener('click', () => { renderSettingsSummary(); const m = document.getElementById('modalSettingsData'); m.classList.remove('hidden'); refreshIcons(m); });
      document.getElementById('btnOpenModalAlias').addEventListener('click', () => {
        STATE.selectedUnmappedRaws.clear();
        const uSearch = document.getElementById('inputUnmappedSearch'); if (uSearch) uSearch.value = '';
        const fCh = document.getElementById('selectAliasFilterChannel'); if (fCh) fCh.value = 'ALL';
        const fSearch = document.getElementById('inputAliasFilterSearch'); if (fSearch) fSearch.value = '';
        renderUnmappedClientsCard(); renderAliasRulesTable(); syncAllSearchClearButtons();
        const m = document.getElementById('modalSettingsAlias'); m.classList.remove('hidden'); refreshIcons(m);
      });

      const newChPicker = document.getElementById('inputNewChannelColorPicker'), newChRgb = document.getElementById('inputNewChannelRgb');
      document.getElementById('btnOpenModalChannel').addEventListener('click', () => {
        renderChannelManageTable();
        const distinctHex = pickDistinctRandomColor(STATE.channels.map(c => getChannelColor(c)));
        newChPicker.value = distinctHex; newChRgb.value = formatRgbString(distinctHex);
        const m = document.getElementById('modalSettingsChannel'); m.classList.remove('hidden'); refreshIcons(m);
      });

      const swatchesWrap = document.getElementById('newChannelPaletteSwatches');
      if (swatchesWrap) {
        swatchesWrap.innerHTML = CHANNEL_PALETTE_PRESETS.map(p => `<button type="button" data-new-palette="${p}" class="w-4 h-4 rounded-full border border-white shadow-sm hover:scale-110 transition-transform cursor-pointer" style="background-color:${p};"></button>`).join('');
        swatchesWrap.addEventListener('click', (e) => { const btn = e.target.closest('[data-new-palette]'); if (!btn) return; newChPicker.value = btn.dataset.newPalette; newChRgb.value = formatRgbString(btn.dataset.newPalette); });
      }
      newChPicker.addEventListener('input', () => { newChRgb.value = formatRgbString(newChPicker.value); });
      newChRgb.addEventListener('input', () => { const parsed = parseColorInput(newChRgb.value); if (parsed) newChPicker.value = parsed; });
      document.getElementById('btnPickDistinctNewColor').addEventListener('click', () => { const h = pickDistinctRandomColor(STATE.channels.map(c => getChannelColor(c))); newChPicker.value = h; newChRgb.value = formatRgbString(h); });
      document.getElementById('formAddChannel').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('inputNewChannelName').value.trim();
        if (!name) return;
        if (STATE.channels.includes(name)) { showToast('이미 존재하는 유통채널명입니다.', 'error'); return; }
        const parsed = parseColorInput(newChRgb.value) || newChPicker.value || '#0891b2', etcIdx = STATE.channels.indexOf('기타');
        if (etcIdx >= 0) STATE.channels.splice(etcIdx, 0, name); else STATE.channels.push(name);
        STATE.channelColors[name] = parsed; document.getElementById('inputNewChannelName').value = '';
        saveChannelsToStorage();
        const nextHex = pickDistinctRandomColor(STATE.channels.map(c => getChannelColor(c))); newChPicker.value = nextHex; newChRgb.value = formatRgbString(nextHex);
        showToast(`[${name}] 유통채널이 추가되었습니다.`, 'success');
      });

      document.getElementById('channelManageTbody').addEventListener('input', (e) => {
        const picker = e.target.closest('[data-edit-picker]');
        if (picker) { const rgbEl = document.getElementById(`editChannelRgb_${picker.dataset.editPicker}`); if (rgbEl) rgbEl.value = formatRgbString(picker.value); return; }
        const rgbInp = e.target.closest('[data-edit-rgb]');
        if (rgbInp) { const parsed = parseColorInput(rgbInp.value), pickerEl = document.getElementById(`editChannelPicker_${rgbInp.dataset.editRgb}`); if (parsed && pickerEl) pickerEl.value = parsed; }
      });

      // 1줄 목표 매출 게이지 스트랩 이벤트 & 툴팁
      function redrawGoalStrap() {
        const {curr,prev,activeYms,prevYear,isYoyActive}=getFilteredDatasets();
        renderDashboardGoalPaceCard(curr,prev,activeYms,prevYear,isYoyActive);
      }
      const goalCardEl = document.getElementById('dashboardGoalPaceCard'), goalTipEl = document.getElementById('goalStrapTooltip');
      goalCardEl.addEventListener('click', (e) => {
        const grpBtn = e.target.closest('.goal-grp-btn');
        if (grpBtn) {
          const nextG = grpBtn.dataset.goalGrp;
          STATE.goalGroupFilter = (STATE.goalGroupFilter === nextG && nextG !== 'ALL') ? 'ALL' : nextG;
          redrawGoalStrap();
          refreshIcons(goalCardEl);
          return;
        }
        const unitBtn = e.target.closest('.goal-unit-btn');
        if (unitBtn) { STATE.goalStrapUnit = unitBtn.dataset.goalUnit; redrawGoalStrap(); refreshIcons(goalCardEl); return; }
        const editGoalBtn = e.target.closest('.btn-quick-edit-goal');
        if (editGoalBtn) { e.stopPropagation(); openMonthlyGoalModal(editGoalBtn.dataset.openGoalYear || null); return; }
        const segBtn = e.target.closest('.goal-strap-seg');
        if (segBtn) {
          goalTipEl.classList.add('hidden');
          const tYear = segBtn.dataset.targetYear;
          if (segBtn.dataset.segHasGoal !== '1') { openMonthlyGoalModal(tYear); return; }
          const months = (segBtn.dataset.segMonths || '').split(',').filter(Boolean);
          const isSame = STATE.selectedMonths.length === months.length && months.every(m => STATE.selectedMonths.includes(m));
          STATE.selectedMonths = months.length === 12 || isSame ? [] : months;
          STATE.lastClickedMonth = STATE.selectedMonths.at(-1) || null;
          document.getElementById('quickPeriodSelect').value = ''; refreshAllViews();
        }
      });

      function positionGoalStrapTooltip(e) {
        if (!goalTipEl || goalTipEl.classList.contains('hidden')) return;
        const pad = 14, rect = goalTipEl.getBoundingClientRect();
        let left = e.clientX + pad, top = e.clientY + pad;
        if (left + rect.width > window.innerWidth - 10) left = e.clientX - rect.width - pad;
        if (top + rect.height > window.innerHeight - 10) top = e.clientY - rect.height - pad;
        goalTipEl.style.left = `${Math.max(8, left)}px`; goalTipEl.style.top = `${Math.max(8, top)}px`;
      }

      goalCardEl.addEventListener('mouseover', (e) => {
        const segBtn = e.target.closest('.goal-strap-seg'); if (!segBtn || !goalTipEl) return;
        try {
          const d = JSON.parse(segBtn.dataset.tip || '{}');
          if (!d.goal || d.goal <= 0) goalTipEl.innerHTML = `<div class="font-bold text-slate-100">${escapeHtml(d.title || '')}</div><p class="text-[11px] text-slate-300">목표 매출이 아직 설정되지 않았습니다. 클릭 시 목표 입력창이 열립니다.</p>`;
          else {
            const rate = (d.act / d.goal) * 100, diff = d.act - d.goal;
            goalTipEl.innerHTML = `<div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-700"><span class="font-bold text-white">${escapeHtml(d.title)}</span><span class="font-extrabold ${rate >= 100 ? 'text-emerald-400' : 'text-sky-400'}">${rate.toFixed(1)}%</span></div>${d.partialNote ? `<div class="text-[10px] text-amber-300">※ ${escapeHtml(d.partialNote)} 합산</div>` : ''}<div class="space-y-1 tabular-nums text-[11px]"><div class="flex justify-between"><span class="text-slate-400">목표 매출</span><span class="font-semibold text-slate-200">${fmtWon(d.goal)}</span></div><div class="flex justify-between"><span class="text-slate-400">순매출 실적</span><span class="font-bold text-white">${fmtWon(d.act)}</span></div><div class="flex justify-between"><span class="text-slate-400">목표 대비 차액</span><span class="font-bold ${diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${diff >= 0 ? '+' : ''}${fmtWon(diff)}</span></div>${d.isYoy ? `<div class="flex justify-between text-[11px]"><span class="text-slate-400">전년(${escapeHtml(d.prevYear)}) 실적</span><span class="font-semibold text-indigo-300">${fmtWon(d.prevAct)}</span></div>` : ''}</div>${d.paceNote ? `<div class="pt-1.5 border-t border-slate-700 text-[11px] text-amber-300 font-medium">${escapeHtml(d.paceNote)}</div>` : ''}`;
          }
          goalTipEl.classList.remove('hidden'); positionGoalStrapTooltip(e);
        } catch {}
      });
      goalCardEl.addEventListener('mousemove', positionGoalStrapTooltip);
      goalCardEl.addEventListener('mouseout', (e) => { const segBtn = e.target.closest('.goal-strap-seg'); if (segBtn && (!e.relatedTarget || !segBtn.contains(e.relatedTarget))) goalTipEl.classList.add('hidden'); });

      document.getElementById('btnAutoAssignChannelColors').addEventListener('click', () => { assignDistinctColorsToAllChannels(); const h = pickDistinctRandomColor(STATE.channels.map(c => getChannelColor(c))); newChPicker.value = h; newChRgb.value = formatRgbString(h); showToast('모든 유통채널에 겹치지 않는 고유 색상이 자동 배정되었습니다.', 'success'); });
      document.getElementById('btnOpenModalGoal').addEventListener('click', () => openMonthlyGoalModal());
      document.getElementById('btnOpenModalForecastHub').addEventListener('click', () => openForecastModal(null));
      document.getElementById('btnOpenForecastModalTop').addEventListener('click', () => openForecastModal(null));
      document.getElementById('btnToggleForecastActive').addEventListener('click', () => { STATE.includeForecast = !STATE.includeForecast; syncYearsState(); refreshAllViews(); showToast(STATE.includeForecast ? '마감 예상매출이 대시보드 및 보고서에 포함됩니다.' : '마감 예상매출을 제외하고 확정 실적만 표시합니다.', 'info'); });
      document.getElementById('btnBannerManageForecast').addEventListener('click', () => openForecastModal(null));
      document.getElementById('btnBannerToggleForecastOff').addEventListener('click', () => { STATE.includeForecast = false; syncYearsState(); refreshAllViews(); });

      document.getElementById('btnCancelEditForecast').addEventListener('click', () => openForecastModal(null));
      document.getElementById('formAddForecast').addEventListener('submit', (e) => {
        e.preventDefault();
        const dateVal = document.getElementById('inputForecastDate').value.trim(), manwonVal = Number(document.getElementById('inputForecastManwon').value), memoVal = document.getElementById('inputForecastMemo').value.trim(), clientVal = document.getElementById('inputForecastClient').value.trim(), groupVal = document.getElementById('selectForecastGroup').value || '마감예상', qtyVal = Number(document.getElementById('inputForecastQty').value) || 0;
        if (!dateVal || isNaN(manwonVal) || manwonVal === 0 || !memoVal) { showToast('기준 일자, 예상 순매출(만원), 메모를 정확히 입력해 주세요.', 'error'); return; }
        const netSalesWon = Math.round(manwonVal * 10000), ymVal = dateVal.slice(0, 7);
        const recObj = { date: dateVal, ym: ymVal, year: dateVal.slice(0, 4), mm: dateVal.slice(5, 7), day: dateVal.slice(8, 10), netSales: netSalesWon, qty: qtyVal, unifiedClient: clientVal, group: groupVal, memo: memoVal, enabled: true };
        if (STATE.editingForecastId) {
          const idx = STATE.forecastItems.findIndex(f => f.id === STATE.editingForecastId);
          if (idx >= 0) STATE.forecastItems[idx] = { ...STATE.forecastItems[idx], ...recObj };
          STATE.editingForecastId = null; STATE.includeForecast = true; saveForecastItemsToStorage(); openForecastModal(null);
          showToast('마감 예상매출 내역이 수정 반영되었습니다.', 'success');
        } else {
          STATE.forecastItems.unshift({ id: Date.now().toString(36), ...recObj });
          STATE.includeForecast = true; saveForecastItemsToStorage(); openForecastModal(null);
          showToast(`[${dateVal}] 예상매출 ${fmtWon(netSalesWon)}이 추가 반영되었습니다.`, 'success');
        }
      });

      document.getElementById('forecastListTbody').addEventListener('change', (e) => {
        const chk = e.target.closest('.chk-toggle-forecast'); if (!chk) return;
        const item = STATE.forecastItems.find(f => f.id === chk.dataset.fcId);
        if (item) { item.enabled = chk.checked; if (chk.checked) STATE.includeForecast = true; saveForecastItemsToStorage(); }
      });
      document.getElementById('forecastListTbody').addEventListener('click', (e) => {
        const editBtn = e.target.closest('.btn-edit-forecast'); if (editBtn) { openForecastModal(editBtn.dataset.fcId); return; }
        const delBtn = e.target.closest('.btn-del-forecast');
        if (delBtn) { STATE.forecastItems = STATE.forecastItems.filter(f => f.id !== delBtn.dataset.fcId); if (STATE.editingForecastId === delBtn.dataset.fcId) STATE.editingForecastId = null; saveForecastItemsToStorage(); showToast('예상매출 항목이 삭제되었습니다.', 'info'); }
      });

      document.getElementById('channelManageTbody').addEventListener('click', async (e) => {
        const palBtn = e.target.closest('[data-edit-palette]');
        if (palBtn) { const idx = palBtn.dataset.idx, hex = palBtn.dataset.editPalette; document.getElementById(`editChannelPicker_${idx}`).value = hex; document.getElementById(`editChannelRgb_${idx}`).value = formatRgbString(hex); return; }
        const distBtn = e.target.closest('[data-edit-distinct]');
        if (distBtn) { const idx = Number(distBtn.dataset.editDistinct), hex = pickDistinctRandomColor(STATE.channels.filter((_, i) => i !== idx).map(c => getChannelColor(c))); document.getElementById(`editChannelPicker_${idx}`).value = hex; document.getElementById(`editChannelRgb_${idx}`).value = formatRgbString(hex); return; }
        const editBtn = e.target.closest('.btn-edit-channel'); if (editBtn) { STATE.editingChannelIdx = Number(editBtn.dataset.idx); renderChannelManageTable(); return; }
        const cancelBtn = e.target.closest('.btn-cancel-channel'); if (cancelBtn) { STATE.editingChannelIdx = null; renderChannelManageTable(); return; }
        const saveBtn = e.target.closest('.btn-save-channel');
        if (saveBtn) {
          const idx = Number(saveBtn.dataset.idx), oldName = STATE.channels[idx], isEtc = oldName === '기타';
          const newName = isEtc ? '기타' : (document.getElementById(`editChannelInput_${idx}`)?.value.trim() || '');
          const finalHex = parseColorInput(document.getElementById(`editChannelRgb_${idx}`)?.value || '') || document.getElementById(`editChannelPicker_${idx}`)?.value || getChannelColor(oldName);
          if (!newName) return;
          if (!isEtc && newName !== oldName && STATE.channels.includes(newName)) { showToast('이미 존재하는 유통채널명입니다.', 'error'); return; }
          if (!isEtc && newName !== oldName) {
            STATE.channels[idx] = newName; delete STATE.channelColors[oldName];
            STATE.aliasRules.forEach(r => { if (r.channel === oldName) r.channel = newName; });
            localStorage.setItem(STORAGE_KEY_ALIASES, JSON.stringify(STATE.aliasRules));
          }
          STATE.channelColors[newName] = finalHex; STATE.editingChannelIdx = null; saveChannelsToStorage();
          showToast(`[${newName}] 채널 설정이 저장되었습니다.`, 'success'); return;
        }
        const delBtn = e.target.closest('.btn-del-channel');
        if (delBtn) {
          const idx = Number(delBtn.dataset.idx), targetCh = STATE.channels[idx]; if (targetCh === '기타') return;
          if (!(await showConfirmModal(`[${targetCh}] 채널을 삭제할까요? 기존에 매핑된 거래처 규칙은 모두 [기타] 채널로 안전 전환됩니다.`))) return;
          STATE.channels.splice(idx, 1); delete STATE.channelColors[targetCh];
          let movedCnt = 0; STATE.aliasRules.forEach(r => { if (r.channel === targetCh) { r.channel = '기타'; movedCnt++; } });
          localStorage.setItem(STORAGE_KEY_ALIASES, JSON.stringify(STATE.aliasRules)); STATE.editingChannelIdx = null; saveChannelsToStorage();
          showToast(`[${targetCh}] 삭제 완료 (${movedCnt}건의 거래처 규칙이 [기타]로 전환됨)`, 'info');
        }
      });

      document.body.addEventListener('click', (e) => {
        const expBtn = e.target.closest('.btn-expand-chart'); if (expBtn) { openExpandedChartModal(expBtn.dataset.expandChart); return; }
        const moreBtn = e.target.closest('.btn-load-more-rows');
        if (moreBtn) {
          if (moreBtn.dataset.moreTable === 'clients') { renderClientRows(moreBtn); }
          else if (moreBtn.dataset.moreTable === 'products') renderProductRows(moreBtn);
          return;
        }
      });
      document.body.addEventListener('dblclick', (e) => { const box = e.target.closest('[data-expand-chart]'); if (box && !e.target.closest('button')) openExpandedChartModal(box.dataset.expandChart); });
      document.getElementById('btnCloseExpandChartModal').addEventListener('click', () => { STATE.expandedChartScope = null; document.getElementById('chartExpandModal').classList.add('hidden'); });
      document.getElementById('btnExpandToggleBarLabels').addEventListener('click', () => { STATE.showBarLabels = !STATE.showBarLabels; refreshAllViews(); renderExpandedChartModal(); });
      document.getElementById('btnExpandToggleYoy').addEventListener('click', () => { STATE.compareYoy = !STATE.compareYoy; if (STATE.compareYoy && STATE.selectedYear === 'ALL' && STATE.availableYears.length) STATE.selectedYear = STATE.availableYears[STATE.availableYears.length - 1]; refreshAllViews(); renderExpandedChartModal(); });

      document.getElementById('selectGoalYear').addEventListener('change', (e) => renderGoalMonthsGrid(e.target.value));
      const newTgPicker = document.getElementById('inputNewTargetGroupColorPicker'), newTgRgb = document.getElementById('inputNewTargetGroupRgb');
      const tgSwatchesWrap = document.getElementById('newTargetGroupPaletteSwatches');
      if (tgSwatchesWrap && newTgPicker && newTgRgb) {
        tgSwatchesWrap.innerHTML = CHANNEL_PALETTE_PRESETS.map(p => `<button type="button" data-new-tg-palette="${p}" class="w-4 h-4 rounded-full border border-white shadow-sm hover:scale-110 transition-transform cursor-pointer" style="background-color:${p};"></button>`).join('');
        tgSwatchesWrap.addEventListener('click', (e) => { const btn = e.target.closest('[data-new-tg-palette]'); if (!btn) return; newTgPicker.value = btn.dataset.newTgPalette; newTgRgb.value = formatRgbString(btn.dataset.newTgPalette); });
        newTgPicker.addEventListener('input', () => { newTgRgb.value = formatRgbString(newTgPicker.value); });
        newTgRgb.addEventListener('input', () => { const parsed = parseColorInput(newTgRgb.value); if (parsed) newTgPicker.value = parsed; });
        document.getElementById('btnPickDistinctNewGroupColor').addEventListener('click', () => {
          const h = pickDistinctRandomColor(getTargetGroupNames().map(g => getProductGroupColor(g)));
          newTgPicker.value = h; newTgRgb.value = formatRgbString(h);
        });
      }
      document.getElementById('btnAutoAssignGroupColors').addEventListener('click', () => {
        assignDistinctColorsToAllGroups();
        if (newTgPicker && newTgRgb) {
          const h = pickDistinctRandomColor(getTargetGroupNames().map(g => getProductGroupColor(g)));
          newTgPicker.value = h; newTgRgb.value = formatRgbString(h);
        }
        showToast('모든 품목그룹에 겹치지 않는 고유 색상이 자동 배정되었습니다.', 'success');
      });
      document.getElementById('btnToggleGoalGroupEditor').addEventListener('click', () => {
        const panel = document.getElementById('goalGroupEditorPanel');
        const willOpen = panel.classList.contains('hidden');
        panel.classList.toggle('hidden', !willOpen);
        if (willOpen) {
          STATE.editingTargetGroupId = null;
          if (newTgPicker && newTgRgb) {
            const h = pickDistinctRandomColor(getTargetGroupNames().map(g => getProductGroupColor(g)));
            newTgPicker.value = h; newTgRgb.value = formatRgbString(h);
          }
          renderTargetGroupEditor();
        }
      });
      document.getElementById('btnCloseGoalGroupEditor').addEventListener('click', () => {
        STATE.editingTargetGroupId = null;
        document.getElementById('goalGroupEditorPanel').classList.add('hidden');
      });
      document.getElementById('btnResetGoalGroupsDefault').addEventListener('click', async () => {
        if (!(await showConfirmModal('목표 품목그룹 구성과 색상을 기본 4개 그룹(보이러, 베이커리, 월드크래프트, 벤타/보네이도/UVH)으로 복원할까요?'))) return;
        STATE.targetGroupConfigs = JSON.parse(JSON.stringify(DEFAULT_TARGET_GROUP_CONFIGS));
        STATE.groupColors = { ...DEFAULT_GROUP_COLORS };
        STATE.editingTargetGroupId = null;
        saveTargetGroupConfigsToStorage();
        showToast('목표 품목그룹과 색상이 기본 4개 그룹으로 복원되었습니다.', 'info');
      });
      document.getElementById('formAddTargetGroup').addEventListener('submit', (e) => {
        e.preventDefault();
        const nameInp = document.getElementById('inputNewTargetGroupName');
        const rawInp = document.getElementById('inputNewTargetGroupRawMaps');
        const name = nameInp.value.trim();
        if (!name) return;
        if (STATE.targetGroupConfigs.some(c => c.name.replace(/\s+/g, '') === name.replace(/\s+/g, ''))) {
          showToast('이미 동일한 이름의 목표 품목그룹이 존재합니다.', 'error');
          return;
        }
        const parsedColor = (newTgRgb && parseColorInput(newTgRgb.value)) || newTgPicker?.value || pickDistinctRandomColor(getTargetGroupNames().map(g => getProductGroupColor(g)));
        const rawList = rawInp.value.split(',').map(s => s.trim()).filter(Boolean);
        if (!rawList.length) rawList.push(name);
        const fallbackIdx = STATE.targetGroupConfigs.findIndex(c => c.isFallback);
        const newObj = { id: 'tg_' + Date.now(), name, rawGroups: [...new Set(rawList)], isFallback: false };
        if (fallbackIdx >= 0) STATE.targetGroupConfigs.splice(fallbackIdx, 0, newObj);
        else STATE.targetGroupConfigs.push(newObj);
        STATE.groupColors[name] = parsedColor;
        nameInp.value = ''; rawInp.value = '';
        saveTargetGroupConfigsToStorage();
        if (newTgPicker && newTgRgb) {
          const nextH = pickDistinctRandomColor(getTargetGroupNames().map(g => getProductGroupColor(g)));
          newTgPicker.value = nextH; newTgRgb.value = formatRgbString(nextH);
        }
        showToast(`[${name}] 목표 품목그룹과 색상이 추가되어 즉시 반영되었습니다.`, 'success');
      });
      document.getElementById('unassignedRawGroupsChips').addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-pick-unassigned-rawgrp');
        if (!btn) return;
        const rg = btn.dataset.rawGrp;
        const rawInp = document.getElementById('inputNewTargetGroupRawMaps');
        const nameInp = document.getElementById('inputNewTargetGroupName');
        const curList = rawInp.value.split(',').map(s => s.trim()).filter(Boolean);
        if (!curList.includes(rg)) {
          curList.push(rg);
          rawInp.value = curList.join(', ');
        }
        if (!nameInp.value.trim()) nameInp.value = rg;
      });
      document.getElementById('targetGroupEditorTbody').addEventListener('input', (e) => {
        const picker = e.target.closest('[data-tg-edit-picker]');
        if (picker) {
          const rgbEl = document.getElementById(`editTargetGroupRgb_${picker.dataset.tgEditPicker}`);
          if (rgbEl) rgbEl.value = formatRgbString(picker.value);
          return;
        }
        const rgbInp = e.target.closest('[data-tg-edit-rgb]');
        if (rgbInp) {
          const parsed = parseColorInput(rgbInp.value);
          const pickerEl = document.getElementById(`editTargetGroupPicker_${rgbInp.dataset.tgEditRgb}`);
          if (parsed && pickerEl) pickerEl.value = parsed;
        }
      });
      document.getElementById('targetGroupEditorTbody').addEventListener('click', async (e) => {
        const palBtn = e.target.closest('[data-tg-edit-palette]');
        if (palBtn) {
          const id = palBtn.dataset.tgId, hex = palBtn.dataset.tgEditPalette;
          const pEl = document.getElementById(`editTargetGroupPicker_${id}`), rEl = document.getElementById(`editTargetGroupRgb_${id}`);
          if (pEl) pEl.value = hex;
          if (rEl) rEl.value = formatRgbString(hex);
          return;
        }
        const distBtn = e.target.closest('[data-tg-edit-distinct]');
        if (distBtn) {
          const id = distBtn.dataset.tgEditDistinct;
          const otherColors = STATE.targetGroupConfigs.filter(c => c.id !== id).map(c => getProductGroupColor(c.name));
          const hex = pickDistinctRandomColor(otherColors);
          const pEl = document.getElementById(`editTargetGroupPicker_${id}`), rEl = document.getElementById(`editTargetGroupRgb_${id}`);
          if (pEl) pEl.value = hex;
          if (rEl) rEl.value = formatRgbString(hex);
          return;
        }
        const moveBtn = e.target.closest('.btn-move-target-group');
        if (moveBtn) {
          const idx = Number(moveBtn.dataset.tgIdx), dir = Number(moveBtn.dataset.tgDir);
          const targetIdx = idx + dir;
          if (targetIdx >= 0 && targetIdx < STATE.targetGroupConfigs.length) {
            const [moved] = STATE.targetGroupConfigs.splice(idx, 1);
            STATE.targetGroupConfigs.splice(targetIdx, 0, moved);
            saveTargetGroupConfigsToStorage();
          }
          return;
        }
        const editBtn = e.target.closest('.btn-edit-target-group');
        if (editBtn) { STATE.editingTargetGroupId = editBtn.dataset.tgId; renderTargetGroupEditor(); return; }
        const cancelBtn = e.target.closest('.btn-cancel-target-group');
        if (cancelBtn) { STATE.editingTargetGroupId = null; renderTargetGroupEditor(); return; }
        const saveBtn = e.target.closest('.btn-save-target-group');
        if (saveBtn) {
          const id = saveBtn.dataset.tgId;
          const idx = STATE.targetGroupConfigs.findIndex(c => c.id === id);
          if (idx < 0) return;
          const oldCfg = STATE.targetGroupConfigs[idx];
          const newName = document.getElementById(`editTargetGroupName_${id}`)?.value.trim() || '';
          if (!newName) { showToast('품목그룹명을 입력해 주세요.', 'error'); return; }
          if (STATE.targetGroupConfigs.some((c, i) => i !== idx && c.name.replace(/\s+/g, '') === newName.replace(/\s+/g, ''))) {
            showToast('이미 동일한 이름의 목표 품목그룹이 존재합니다.', 'error');
            return;
          }
          const finalHex = parseColorInput(document.getElementById(`editTargetGroupRgb_${id}`)?.value || '')
            || document.getElementById(`editTargetGroupPicker_${id}`)?.value
            || getProductGroupColor(oldCfg.name);
          const rawStr = document.getElementById(`editTargetGroupRaws_${id}`)?.value ?? '';
          const newRaws = oldCfg.isFallback ? [] : [...new Set(rawStr.split(',').map(s => s.trim()).filter(Boolean))];
          if (oldCfg.name !== newName) {
            delete STATE.groupColors[oldCfg.name];
            Object.keys(STATE.monthlyGoals).forEach(ym => {
              const entry = STATE.monthlyGoals[ym];
              if (entry && typeof entry === 'object' && oldCfg.name in entry) {
                entry[newName] = (Number(entry[newName]) || 0) + (Number(entry[oldCfg.name]) || 0);
                delete entry[oldCfg.name];
              }
            });
            STATE.forecastItems.forEach(f => { if (f.group === oldCfg.name) f.group = newName; });
            localStorage.setItem(STORAGE_KEY_FORECASTS, JSON.stringify(STATE.forecastItems));
            if (STATE.goalGroupFilter === oldCfg.name) STATE.goalGroupFilter = newName;
            if (STATE.selectedGroup === oldCfg.name) STATE.selectedGroup = newName;
          }
          STATE.groupColors[newName] = finalHex;
          STATE.targetGroupConfigs[idx] = { ...oldCfg, name: newName, rawGroups: newRaws };
          STATE.editingTargetGroupId = null;
          saveTargetGroupConfigsToStorage();
          showToast(`[${newName}] 품목그룹 설정 및 색상이 저장되었습니다.`, 'success');
          return;
        }
        const delBtn = e.target.closest('.btn-del-target-group');
        if (delBtn) {
          const id = delBtn.dataset.tgId;
          const idx = STATE.targetGroupConfigs.findIndex(c => c.id === id);
          if (idx < 0 || STATE.targetGroupConfigs[idx].isFallback || STATE.targetGroupConfigs.length <= 1) return;
          const targetName = STATE.targetGroupConfigs[idx].name;
          if (!(await showConfirmModal(`[${targetName}] 목표 품목그룹을 삭제할까요? 해당 그룹에 연결됐던 원본 품목들은 기본 통합 그룹으로 자동 합산됩니다.`))) return;
          STATE.targetGroupConfigs.splice(idx, 1);
          delete STATE.groupColors[targetName];
          Object.keys(STATE.monthlyGoals).forEach(ym => {
            const entry = STATE.monthlyGoals[ym];
            if (entry && typeof entry === 'object' && targetName in entry) {
              delete entry[targetName];
            }
          });
          const fallbackGrpName = (STATE.targetGroupConfigs.find(c => c.isFallback) || STATE.targetGroupConfigs[STATE.targetGroupConfigs.length - 1])?.name || '마감예상';
          STATE.forecastItems.forEach(f => { if (f.group === targetName) f.group = fallbackGrpName; });
          localStorage.setItem(STORAGE_KEY_FORECASTS, JSON.stringify(STATE.forecastItems));
          if (STATE.goalGroupFilter === targetName) STATE.goalGroupFilter = 'ALL';
          if (STATE.selectedGroup === targetName) STATE.selectedGroup = 'ALL';
          STATE.editingTargetGroupId = null;
          saveTargetGroupConfigsToStorage();
          showToast(`[${targetName}] 품목그룹이 삭제되었습니다.`, 'info');
        }
      });
      document.getElementById('inputGoalExcel').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
applyTargetGoals(parseTargetGoalsWorkbook(await file.arrayBuffer()));










        } catch (err) {
          showToast('목표 엑셀 파싱 오류: ' + err.message, 'error');
        }
      });
      document.getElementById('btnLoad2026DefaultGoals').addEventListener('click', () => {
        Object.entries(DEFAULT_2026_GROUP_GOALS).forEach(([ym, obj]) => {
          STATE.monthlyGoals[ym] = { ...obj };
        });
        const sel = document.getElementById('selectGoalYear');
        if (![...sel.options].some(o => o.value === '2026')) {
          const opt = document.createElement('option');
          opt.value = '2026'; opt.textContent = '2026년';
          sel.appendChild(opt);
        }
        sel.value = '2026';
        renderGoalMonthsGrid('2026');
        showToast('2026년 4개 품목그룹 기본 목표(총 46억 원)가 입력되었습니다. [목표 매출 저장]을 눌러 반영하세요.', 'success');
      });
      document.getElementById('btnApplyBulkGoal').addEventListener('click', () => {
        const val = Number(document.getElementById('inputBulkGoalManwon').value); if (isNaN(val) || val < 0) return;
        const targetGrp = document.getElementById('selectBulkGoalGroup')?.value || getTargetGroupNames()[0];
        document.querySelectorAll(`.goal-month-input[data-grp="${CSS.escape(targetGrp)}"]`).forEach(inp => { inp.value = val > 0 ? val : ''; });
        recalcGoalModalGridTotals();
      });
      document.getElementById('goalMonthsGrid').addEventListener('input', recalcGoalModalGridTotals);
      document.getElementById('btnSaveMonthlyGoals').addEventListener('click', () => {
        const yearStr = document.getElementById('selectGoalYear').value;
        ['01','02','03','04','05','06','07','08','09','10','11','12'].forEach(mm => {
          const ym = `${yearStr}-${mm}`;
          const grpObj = {};
          let hasAny = false;
          document.querySelectorAll(`.goal-month-input[data-ym="${ym}"]`).forEach(inp => {
            const mw = Number(inp.value) || 0;
            const grp = inp.dataset.grp;
            grpObj[grp] = mw > 0 ? mw * 10000 : 0;
            if (mw > 0) hasAny = true;
          });
          if (hasAny) STATE.monthlyGoals[ym] = grpObj;
          else delete STATE.monthlyGoals[ym];
        });
        saveMonthlyGoalsToStorage(); document.getElementById('modalSettingsGoal').classList.add('hidden');
        showToast('품목그룹별 · 월별 목표 매출이 저장되어 대시보드에 반영되었습니다.', 'success');
      });

      document.getElementById('yearPillsContainer').addEventListener('click', (e) => { const b = e.target.closest('.year-pill'); if (!b) return; STATE.selectedYear = b.dataset.year; syncYearsState(STATE.selectedYear === 'ALL' ? null : STATE.selectedYear); refreshAllViews(); });
      document.getElementById('btnAllMonthsPill').addEventListener('click', () => { STATE.selectedMonths = []; STATE.lastClickedMonth = null; document.getElementById('quickPeriodSelect').value = ''; refreshAllViews(); });
      document.getElementById('monthPillsContainer').addEventListener('click', (e) => {
        const b = e.target.closest('.month-pill'); if (!b || b.disabled) return; const mm = b.dataset.mm;
        if (e.shiftKey && STATE.lastClickedMonth) {
          const s = Math.min(Number(STATE.lastClickedMonth), Number(mm)), end = Math.max(Number(STATE.lastClickedMonth), Number(mm)), mSet = new Set(STATE.selectedMonths);
          for (let m = s; m <= end; m++) { const ms = String(m).padStart(2,'0'); if (!document.querySelector(`.month-pill[data-mm="${ms}"]`)?.disabled) mSet.add(ms); }
          STATE.selectedMonths = [...mSet].sort();
        } else { STATE.selectedMonths = STATE.selectedMonths.includes(mm) ? STATE.selectedMonths.filter(x => x !== mm) : [...STATE.selectedMonths, mm].sort(); STATE.lastClickedMonth = mm; }
        if (STATE.selectedMonths.length === 1) STATE.goalStrapUnit = 'month';
        document.getElementById('quickPeriodSelect').value = ''; refreshAllViews();
      });

      document.getElementById('quickPeriodSelect').addEventListener('change', (e) => {
        const v = e.target.value; if (!v) return;
        const combined = getCombinedSourceRows();
        const yRows = STATE.selectedYear === 'ALL' ? combined : combined.filter(r => r.year === STATE.selectedYear);
        const vMM = [...new Set(yRows.map(r => r.mm))].sort();
        const map = quickMonthGroups(vMM); STATE.lastClickedMonth = null;
        STATE.selectedMonths = map[v] || [];
        if (v === 'LAST3') STATE.goalStrapUnit = 'month';
        else if (['Q1','Q2','Q3','Q4'].includes(v)) STATE.goalStrapUnit = 'quarter';
        else if (['H1','H2'].includes(v)) STATE.goalStrapUnit = 'half';
        else if (v === 'ALL') STATE.goalStrapUnit = 'year';
        refreshAllViews();
      });

      document.getElementById('btnCarryoverMenu').addEventListener('click', (e) => { e.stopPropagation(); document.getElementById('globalClientPopover')?.classList.add('hidden'); document.getElementById('carryoverPopover').classList.toggle('hidden'); });
      document.getElementById('btnCloseCarryoverMenu').addEventListener('click', () => document.getElementById('carryoverPopover').classList.add('hidden'));
      document.getElementById('carryoverPopover').addEventListener('click', (e) => { e.stopPropagation(); const mb = e.target.closest('.carryover-mode-btn'); if (mb) { STATE.carryoverMode = mb.dataset.cmode; refreshAllViews(); } });
      document.addEventListener('click', () => { document.getElementById('carryoverPopover').classList.add('hidden'); document.getElementById('globalClientPopover').classList.add('hidden'); });
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        document.getElementById('carryoverPopover')?.classList.add('hidden');
        document.getElementById('globalClientPopover')?.classList.add('hidden');
        hideUnifiedClientAutocomplete();
        if (!document.getElementById('customConfirmModal')?.classList.contains('hidden')) { document.getElementById('btnCustomConfirmCancel')?.click(); return; }
        if (!document.getElementById('chartExpandModal')?.classList.contains('hidden')) { STATE.expandedChartScope = null; document.getElementById('chartExpandModal').classList.add('hidden'); return; }
        if (!document.getElementById('modalSettingsAlias')?.classList.contains('hidden')) { closeAliasModalAndSync(); return; }
        ['clientReturnReasonModal','productDetailModal','pptReportModal','modalSettingsForecast','modalSettingsGoal','modalSettingsChannel','modalSettingsData'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
      });

      document.getElementById('clientChannelFilterSelect').addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'ALL') {
          STATE.selectedClientChannelFilter = 'ALL';
          STATE.selectedGlobalClients = [];
          syncDrilldownWithGlobalClients();
          STATE.clientRenderLimit = TABLE_PAGE_SIZE;
          renderClientsTab();
          refreshIcons(document.getElementById('panel-clients'));
        } else {
          openChannelDrilldown(val, false);
        }
      });
      document.getElementById('btnGlobalClientMenu').addEventListener('click', (e) => { e.stopPropagation(); document.getElementById('carryoverPopover').classList.add('hidden'); document.getElementById('globalClientPopover').classList.toggle('hidden'); });
      document.getElementById('btnCloseGlobalClientMenu').addEventListener('click', () => document.getElementById('globalClientPopover').classList.add('hidden'));
      document.getElementById('globalClientPopover').addEventListener('click', (e) => e.stopPropagation());
      document.getElementById('globalClientSearchInput').addEventListener('input', () => { renderGlobalClientPopover(); syncAllSearchClearButtons(); });

      document.getElementById('globalClientCheckboxList').addEventListener('change', (e) => {
        const chk = e.target.closest('.global-client-chk'); if (!chk) return; const val = chk.value;
        STATE.selectedGlobalClients = chk.checked ? (STATE.selectedGlobalClients.includes(val) ? STATE.selectedGlobalClients : [...STATE.selectedGlobalClients, val]) : STATE.selectedGlobalClients.filter(x => x !== val);
        syncDrilldownWithGlobalClients();
        renderClientsTab();
        refreshIcons(document.getElementById('panel-clients'));
      });
      document.getElementById('btnGlobalClientSelectFilteredAll').addEventListener('click', () => {
        const list = getChannelFilteredClientsList(), kw = (document.getElementById('globalClientSearchInput')?.value || '').trim().toLowerCase();
        STATE.selectedGlobalClients = (kw ? list.filter(c => c.unified.toLowerCase().includes(kw)) : list).map(c => c.unified);
        syncDrilldownWithGlobalClients();
        renderClientsTab();
        refreshIcons(document.getElementById('panel-clients'));
      });
      document.getElementById('btnGlobalClientSelectTop5').addEventListener('click', () => {
        STATE.selectedGlobalClients = getChannelFilteredClientsList().slice(0, 5).map(c => c.unified);
        syncDrilldownWithGlobalClients();
        renderClientsTab();
        refreshIcons(document.getElementById('panel-clients'));
      });
      document.getElementById('btnGlobalClientResetAll').addEventListener('click', () => {
        STATE.selectedGlobalClients = [];
        syncDrilldownWithGlobalClients();
        renderClientsTab();
        refreshIcons(document.getElementById('panel-clients'));
      });
      document.getElementById('btnResetClientsFilters').addEventListener('click', () => {
        STATE.selectedClientChannelFilter = 'ALL';
        STATE.selectedGlobalClients = [];
        syncDrilldownWithGlobalClients();
        STATE.clientSort = { key: 'netSales', dir: 'desc' };
        STATE.clientRenderLimit = TABLE_PAGE_SIZE;
        const cSearch = document.getElementById('clientSearchInput'); if (cSearch) cSearch.value = '';
        const gSearch = document.getElementById('globalClientSearchInput'); if (gSearch) gSearch.value = '';
        const cSort = document.getElementById('clientSortSelect'); if (cSort) cSort.value = 'netSales';
        renderClientsTab();
        syncAllSearchClearButtons();
        refreshIcons(document.getElementById('panel-clients'));
        showToast('거래처 필터 및 정렬이 초기화되었습니다.', 'info');
      });

      function syncDrilldownWithGlobalClients() {
        STATE.clientDetailDismissed = false; STATE.selectedClientRawAccount = 'ALL'; STATE.selectedClientGroupFilter = 'ALL'; STATE.cdShowAllProducts = false;
        if (STATE.selectedGlobalClients.length === 1) { STATE.clientDetailMode = 'SINGLE'; STATE.selectedClientUnified = STATE.selectedGlobalClients[0]; }
        else if (STATE.selectedGlobalClients.length > 1) { STATE.clientDetailMode = 'FILTERED'; STATE.selectedClientUnified = null; }
        else { STATE.clientDetailMode = 'SINGLE'; STATE.selectedClientUnified = null; }
      }

      document.querySelectorAll('.search-ux-input').forEach(inp => {
        inp.addEventListener('focus', () => { if (inp.value) inp.select(); });
        inp.addEventListener('input', syncAllSearchClearButtons);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Escape' && inp.value) { e.stopPropagation(); inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); } });
      });
      document.querySelectorAll('.search-clear-btn').forEach(btn => {
        btn.addEventListener('click', (e) => { e.stopPropagation(); const inp = document.getElementById(btn.dataset.target); if (inp) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); } });
      });

      document.getElementById('btnOpenCdReturnSummaryPopup').addEventListener('click', () => openClientReturnReasonModal(null, 'ALL'));
      document.getElementById('btnCrmExportExcel').addEventListener('click', exportCrmModalExcel);
      document.getElementById('btnCloseCrmModal').addEventListener('click', () => document.getElementById('clientReturnReasonModal').classList.add('hidden'));
      document.getElementById('cdReturnTbody').addEventListener('click', (e) => { if (!e.target.closest('.open-product-modal')) { const r = e.target.closest('.btn-open-prod-ret-reason, .cd-return-row'); if (r) openClientReturnReasonModal(r.dataset.code, 'ALL'); } });
      document.getElementById('crmCategoryPills').addEventListener('click', (e) => { const p = e.target.closest('.crm-cat-pill'); if (p) openClientReturnReasonModal(null, p.dataset.crmCat); });
      document.getElementById('btnToggleBarLabels').addEventListener('click', () => { STATE.showBarLabels = !STATE.showBarLabels; refreshAllViews(); renderExpandedChartModal(); });
      document.getElementById('btnToggleYoy').addEventListener('click', () => { STATE.compareYoy = !STATE.compareYoy; if (STATE.compareYoy && STATE.selectedYear === 'ALL' && STATE.availableYears.length) STATE.selectedYear = STATE.availableYears[STATE.availableYears.length - 1]; refreshAllViews(); renderExpandedChartModal(); });

      document.body.addEventListener('click', (e) => {
        const granBtn = e.target.closest('.gran-mode-btn');
        if (granBtn) {
          STATE.timeGranularity = granBtn.dataset.gran; updateGranularityButtonsUI();
          STATE.dirtyTabs = { dashboard: true, clients: true, products: true, settings: false };
          refreshTrendView();
          if (STATE.modalProductCode && !document.getElementById('productDetailModal').classList.contains('hidden')) openProductDetailModal(STATE.modalProductCode);
          renderExpandedChartModal(); return;
        }
        const legBtn = e.target.closest('.html-legend-pill');
        if (legBtn) {
          const k = legBtn.dataset.seriesKey;
          if (k in STATE.seriesVisibility) {
            STATE.seriesVisibility[k] = !STATE.seriesVisibility[k]; updateTrendModeButtons();
            STATE.dirtyTabs = { dashboard: true, clients: true, products: true, settings: false };
            refreshTrendView();
            if (STATE.modalProductCode && !document.getElementById('productDetailModal').classList.contains('hidden')) openProductDetailModal(STATE.modalProductCode);
            renderExpandedChartModal();
          }
          return;
        }
        const cdGrpBtn = e.target.closest('.cd-group-filter-btn');
        if (cdGrpBtn) { const g = cdGrpBtn.dataset.cdGrp; STATE.selectedClientGroupFilter = (STATE.selectedClientGroupFilter === g && g !== 'ALL') ? 'ALL' : g; renderClientDetailCard(); return; }

        const quickAliasBtn = e.target.closest('.btn-quick-alias');
        if (quickAliasBtn) {
          const rawVal = (quickAliasBtn.dataset.raw || '').trim(), uniVal = (quickAliasBtn.dataset.uni || '').trim() || rawVal, chVal = quickAliasBtn.dataset.ch || '기타';
          if (rawVal && !STATE.aliasRules.some(r => String(r.raw || '').trim() === rawVal)) {
            STATE.aliasRules.unshift({ id: 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), raw: rawVal, unified: uniVal, channel: chVal });
            localStorage.setItem(STORAGE_KEY_ALIASES, JSON.stringify(STATE.aliasRules));
            precomputeClientMappings(); STATE.aliasDirty = true; STATE.selectedUnmappedRaws.delete(rawVal);
            quickAliasBtn.closest('.unmapped-chip-item')?.remove(); renderAliasRulesTable(); renderUnmappedClientsCard();
            showToast(`[${rawVal}] → [${uniVal}] 규칙이 즉시 추가되었습니다.`, 'success');
          }
        }
      });

      document.getElementById('inputUnmappedSearch').addEventListener('input', () => { renderUnmappedClientsCard(); syncAllSearchClearButtons(); });
      document.getElementById('unmappedClientsWrap').addEventListener('change', (e) => {
        const chk = e.target.closest('.unmapped-batch-chk'); if (!chk) return; const raw = chk.value, wasEmpty = STATE.selectedUnmappedRaws.size === 0;
        if (chk.checked) {
          STATE.selectedUnmappedRaws.add(raw);
          if (wasEmpty) {
            const uniInp = document.getElementById('inputBatchUnmappedUnified'), chSel = document.getElementById('selectBatchUnmappedChannel');
            if (uniInp && !uniInp.value.trim()) uniInp.value = chk.dataset.suggested || '';
            if (chSel && chk.dataset.ch && STATE.channels.includes(chk.dataset.ch)) chSel.value = chk.dataset.ch;
          }
        } else STATE.selectedUnmappedRaws.delete(raw);
        const chipEl = chk.closest('.unmapped-chip-item');
        if (chipEl) { ['border-blue-500','ring-1','ring-blue-400','bg-blue-50/40'].forEach(c => chipEl.classList.toggle(c, chk.checked)); }
        updateUnmappedBatchBarUI();
      });

      document.getElementById('btnApplyBatchUnmapped').addEventListener('click', () => {
        const selected = [...STATE.selectedUnmappedRaws]; if (!selected.length) return;
        const unified = document.getElementById('inputBatchUnmappedUnified').value.trim();
        if (!unified) { showToast('일괄 통합할 거래처명을 입력해 주세요.', 'error'); document.getElementById('inputBatchUnmappedUnified').focus(); return; }
        const channel = document.getElementById('selectBatchUnmappedChannel').value || '기타', existingSet = new Set(STATE.aliasRules.map(r => String(r.raw || '').trim()));
        let addedCnt = 0;
        for (let i = selected.length - 1; i >= 0; i--) {
          if (!existingSet.has(selected[i])) { STATE.aliasRules.unshift({ id: 'u_' + Date.now() + '_' + i, raw: selected[i], unified, channel }); existingSet.add(selected[i]); addedCnt++; }
        }
        STATE.selectedUnmappedRaws.clear(); document.getElementById('inputBatchUnmappedUnified').value = ''; STATE.editingAliasIdx = null; saveAliasRules(true);
        showToast(`${addedCnt}개 미등록 거래처가 [${unified}] (${channel}) 규칙으로 일괄 등록되었습니다.`, 'success');
      });
      document.getElementById('btnClearBatchUnmapped').addEventListener('click', () => { STATE.selectedUnmappedRaws.clear(); document.getElementById('inputBatchUnmappedUnified').value = ''; renderUnmappedClientsCard(); });

      document.getElementById('btnTrendModeNet').addEventListener('click', () => { STATE.trendLineMode = 'net'; STATE.seriesVisibility.grossSales = false; STATE.seriesVisibility.returnAmt = false; updateTrendModeButtons(); refreshTrendView(); });
      document.getElementById('btnTrendModeAll').addEventListener('click', () => { STATE.trendLineMode = 'net'; STATE.seriesVisibility.grossSales = true; STATE.seriesVisibility.returnAmt = true; updateTrendModeButtons(); refreshTrendView(); });
      document.getElementById('btnTrendModeRet').addEventListener('click', () => { STATE.trendLineMode = 'ret'; updateTrendModeButtons(); refreshTrendView(); });

      document.getElementById('clientsTableBody').addEventListener('click', (e) => { const row = e.target.closest('.client-row'); if (row) openClientDetail(row.dataset.unified); });
      document.getElementById('clientSearchInput').addEventListener('input', () => { STATE.clientRenderLimit = TABLE_PAGE_SIZE; renderClientRows(); });
      document.getElementById('clientSortSelect').addEventListener('change', (e) => { const key = e.target.value; STATE.clientSort = { key, dir: ['channel', 'unified'].includes(key) ? 'asc' : 'desc' }; STATE.clientRenderLimit = TABLE_PAGE_SIZE; renderClientRows(); });
      document.getElementById('cdRawAccountPills').addEventListener('click', (e) => { const b = e.target.closest('.cd-raw-pill'); if (b) { STATE.selectedClientRawAccount = b.dataset.raw; renderClientDetailCard(); } });
      document.getElementById('cdProductSearch').addEventListener('input', renderClientDetailCard);
      document.getElementById('cdProductSort').addEventListener('change', (e) => { STATE.cdProductSort = { key: e.target.value, dir: 'desc' }; renderClientDetailCard(); });

      document.body.addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-table]'); if (!th) return;
        const tbl = th.dataset.sortTable, key = th.dataset.sortKey, isStr = th.dataset.sortType === 'string';
        const prop = { clients: 'clientSort', products: 'productSort', cdProduct: 'cdProductSort', cdReturn: 'cdReturnSort', pmClient: 'pmClientSort' }[tbl];
        if (!prop) return;
        STATE[prop] = STATE[prop].key === key ? { key, dir: STATE[prop].dir === 'desc' ? 'asc' : 'desc' } : { key, dir: isStr ? 'asc' : 'desc' };

        if (tbl === 'clients') { const s = document.getElementById('clientSortSelect'); if (s && [...s.options].some(o => o.value === key)) s.value = key; STATE.clientRenderLimit = TABLE_PAGE_SIZE; renderClientRows(); }
        else if (tbl === 'products') { const s = document.getElementById('productSortSelect'); if (s && [...s.options].some(o => o.value === key)) s.value = key; STATE.productRenderLimit = TABLE_PAGE_SIZE; renderProductRows(); }
        else if (tbl === 'cdProduct' || tbl === 'cdReturn') { if (tbl === 'cdProduct') { const s = document.getElementById('cdProductSort'); if (s && [...s.options].some(o => o.value === key)) s.value = key; } renderClientDetailCard(); }
        else if (tbl === 'pmClient' && STATE.modalProductCode) openProductDetailModal(STATE.modalProductCode);
      });

      document.getElementById('btnToggleCdAllProducts').addEventListener('click', () => { STATE.cdShowAllProducts = !STATE.cdShowAllProducts; renderClientDetailCard(); });
      document.getElementById('btnCloseClientDetail').addEventListener('click', () => {
        if (STATE.selectedGlobalClients.length > 0 && STATE.clientDetailMode !== 'SINGLE_OVERRIDE') STATE.clientDetailDismissed = true;
        else if (STATE.selectedGlobalClients.length > 1 && STATE.clientDetailMode === 'SINGLE_OVERRIDE') { STATE.clientDetailMode = 'FILTERED'; STATE.selectedClientUnified = null; STATE.selectedClientRawAccount = 'ALL'; STATE.selectedClientGroupFilter = 'ALL'; }
        else STATE.selectedClientUnified = null;
        document.getElementById('clientDetailCard').classList.add('hidden'); renderClientsTab();
      });
      document.getElementById('btnReopenFilteredDetail').addEventListener('click', () => { STATE.clientDetailDismissed = false; renderClientsTab(); });
      document.getElementById('btnBackToMultiFiltered').addEventListener('click', () => { STATE.clientDetailMode = 'FILTERED'; STATE.selectedClientUnified = null; STATE.selectedClientRawAccount = 'ALL'; STATE.selectedClientGroupFilter = 'ALL'; renderClientsTab(); });

      document.getElementById('groupSummaryBar').addEventListener('click', (e) => {
        const card = e.target.closest('.group-filter-card'); if (!card) return;
        STATE.selectedGroup = card.dataset.group; STATE.productRenderLimit = TABLE_PAGE_SIZE;
        const pInp = document.getElementById('productSearchInput'); if (pInp?.value) { pInp.value = ''; syncAllSearchClearButtons(); }
        renderProductsTab(); refreshIcons(document.getElementById('panel-products'));
      });
      document.getElementById('btnResetGroupFilter').addEventListener('click', () => { STATE.selectedGroup = 'ALL'; STATE.productRenderLimit = TABLE_PAGE_SIZE; const pInp = document.getElementById('productSearchInput'); if (pInp?.value) { pInp.value = ''; syncAllSearchClearButtons(); } renderProductsTab(); });
      document.getElementById('btnGroupPpt').addEventListener('click', () => STATE.selectedGroup === 'ALL' ? openPptReportModal('all') : openPptReportModal('group', STATE.selectedGroup));
      document.getElementById('btnGroupDetailPpt').addEventListener('click', () => openPptReportModal('group', STATE.selectedGroup));
      document.querySelectorAll('.abc-filter-btn').forEach(btn => btn.addEventListener('click', () => { STATE.selectedAbcFilter = btn.dataset.abc; STATE.productRenderLimit = TABLE_PAGE_SIZE; renderProductsTab(); }));
      document.getElementById('btnHighReturnToggle').addEventListener('click', (e) => { STATE.highReturnOnly = !STATE.highReturnOnly; STATE.productRenderLimit = TABLE_PAGE_SIZE; e.currentTarget.className = `btn-std ${STATE.highReturnOnly ? 'btn-danger-outline !bg-rose-50 !border-rose-400 font-bold' : 'btn-secondary'}`; renderProductsTab(); });
      document.getElementById('btnNewProductToggle').addEventListener('click', (e) => { STATE.newProductOnly = !STATE.newProductOnly; STATE.productRenderLimit = TABLE_PAGE_SIZE; e.currentTarget.className = `btn-std ${STATE.newProductOnly ? 'btn-secondary !bg-amber-50 !border-amber-400 !text-amber-800 font-bold' : 'btn-secondary'}`; renderProductsTab(); });
      document.getElementById('productSearchInput').addEventListener('input', () => { STATE.productRenderLimit = TABLE_PAGE_SIZE; renderProductRows(); });
      document.getElementById('productSortSelect').addEventListener('change', (e) => { const key = e.target.value; STATE.productSort = { key, dir: ['abcGrade', 'code', 'name', 'group'].includes(key) ? 'asc' : 'desc' }; STATE.productRenderLimit = TABLE_PAGE_SIZE; renderProductRows(); });
      document.getElementById('btnResetProductsFilters').addEventListener('click', () => {
        STATE.selectedGroup = 'ALL';
        STATE.selectedAbcFilter = 'ALL';
        STATE.highReturnOnly = false;
        STATE.newProductOnly = false;
        STATE.productSort = { key: 'netSales', dir: 'desc' };
        STATE.productRenderLimit = TABLE_PAGE_SIZE;
        const hrBtn = document.getElementById('btnHighReturnToggle'); if (hrBtn) hrBtn.className = 'btn-std btn-secondary';
        const npBtn = document.getElementById('btnNewProductToggle'); if (npBtn) npBtn.className = 'btn-std btn-secondary';
        const pSearch = document.getElementById('productSearchInput'); if (pSearch) pSearch.value = '';
        const pSort = document.getElementById('productSortSelect'); if (pSort) pSort.value = 'netSales';
        renderProductsTab();
        syncAllSearchClearButtons();
        refreshIcons(document.getElementById('panel-products'));
        showToast('제품 분석 필터 및 정렬이 초기화되었습니다.', 'info');
      });
      bindProductSelection();
      document.body.addEventListener('click', (e) => { const btn = e.target.closest('.open-product-modal'); if (btn) openProductDetailModal(btn.dataset.code); });
      document.getElementById('btnCloseProductModal').addEventListener('click', () => document.getElementById('productDetailModal').classList.add('hidden'));
      document.getElementById('btnProductModalPpt').addEventListener('click', () => { document.getElementById('productDetailModal').classList.add('hidden'); openPptReportModal('product', STATE.modalProductCode); });

      document.getElementById('selectAliasFilterChannel').addEventListener('change', renderAliasRulesTable);
      document.getElementById('inputAliasFilterSearch').addEventListener('input', () => { renderAliasRulesTable(); syncAllSearchClearButtons(); });
      document.addEventListener('focusin', (e) => { const ac = e.target.closest('input[data-unified-ac="true"]'); if (ac) showUnifiedClientAutocomplete(ac); });
      document.addEventListener('input', (e) => { const ac = e.target.closest('input[data-unified-ac="true"]'); if (ac) showUnifiedClientAutocomplete(ac); });
      document.addEventListener('focusout', (e) => { if (e.target.closest('input[data-unified-ac="true"]')) setTimeout(() => { if (!document.activeElement?.closest('input[data-unified-ac="true"]')) hideUnifiedClientAutocomplete(); }, 140); });
      document.getElementById('unifiedClientAcDropdown').addEventListener('mousedown', (e) => {
        const item = e.target.closest('.unified-ac-item'); if (!item || !activeUnifiedAcInput) return; e.preventDefault();
        activeUnifiedAcInput.value = item.dataset.acUnified;
        const chTargetId = activeUnifiedAcInput.dataset.channelTarget;
        if (chTargetId && item.dataset.acChannel) { const chSel = document.getElementById(chTargetId); if (chSel && [...chSel.options].some(o => o.value === item.dataset.acChannel)) chSel.value = item.dataset.acChannel; }
        hideUnifiedClientAutocomplete();
      });

      document.getElementById('formAddAlias').addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = document.getElementById('inputAliasRaw').value.trim(), unified = document.getElementById('inputAliasUnified').value.trim(), channel = document.getElementById('selectAliasChannel').value || '기타';
        if (!raw || !unified) return;
        if (STATE.aliasRules.some(r => String(r.raw || '').trim() === raw)) { showToast('이미 동일한 원본 거래처 패턴이 등록되어 있습니다.', 'error'); return; }
        STATE.aliasRules.unshift({ id: 'u_' + Date.now(), raw, unified, channel });
        document.getElementById('inputAliasRaw').value = ''; document.getElementById('inputAliasUnified').value = ''; STATE.editingAliasIdx = null; hideUnifiedClientAutocomplete();
        saveAliasRules(!document.getElementById('modalSettingsAlias').classList.contains('hidden'));
        showToast('거래처 통합 규칙이 추가되었습니다.', 'success');
      });

      document.getElementById('btnBulkRenameUnified').addEventListener('click', () => {
        const fromName = document.getElementById('selectBulkRenameFrom').value, toName = document.getElementById('inputBulkRenameTo').value.trim();
        if (!fromName || !toName || fromName === toName) return;
        let cnt = 0; STATE.aliasRules.forEach(r => { if (r.unified === fromName) { r.unified = toName; cnt++; } });
        document.getElementById('inputBulkRenameTo').value = ''; STATE.editingAliasIdx = null; hideUnifiedClientAutocomplete();
        saveAliasRules(!document.getElementById('modalSettingsAlias').classList.contains('hidden'));
        showToast(`'${fromName}' 규칙 ${cnt}건의 통합 거래처명이 '${toName}'(으)로 일괄 변경되었습니다.`, 'success');
      });

      document.getElementById('aliasRulesTbody').addEventListener('click', (e) => {
        const isModalOpen = !document.getElementById('modalSettingsAlias').classList.contains('hidden');
        const del = e.target.closest('.btn-del-alias'); if (del) { STATE.aliasRules.splice(Number(del.dataset.idx), 1); STATE.editingAliasIdx = null; hideUnifiedClientAutocomplete(); saveAliasRules(isModalOpen); return; }
        const edit = e.target.closest('.btn-edit-alias'); if (edit) { STATE.editingAliasIdx = Number(edit.dataset.idx); renderAliasRulesTable(); return; }
        const cancel = e.target.closest('.btn-cancel-alias'); if (cancel) { STATE.editingAliasIdx = null; hideUnifiedClientAutocomplete(); renderAliasRulesTable(); return; }
        const save = e.target.closest('.btn-save-alias');
        if (save) {
          const idx = Number(save.dataset.idx), newUni = document.getElementById(`editAliasUnified_${idx}`)?.value.trim(), newCh = document.getElementById(`editAliasChannel_${idx}`)?.value || '기타';
          if (newUni) { STATE.aliasRules[idx] = { ...STATE.aliasRules[idx], unified: newUni, channel: newCh }; STATE.editingAliasIdx = null; hideUnifiedClientAutocomplete(); saveAliasRules(isModalOpen); showToast('통합 거래처명 및 유통채널이 수정되었습니다.', 'success'); }
        }
      });

      document.getElementById('btnResetAliasPresets').addEventListener('click', async () => {
        if (!(await showConfirmModal('거래처 별칭 규칙을 기본 프리셋으로 초기화할까요?'))) return;
        STATE.aliasRules = [...DEFAULT_ALIAS_PRESETS]; STATE.editingAliasIdx = null;
        saveAliasRules(!document.getElementById('modalSettingsAlias').classList.contains('hidden'));
        showToast('거래처 별칭 규칙이 기본 프리셋으로 초기화되었습니다.', 'info');
      });

      document.getElementById('btnExportJsonBackup').addEventListener('click', exportJsonBackup);
      document.getElementById('btnResetAllData').addEventListener('click', resetAllSalesData);

      document.getElementById('btnOpenPptModal').addEventListener('click', () => openPptReportModal('all'));
      document.getElementById('btnClosePptModal').addEventListener('click', () => document.getElementById('pptReportModal').classList.add('hidden'));
      document.getElementById('btnCancelPpt').addEventListener('click', () => document.getElementById('pptReportModal').classList.add('hidden'));
      document.getElementById('pptScopeType').addEventListener('change', (e) => { STATE.pptClientGroupFilter = 'ALL'; populatePptScopeTargets(e.target.value); });
      document.getElementById('pptScopeTargetSelect').addEventListener('change', (e) => { STATE.pptClientGroupFilter = 'ALL'; if (document.getElementById('pptScopeType').value === 'client') updatePptClientRawAccounts(e.target.value, 'ALL'); });
      document.getElementById('btnGeneratePpt').addEventListener('click', generateCustomPptReport);

      document.getElementById('btnDownloadExcel').addEventListener('click', downloadCleanedExcel);
      document.getElementById('btnPopoverCarryoverExcel').addEventListener('click', exportCarryoverOnlyExcel);
      document.getElementById('btnClientExcel').addEventListener('click', exportClientDetailExcel);
      document.getElementById('btnClientPpt').addEventListener('click', () => {
        const ctx = getActiveClientDrilldownContext(), grpFilter = STATE.selectedClientGroupFilter || 'ALL';
        if (ctx?.isMultiFiltered) openPptReportModal('client', STATE.selectedClientRawAccount.startsWith('UNI:') ? STATE.selectedClientRawAccount.slice(4) : '__FILTERED__', 'ALL', grpFilter);
        else openPptReportModal('client', STATE.selectedClientUnified, STATE.selectedClientRawAccount, grpFilter);
      });
      document.getElementById('btnClientReturnsExcel').addEventListener('click', exportClientReturnsOnlyExcel);
      document.getElementById('btnExportClientsExcel').addEventListener('click', exportClientsOnlyExcel);
      document.getElementById('btnExportGroupsSummaryExcel').addEventListener('click', exportGroupShareExcel);
      document.getElementById('btnGroupDetailExcel').addEventListener('click', exportGroupDetailExcel);
      document.getElementById('btnExportProductsExcel').addEventListener('click', exportProductsOnlyExcel);
      document.getElementById('btnProductModalExcel').addEventListener('click', exportProductDetailExcel);
    });

    