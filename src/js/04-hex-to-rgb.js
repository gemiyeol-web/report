function hexToRgb(hex) {
      const m = String(hex || '').trim().match(/^#?([0-9a-f]{6})$/i);
      if (!m) return { r: 100, g: 116, b: 139 };
      const num = parseInt(m[1], 16);
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }
    const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(Number(v) || 0))).toString(16).padStart(2, '0')).join('');
    const formatRgbString = (hex) => { const { r, g, b } = hexToRgb(hex); return `${r}, ${g}, ${b}`; };

    function parseColorInput(input) {
      const s = String(input || '').trim();
      const hm = s.match(/^#?([0-9a-f]{6})$/i);
      if (hm) return '#' + hm[1].toLowerCase();
      const sm = s.match(/^#?([0-9a-f]{3})$/i);
      if (sm) { const [a, b, c] = sm[1].toLowerCase().split(''); return `#${a}${a}${b}${b}${c}${c}`; }
      const rm = s.match(/^(?:rgb\s*\(\s*)?(\d{1,3})\s*[,/\s]\s*(\d{1,3})\s*[,/\s]\s*(\d{1,3})\s*\)?$/i);
      if (rm && +rm[1] <= 255 && +rm[2] <= 255 && +rm[3] <= 255) return rgbToHex(rm[1], rm[2], rm[3]);
      return null;
    }

    const getChannelColor = (ch) => STATE.channelColors[ch] || DEFAULT_CHANNEL_COLORS[ch] || '#64748b';
    function getProductGroupColor(groupName) {
      if (STATE.groupColors && STATE.groupColors[groupName]) return STATE.groupColors[groupName];
      if (DEFAULT_GROUP_COLORS[groupName]) return DEFAULT_GROUP_COLORS[groupName];
      const names = getTargetGroupNames();
      const idx = names.indexOf(groupName);
      if (idx >= 0) return GROUP_DISTINCT_COLORS[idx % GROUP_DISTINCT_COLORS.length];
      let hash = 0;
      for (let i = 0; i < String(groupName || '').length; i++) hash = (hash * 31 + groupName.charCodeAt(i)) >>> 0;
      return GROUP_DISTINCT_COLORS[hash % GROUP_DISTINCT_COLORS.length];
    }
    function renderChannelBadgeHtml(ch, fixedWidth = true) {
      const hex = getChannelColor(ch), { r, g, b } = hexToRgb(hex);
      const sizeCls = fixedWidth ? 'w-[78px] justify-center px-1.5' : 'px-2';
      return `<span title="${escapeHtml(ch)}" class="inline-flex items-center gap-1 whitespace-nowrap ${sizeCls} py-0.5 rounded-full text-[11px] font-bold border overflow-hidden" style="background-color:rgba(${r},${g},${b},0.12);color:${hex};border-color:rgba(${r},${g},${b},0.35);"><span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color:${hex};"></span><span class="truncate">${escapeHtml(ch)}</span></span>`;
    }

    function colorDistance(hexA, hexB) {
      const a = hexToRgb(hexA), b = hexToRgb(hexB);
      return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
    }

    function pickDistinctRandomColor(existingHexList = []) {
      const usedSet = new Set(existingHexList.map(h => String(h || '').toLowerCase()));
      const unused = CHANNEL_PALETTE_PRESETS.filter(p => !usedSet.has(p.toLowerCase()));
      if (unused.length) {
        if (!existingHexList.length) return unused[0];
        return unused.reduce((best, cand) => Math.min(...existingHexList.map(ex => colorDistance(cand, ex))) > Math.min(...existingHexList.map(ex => colorDistance(best, ex))) ? cand : best, unused[0]);
      }
      let bestHex = '#0891b2', bestDist = -1;
      for (let i = 0; i < 36; i++) {
        const hue = Math.round((i * 137.5 + Math.random() * 25) % 360);
        const c = 0.72 * (1 - Math.abs(2 * 0.44 - 1)), x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = 0.44 - c / 2;
        const [r1, g1, b1] = hue < 60 ? [c,x,0] : hue < 120 ? [x,c,0] : hue < 180 ? [0,c,x] : hue < 240 ? [0,x,c] : hue < 300 ? [x,0,c] : [c,0,x];
        const hex = rgbToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
        const minD = existingHexList.length ? Math.min(...existingHexList.map(ex => colorDistance(hex, ex))) : 999;
        if (minD > bestDist) { bestDist = minD; bestHex = hex; }
      }
      return bestHex;
    }

    function assignDistinctColorsToAllChannels() {
      const assigned = [];
      STATE.channels.forEach(ch => {
        const picked = ch === '기타' ? '#64748b' : pickDistinctRandomColor(assigned);
        STATE.channelColors[ch] = picked; assigned.push(picked);
      });
      saveChannelsToStorage();
    }

    function assignDistinctColorsToAllGroups() {
      const assigned = [];
      getTargetGroupNames().forEach(grp => {
        const picked = pickDistinctRandomColor(assigned);
        STATE.groupColors[grp] = picked;
        assigned.push(picked);
      });
      saveGroupColorsToStorage();
    }

    function resolveUnifiedClientChannel(unified) {
      const u = String(unified || '').trim();
      if (!u) return '기타';
      for (const r of STATE.aliasRules) {
        if (String(r.unified || '').trim() === u) return STATE.channels.includes(r.channel) ? r.channel : '기타';
      }
      return '기타';
    }

    function computeClientInfoRaw(rawClient) {
      const raw = String(rawClient || '').trim();
      if (!raw || raw === '(미지정)') return { unified: '(미지정)', channel: '기타', matched: true };
      if (raw.startsWith('__FC_UNI__:')) {
        const uName = raw.slice('__FC_UNI__:'.length) || '마감 예상매출';
        return { unified: uName, channel: resolveUnifiedClientChannel(uName), matched: true };
      }
      if (raw === '마감 예상매출') return { unified: '마감 예상매출', channel: '기타', matched: true };
      let bestWildcard = null;
      for (const rule of STATE.aliasRules) {
        const p = String(rule.raw || '').trim();
        if (!p) continue;
        if (!p.endsWith('*')) {
          if (raw === p) return { unified: rule.unified, channel: STATE.channels.includes(rule.channel) ? rule.channel : '기타', matched: true };
        } else {
          const prefix = p.slice(0, -1);
          if (raw.startsWith(prefix) && (!bestWildcard || prefix.length > bestWildcard.prefixLen)) {
            bestWildcard = { rule, prefixLen: prefix.length };
          }
        }
      }
      if (bestWildcard) {
        const rule = bestWildcard.rule;
        return { unified: rule.unified, channel: STATE.channels.includes(rule.channel) ? rule.channel : '기타', matched: true };
      }
      return { unified: raw, channel: '기타', matched: false };
    }

    function resolveClientInfo(rawClient) {
      const key = String(rawClient || '');
      let hit = CLIENT_INFO_CACHE.get(key);
      if (!hit) { hit = computeClientInfoRaw(key); CLIENT_INFO_CACHE.set(key, hit); }
      return hit;
    }
    const resolveUnifiedClient = (rawClient) => resolveClientInfo(rawClient).unified;

    /* 거래처 매핑 사전 계산: 업로드/규칙 변경 시 단 1회 실행하여 집계 루프의 문자열 매칭 제거 */
    function precomputeClientMappings() {
      CLIENT_INFO_CACHE.clear();
      for (const r of STATE.allRows) {
        const info = resolveClientInfo(r.rawClient);
        r._unified = info.unified;
        r._channel = info.channel;
        r._matched = info.matched;
      }
      STATE.dataRev++;
      FILTER_CACHE.key = '';
      COMBINED_ROWS_CACHE.key = '';
    }

    function rebuildUniqueRawClientsCache() {
      const map = new Map();
      for (const r of STATE.allRows) {
        const raw = String(r.rawClient || '').trim();
        if (raw && raw !== '(미지정)') map.set(raw, (map.get(raw) || 0) + 1);
      }
      STATE.uniqueRawClientsCache = [...map.entries()].map(([raw, count]) => ({ raw, count })).sort((a, b) => b.count - a.count);
    }

    function getPatternMatchCount(pattern) {
      const p = String(pattern || '').trim();
      if (!p || !STATE.uniqueRawClientsCache.length) return 0;
      let sum = 0;
      for (const it of STATE.uniqueRawClientsCache) {
        if (p.endsWith('*') ? it.raw.startsWith(p.slice(0, -1)) : it.raw === p) sum += it.count;
      }
      return sum;
    }

    function renderYoyBadgeHtml(currVal, prevVal, isComparable, invertGood = false) {
      if (!isComparable) return '<span class="text-slate-400">-</span>';
      if (prevVal === 0 && currVal === 0) return '<span class="text-slate-400">0.0%</span>';
      if (prevVal === 0 && currVal > 0) return '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">NEW</span>';
      const pct = ((currVal - prevVal) / Math.abs(prevVal)) * 100;
      const good = invertGood ? pct <= 0 : pct >= 0;
      return `<span class="font-semibold ${good ? 'text-emerald-600' : 'text-rose-600'}">${pct > 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
    }

    function handleTopClientLegendClick(e, item, legend) {
      const idx = item.datasetIndex, chart = legend.chart, ds = chart.data.datasets[idx];
      if (!ds) return;
      const vis = chart.isDatasetVisible(idx);
      vis ? chart.hide(idx) : chart.show(idx);
      item.hidden = vis;
      if (ds.seriesKey in STATE.topClientVisibility) STATE.topClientVisibility[ds.seriesKey] = !vis;
    }

    function buildNetFocusedTrendDatasets(ts, prevYear, isYoyActive, vis = STATE.seriesVisibility, barCap = 38) {
      const ds = [];
      if (isYoyActive && ts.prevNet.length > 0) {
        ds.push({ type: 'bar', seriesKey: 'prevNet', label: `전년(${prevYear}) 순매출`, data: ts.prevNet, backgroundColor: 'rgba(129,140,248,0.75)', borderRadius: 4, maxBarThickness: barCap, hidden: !vis.prevNet, order: 2, yAxisID: 'y' });
      }
      ds.push({ type: 'bar', seriesKey: 'currNet', label: '당기 순매출', data: ts.net, yoyPrevData: isYoyActive ? ts.prevNet : null, backgroundColor: 'rgba(37,99,235,0.9)', borderRadius: 4, maxBarThickness: barCap, hidden: !vis.currNet, order: 3, yAxisID: 'y' });
      if (Array.isArray(ts.normQty)) {
        ds.push({
          type: 'line', seriesKey: 'normQty', label: '출고수량(개)', data: ts.normQty,
          retQtyData: ts.retQty || [], netQtyData: ts.netQty || [],
          borderColor: '#0d9488', backgroundColor: '#ffffff', pointBackgroundColor: '#0d9488', pointBorderColor: '#ffffff', pointBorderWidth: 2,
          borderWidth: 2.5, tension: 0.25, pointRadius: 4.5, pointHoverRadius: 6, hidden: !vis.normQty, order: 0, yAxisID: 'y1'
        });
      }
      ds.push(
        { type: 'line', seriesKey: 'grossSales', label: '총출고매출', data: ts.gross, borderColor: '#0284c7', backgroundColor: '#0284c7', borderWidth: 2, borderDash: [4,3], tension: 0.25, pointRadius: 3.5, hidden: !vis.grossSales, order: 1, yAxisID: 'y' },
        { type: 'bar', seriesKey: 'returnAmt', label: '반품액', data: ts.ret, backgroundColor: 'rgba(244,63,94,0.75)', borderRadius: 4, maxBarThickness: Math.round(barCap * 0.75), hidden: !vis.returnAmt, order: 4, yAxisID: 'y' }
      );
      return ds;
    }

    function renderHtmlLegendButtons(containerId, prevYear, isYoyActive, isRetMode = false) {
      const el = document.getElementById(containerId);
      if (!el) return;
      if (isRetMode) {
        el.innerHTML = `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"><span class="w-2.5 h-2.5 rounded-sm bg-blue-600/40 border border-blue-600"></span>당기 순매출</span><span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"><span class="w-2.5 h-0.5 bg-amber-600"></span>금액반품률(%)</span>`;
        return;
      }
      const items = [
        ...(isYoyActive ? [{ key: 'prevNet', label: `전년(${prevYear}) 순매출`, dot: 'bg-indigo-400', activeCls: 'bg-indigo-50 text-indigo-800 border-indigo-300 font-bold' }] : []),
        { key: 'currNet', label: '당기 순매출', dot: 'bg-blue-600', activeCls: 'bg-blue-50 text-blue-800 border-blue-300 font-bold' },
        { key: 'normQty', label: '출고수량(개)', dot: 'bg-teal-600', activeCls: 'bg-teal-50 text-teal-800 border-teal-300 font-bold' },
        { key: 'grossSales', label: '총출고매출', dot: 'bg-sky-600', activeCls: 'bg-sky-50 text-sky-800 border-sky-300 font-semibold' },
        { key: 'returnAmt', label: '반품액', dot: 'bg-rose-500', activeCls: 'bg-rose-50 text-rose-800 border-rose-300 font-semibold' }
      ];
      el.innerHTML = items.map(it => {
        const on = STATE.seriesVisibility[it.key];
        return `<button type="button" data-series-key="${it.key}" class="html-legend-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-all ${on ? it.activeCls : 'bg-white text-slate-400 border-slate-200 line-through'}"><span class="w-2.5 h-2.5 rounded-sm ${on ? it.dot : 'bg-slate-300'}"></span>${it.label}</button>`;
      }).join('');
    }

    /* ===== [SEC-03] ERP 엑셀 파싱, 품목그룹 정제, 이월 3종 태깅 ===== */
    