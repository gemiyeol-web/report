function saveTargetGroupConfigsToStorage() {
      localStorage.setItem(STORAGE_KEY_TARGET_GROUPS, JSON.stringify(STATE.targetGroupConfigs));
      localStorage.setItem(STORAGE_KEY_GROUP_COLORS, JSON.stringify(STATE.groupColors));
      localStorage.setItem(STORAGE_KEY_GOALS, JSON.stringify(STATE.monthlyGoals));
      recomputeProductGroups();
      const targetYr = document.getElementById('selectGoalYear')?.value;
      const bulkGrpSel = document.getElementById('selectBulkGoalGroup');
      if (bulkGrpSel) {
        bulkGrpSel.innerHTML = getTargetGroupNames().map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
      }
      renderTargetGroupEditor();
      if (targetYr) renderGoalMonthsGrid(targetYr);
      refreshAllViews();
    }

    function renderTargetGroupEditor() {
      const tbody = document.getElementById('targetGroupEditorTbody');
      const subtitleEl = document.getElementById('goalModalSubtitle');
      if (subtitleEl) {
        subtitleEl.textContent = STATE.targetGroupConfigs.map(c => {
          if (c.isFallback) return `${c.name}(미지정 기타 통합)`;
          return c.rawGroups?.length ? `${c.name}(${c.rawGroups.join(', ')})` : c.name;
        }).join(' · ') + ' 그룹별 월 목표 관리';
      }
      if (!tbody) return;

      tbody.innerHTML = STATE.targetGroupConfigs.map((cfg, idx) => {
        const isEditing = STATE.editingTargetGroupId === cfg.id;
        const canDelete = !cfg.isFallback && STATE.targetGroupConfigs.length > 1;
        const hex = getProductGroupColor(cfg.name);
        const rgbStr = formatRgbString(hex);
        const { r, g: gr, b } = hexToRgb(hex);
        if (isEditing) {
          return `<tr class="bg-indigo-50/70">
            <td class="py-2.5 px-3">
              <input type="text" id="editTargetGroupName_${cfg.id}" value="${escapeHtml(cfg.name)}" class="h-8 px-2.5 text-xs font-bold border border-indigo-400 rounded-lg bg-white w-full focus:outline-none" />
              ${cfg.isFallback ? `<span class="mt-1 inline-block text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">기본 통합 그룹</span>` : ''}
            </td>
            <td class="py-2.5 px-3 space-y-1.5">
              <div class="flex items-center gap-1.5">
                <input type="color" id="editTargetGroupPicker_${cfg.id}" data-tg-edit-picker="${cfg.id}" value="${hex}" class="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0" />
                <span class="text-[10px] font-bold text-slate-400">RGB</span>
                <input type="text" id="editTargetGroupRgb_${cfg.id}" data-tg-edit-rgb="${cfg.id}" value="${rgbStr}" class="h-7 px-2 text-xs font-mono border border-indigo-300 rounded bg-white w-28 tabular-nums" />
                <button type="button" data-tg-edit-distinct="${cfg.id}" class="text-[11px] font-bold text-indigo-700 hover:underline whitespace-nowrap">임의추천</button>
              </div>
              <div class="flex items-center gap-1 flex-wrap">${CHANNEL_PALETTE_PRESETS.map(p => `<button type="button" data-tg-id="${cfg.id}" data-tg-edit-palette="${p}" class="w-4 h-4 rounded-full border border-white shadow-sm hover:scale-110 transition-transform cursor-pointer" style="background-color:${p};"></button>`).join('')}</div>
            </td>
            <td class="py-2.5 px-3">
              ${cfg.isFallback
                ? `<span class="text-[11px] text-slate-500">다른 그룹에 명시되지 않은 모든 ERP 원본 품목그룹이 자동 통합됩니다.</span>`
                : `<input type="text" id="editTargetGroupRaws_${cfg.id}" value="${escapeHtml((cfg.rawGroups || []).join(', '))}" placeholder="쉼표(,)로 구분하여 입력" class="h-8 px-2.5 text-xs border border-indigo-400 rounded-lg bg-white w-full focus:outline-none" />`
              }
            </td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button type="button" data-tg-id="${cfg.id}" class="btn-save-target-group text-xs font-bold text-emerald-700 hover:underline mr-2">저장</button>
              <button type="button" class="btn-cancel-target-group text-xs text-slate-500 hover:underline">취소</button>
            </td>
          </tr>`;
        }
        const rawBadges = cfg.isFallback
          ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">미지정 나머지 품목 전체 자동 통합</span>`
          : ((cfg.rawGroups || []).length
            ? cfg.rawGroups.map(rg => `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">${escapeHtml(rg)}</span>`).join(' ')
            : `<span class="text-[11px] text-slate-400">연결된 원본 품목그룹 없음 (그룹명 일치 시 집계)</span>`);

        const groupBadgeHtml = `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border" style="background-color:rgba(${r},${gr},${b},0.12);color:${hex};border-color:rgba(${r},${gr},${b},0.35);"><span class="w-2 h-2 rounded-full shrink-0" style="background-color:${hex};"></span><span>${escapeHtml(cfg.name)}</span></span>`;

        return `<tr class="hover:bg-slate-50">
          <td class="py-2 px-3">
            <div class="flex items-center gap-1.5 flex-wrap">
              <div class="inline-flex flex-col mr-0.5">
                <button type="button" data-tg-idx="${idx}" data-tg-dir="-1" ${idx === 0 ? 'disabled' : ''} class="btn-move-target-group text-[10px] leading-none text-slate-400 hover:text-indigo-600 disabled:opacity-25 cursor-pointer" title="위로 이동">▲</button>
                <button type="button" data-tg-idx="${idx}" data-tg-dir="1" ${idx === STATE.targetGroupConfigs.length - 1 ? 'disabled' : ''} class="btn-move-target-group text-[10px] leading-none text-slate-400 hover:text-indigo-600 disabled:opacity-25 cursor-pointer" title="아래로 이동">▼</button>
              </div>
              ${groupBadgeHtml}
              ${cfg.isFallback ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">기본통합</span>` : ''}
            </div>
          </td>
          <td class="py-2 px-3 font-mono text-[11px] text-slate-600 tabular-nums">
            <div class="flex items-center gap-2">
              <span class="w-3.5 h-3.5 rounded-sm border border-slate-300 shrink-0" style="background-color:${hex};"></span>
              <span>rgb(${rgbStr})</span>
              <span class="text-slate-400 uppercase">${hex}</span>
            </div>
          </td>
          <td class="py-2 px-3"><div class="flex flex-wrap gap-1">${rawBadges}</div></td>
          <td class="py-2 px-3 text-right whitespace-nowrap">
            <button type="button" data-tg-id="${cfg.id}" class="btn-edit-target-group text-xs text-slate-600 hover:text-indigo-700 ${canDelete ? 'mr-2' : ''}">수정</button>
            ${canDelete ? `<button type="button" data-tg-id="${cfg.id}" class="btn-del-target-group text-xs text-rose-600 hover:underline">삭제</button>` : ''}
          </td>
        </tr>`;
      }).join('');

      /* 업로드된 ERP 데이터에서 기본 통합 그룹으로 빠지고 있는 원본 품목그룹 추출 */
      const unassignedBox = document.getElementById('unassignedRawGroupsBox');
      const chipsWrap = document.getElementById('unassignedRawGroupsChips');
      if (unassignedBox && chipsWrap) {
        const mappedCompacts = new Set();
        STATE.targetGroupConfigs.forEach(c => {
          mappedCompacts.add(c.name.replace(/\s+/g, ''));
          (c.rawGroups || []).forEach(rg => mappedCompacts.add(String(rg || '').replace(/\s+/g, '')));
        });
        const rawCounts = new Map();
        for (const r of STATE.allRows) {
          if (r.isForecast) continue;
          const rg = cleanStr(r.rawGroup);
          if (!rg || rg === '미분류') continue;
          if (!mappedCompacts.has(rg.replace(/\s+/g, ''))) {
            rawCounts.set(rg, (rawCounts.get(rg) || 0) + 1);
          }
        }
        const list = [...rawCounts.entries()].sort((a, b) => b[1] - a[1]);
        if (list.length > 0) {
          unassignedBox.classList.remove('hidden');
          chipsWrap.innerHTML = list.map(([rg, cnt]) =>
            `<button type="button" data-raw-grp="${escapeHtml(rg)}" class="btn-pick-unassigned-rawgrp px-2 py-0.5 rounded-full text-[11px] font-medium bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-50 transition-colors cursor-pointer">+ ${escapeHtml(rg)} <span class="text-slate-400">(${fmtNum(cnt)}건)</span></button>`
          ).join('');
        } else {
          unassignedBox.classList.add('hidden');
        }
      }
      refreshIcons(document.getElementById('goalGroupEditorPanel'));
    }

    function saveForecastItemsToStorage() {
      localStorage.setItem(STORAGE_KEY_FORECASTS, JSON.stringify(STATE.forecastItems));
      renderForecastModalList(); syncYearsState(); refreshAllViews();
    }

    function openForecastModal(editId = null) {
      STATE.editingForecastId = editId;
      const grpSel = document.getElementById('selectForecastGroup');
      const existingGroups = [...new Set(STATE.allRows.map(r => r.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
      grpSel.innerHTML = `<option value="마감예상">미지정 (마감예상)</option>` + existingGroups.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');

      const dateInp = document.getElementById('inputForecastDate'), manwonInp = document.getElementById('inputForecastManwon'), memoInp = document.getElementById('inputForecastMemo'), clientInp = document.getElementById('inputForecastClient'), qtyInp = document.getElementById('inputForecastQty');
      const titleEl = document.getElementById('forecastFormModeTitle'), cancelBtn = document.getElementById('btnCancelEditForecast'), submitBtn = document.getElementById('btnSubmitForecast');

      if (editId) {
        const target = STATE.forecastItems.find(f => f.id === editId);
        if (target) {
          titleEl.textContent = '마감 예상매출 항목 수정'; cancelBtn.classList.remove('hidden');
          submitBtn.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i><span>수정 저장</span>`;
          dateInp.value = target.date; manwonInp.value = Math.round((Number(target.netSales) || 0) / 10000);
          memoInp.value = target.memo || ''; clientInp.value = target.unifiedClient || '';
          grpSel.value = [...grpSel.options].some(o => o.value === target.group) ? target.group : '마감예상';
          qtyInp.value = target.qty || '';
        }
      } else {
        titleEl.textContent = '새 마감 예상매출 등록'; cancelBtn.classList.add('hidden');
        submitBtn.innerHTML = `<i data-lucide="plus" class="w-4 h-4"></i><span>예상매출 반영하기</span>`;
        dateInp.value = STATE.latestShipDate || new Date().toISOString().slice(0, 10);
        manwonInp.value = ''; memoInp.value = ''; clientInp.value = ''; grpSel.value = '마감예상'; qtyInp.value = '';
      }
      renderForecastModalList();
      const modal = document.getElementById('modalSettingsForecast');
      modal.classList.remove('hidden'); refreshIcons(modal);
    }

    