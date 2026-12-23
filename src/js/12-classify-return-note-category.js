function classifyReturnNoteCategory(note) {
      const n = String(note || '');
      if (/단순\s*변심/.test(n)) return '단순변심';
      if (/파손|불량|전원/.test(n)) return '파손/불량';
      if (/실수|오출고|오배송/.test(n)) return '주문실수/오출고';
      if (/이월|반출/.test(n)) return '이월/반출';
      return '기타사유';
    }

    function openClientReturnReasonModal(productCode = null, category = 'ALL') {
      const detail = getClientDetailFilteredData();
      if (!detail) return;
      STATE.crmFilterProductCode = productCode; STATE.crmActiveCategory = category;
      const allRets = detail.fC.filter(r => r.isReturn);
      const targetRets = productCode ? allRets.filter(r => r.code === productCode) : allRets;
      const badgeEl = document.getElementById('crmBadge'), titleEl = document.getElementById('crmTitle'), pillsEl = document.getElementById('crmCategoryPills'), bodyEl = document.getElementById('crmBodyContent');

      if (productCode) {
        const pName = targetRets[0]?.name || STATE.allRows.find(r => r.code === productCode)?.name || productCode;
        badgeEl.textContent = '품목별 반품 사유 상세'; titleEl.textContent = `${detail.label} › ${pName}`; pillsEl.innerHTML = '';
        bodyEl.innerHTML = !targetRets.length ? `<p class="py-8 text-center text-xs text-slate-400">해당 기간 반품 상세 내역이 없습니다.</p>`
          : targetRets.map(r => `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-2"><span class="font-mono text-slate-500">${r.date}</span><span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">${classifyReturnNoteCategory(r.note)}</span><span class="text-slate-500">${escapeHtml(r.rawClient)}</span></div><span class="font-bold text-rose-600 tabular-nums">${fmtNum(Math.abs(r.qty))}개 / ${fmtWon(Math.abs(r.supplyAmt))}</span></div><p class="text-slate-800 font-medium">${escapeHtml(r.note || '(비고 사유 없음)')}</p></div>`).join('');
      } else {
        badgeEl.textContent = '거래처 반품 사유별 제품 역추적';
        titleEl.textContent = `${detail.label} — 반품 사유별 제품 현황 (총 ${fmtNum(allRets.length)}건)`;
        const cats = ['ALL', '단순변심', '파손/불량', '주문실수/오출고', '이월/반출', '기타사유'];
        const counts = { ALL: allRets.length };
        allRets.forEach(r => { const c = classifyReturnNoteCategory(r.note); counts[c] = (counts[c] || 0) + 1; });
        pillsEl.innerHTML = cats.filter(c => c === 'ALL' || counts[c] > 0).map(c => `<button type="button" data-crm-cat="${c}" class="crm-cat-pill px-3 py-1 rounded-full text-xs border transition-all ${STATE.crmActiveCategory === c ? 'bg-rose-600 text-white border-rose-600 font-bold' : 'bg-white text-slate-700 border-slate-300 hover:bg-rose-50'}">${c === 'ALL' ? `전체 (${counts.ALL}건)` : `${c} (${counts[c]}건)`}</button>`).join('');

        const filteredRets = STATE.crmActiveCategory === 'ALL' ? allRets : allRets.filter(r => classifyReturnNoteCategory(r.note) === STATE.crmActiveCategory);
        const prodMap = new Map();
        filteredRets.forEach(r => {
          const it = prodMap.get(r.code) || { code: r.code, name: r.name, qty: 0, amt: 0, cnt: 0, notes: new Set() };
          it.qty += Math.abs(r.qty); it.amt += Math.abs(r.supplyAmt); it.cnt++; if (r.note) it.notes.add(r.note);
          prodMap.set(r.code, it);
        });
        const prodList = [...prodMap.values()].sort((a, b) => (b.amt - a.amt) || (b.qty - a.qty));
        bodyEl.innerHTML = !prodList.length ? `<p class="py-8 text-center text-xs text-slate-400">해당 사유의 반품 내역이 없습니다.</p>`
          : `<div class="overflow-x-auto border border-slate-200 rounded-xl"><table class="w-full text-xs text-left border-collapse"><thead class="bg-slate-50 text-slate-600 border-b border-slate-200"><tr><th class="py-2.5 px-3 font-semibold">품명</th><th class="py-2.5 px-2.5 font-semibold text-right">반품건수</th><th class="py-2.5 px-2.5 font-semibold text-right">반품수량</th><th class="py-2.5 px-2.5 font-semibold text-right">반품액</th><th class="py-2.5 px-3 font-semibold">주요 반품 비고</th></tr></thead><tbody class="divide-y divide-slate-100 tabular-nums">${prodList.map(p => `<tr class="hover:bg-rose-50/40"><td class="py-2 px-3 font-bold text-slate-800">${escapeHtml(p.name)}<div class="text-[10px] font-mono text-slate-400">${escapeHtml(p.code)}</div></td><td class="py-2 px-2.5 text-right">${fmtNum(p.cnt)}건</td><td class="py-2 px-2.5 text-right font-semibold text-rose-600">${fmtNum(p.qty)}개</td><td class="py-2 px-2.5 text-right text-rose-600">${fmtNum(p.amt)}원</td><td class="py-2 px-3 text-slate-600 max-w-xs truncate" title="${escapeHtml([...p.notes].join(' / '))}">${escapeHtml([...p.notes].slice(0, 2).join(' / ') || '-')}</td></tr>`).join('')}</tbody></table></div>`;
      }
      const modal = document.getElementById('clientReturnReasonModal');
      modal.classList.remove('hidden'); refreshIcons(modal);
    }

    async function exportCrmModalExcel() {
      const detail = getClientDetailFilteredData();
      if (!detail) return;
      await ensureExcelJs();
      const allRets = detail.fC.filter(r => r.isReturn);
      const targetRets = STATE.crmFilterProductCode ? allRets.filter(r => r.code === STATE.crmFilterProductCode) : (STATE.crmActiveCategory === 'ALL' ? allRets : allRets.filter(r => classifyReturnNoteCategory(r.note) === STATE.crmActiveCategory));
      const wb = new ExcelJS.Workbook(), periodLbl = formatActiveYmsLabel(detail.activeYms);
      addStyledWorksheet(wb, {
        sheetName: '반품사유_상세내역', title: `[${detail.label}] 반품 사유 분석 (${periodLbl})`,
        subtitle: `${STATE.crmFilterProductCode ? `품목: ${targetRets[0]?.name || STATE.crmFilterProductCode}` : `사유 구분: ${STATE.crmActiveCategory === 'ALL' ? '전체' : STATE.crmActiveCategory}`} · 기준일: ${STATE.latestShipDate || '-'} · 총 ${targetRets.length}건`,
        columns: [
          { key: 'date', header: '출고일자', align: 'center', minW: 13 }, { key: 'cat', header: '사유분류', align: 'center', minW: 14 },
          { key: 'rawClient', header: '원본거래처', minW: 20 }, { key: 'code', header: '품목코드', align: 'center', minW: 15 },
          { key: 'name', header: '품명', minW: 28 }, { key: 'retQty', header: '반품수량', type: 'int', roseText: true, minW: 11 },
          { key: 'retAmt', header: '반품공급가(VAT별도)', type: 'int', roseText: true, minW: 16 }, { key: 'note', header: '비고(원본사유)', minW: 34, maxW: 52 }
        ],
        rows: targetRets.map(r => ({ date: r.date, cat: classifyReturnNoteCategory(r.note), rawClient: r.rawClient, code: r.code, name: r.name, retQty: Math.abs(r.qty), retAmt: Math.round(Math.abs(r.supplyAmt)), note: r.note }))
      });
      await saveExcelWorkbook(wb, `잘넷_반품사유분석_${periodLbl.replace(/,\s*/g, '_')}.xlsx`);
    }

    /* ===== [SEC-08] 품목그룹별 상세 차트 및 제품별(ABC등급 · 분할 렌더링) 테이블 ===== */
    function renderAbcBadgeHtml(grade) {
      const styles = { A: 'bg-indigo-50 text-indigo-700 border-indigo-200', B: 'bg-sky-50 text-sky-700 border-sky-200', C: 'bg-slate-100 text-slate-600 border-slate-200' };
      return `<span class="inline-flex items-center justify-center whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-bold border ${styles[grade] || styles.C}">${grade}등급</span>`;
    }

    // The selection belongs to the open report, independent of the current search and table page.
    const pickedProducts = new Map();
    let listedProducts = [];
    const productNode = id => document.getElementById(id);
    function reportProducts(data, group = 'ALL') {
      if (!data.productIndex) {
        const abc = computeProductAbcMap(data.curr);
        const all = aggregateByProduct(data.curr, data.prev, data.isYoyActive, abc);
        data.productIndex = {abc, all, byCode:new Map(all.map(p => [String(p.code), p]))};
      }
      const index = data.productIndex;
      if (group === 'ALL') return index.all;
      if (index.group !== group) {
        const matches = r => r.group === group;
        index.subset = aggregateByProduct(data.curr.filter(matches), data.prev.filter(matches), data.isYoyActive, index.abc);
        index.group = group;
      }
      return index.subset;
    }
    function syncProductSelection() {
      const data = getFilteredDatasets();
      reportProducts(data);
      const totals = data.productIndex.byCode;
      const count = pickedProducts.size;
      let net = 0, qty = 0, refunds = 0, gross = 0, missing = 0;
      for (const code of pickedProducts.keys()) {
        const item = totals.get(code);
        if (!item) { missing++; continue; }
        net += item.netSales; qty += item.netQty; refunds += item.returnAmt; gross += item.grossSales;
      }
      const checks = productNode('productsTableBody').querySelectorAll('.sd-pick');
      for (const box of checks) {
        const chosen = pickedProducts.has(box.value);
        if (box.checked !== chosen) box.checked = chosen;
      }
      const matches = listedProducts.reduce((sum,p) => sum + Number(pickedProducts.has(String(p.code))), 0);
      const all = productNode('sd-pick-all');
      all.disabled = !listedProducts.length;
      all.checked = matches > 0 && matches === listedProducts.length;
      all.indeterminate = matches > 0 && !all.checked;
      all.title = '검색 결과 ' + listedProducts.length + '개 전체 선택 또는 해제 (더 보기 포함)';
      all.setAttribute('aria-label', all.title);
      productNode('sd-picked-count').textContent = count ? '선택 ' + fmtNum(count) + '개' : '제품 선택';
      productNode('sd-picked-summary').innerHTML = count
        ? `순매출 <strong>${fmtWon(net)}</strong>　순판매 <strong>${fmtNum(qty)}개</strong>　금액 반품률 <strong>${(gross > 0 ? refunds/gross*100 : 0).toFixed(2)}%</strong>` +
          (matches < count ? ' · 목록 밖 ' + (count-matches) + '개 포함' : '') + (missing ? ' · 당기 실적 없음 ' + missing + '개' : '')
        : '제품을 체크해 합산하세요. 검색어를 바꿔도 선택이 유지됩니다.';
      productNode('sd-analyze').disabled = count === missing;
      productNode('sd-clear').hidden = !count;
      const review = productNode('sd-review'), list = productNode('sd-pick-list');
      review.hidden = !count;
      if (!count) review.setAttribute('aria-expanded','false');
      list.hidden = review.getAttribute('aria-expanded') !== 'true';
      list.replaceChildren();
      if (!list.hidden) {
        for (const [code,name] of pickedProducts) {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.removeProduct = code;
          button.textContent = name + ' · ' + code + ' ×';
          button.setAttribute('aria-label', name + ' ' + code + ' 선택 해제');
          list.append(button);
        }
      }
    }
    