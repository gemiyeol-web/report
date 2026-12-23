async function loadDemoSampleData() {
      const sampleClients = [
        { raw: '쿠팡(주)', rawGroup: '보이러', code: '0-BWE-30107', name: '보이러전기요BKU-60-GP', price: 90000 },
        { raw: '네이버(주)', rawGroup: '베이커리', code: '2-STB-101', name: '베이커리 아티장 오븐', price: 145000 },
        { raw: '주식회사 카카오*', rawGroup: '로앤오일', code: '3-LOA-204', name: '로앤오일 아로마 디퓨저', price: 42000 },
        { raw: '삼성카드주식회사', rawGroup: '벤타 상품', code: '1-VEN-524', name: '벤타컴포트플러스LW-45W', price: 540000 },
        { raw: '주식회사 폴가든리빙', rawGroup: 'UVH', code: '5-UVH-115', name: 'UVH 살균 건조기 프로', price: 79000 },
        { raw: '십일번가주식회사', rawGroup: '월드크래프트', code: '6-WLC-218', name: '월드크래프트 우드 키트', price: 35000 }
      ];
      const rows = []; let seq = 1;
      for (const yr of ['2025', '2026']) {
        const maxMo = yr === '2025' ? 12 : 11;
        for (let m = 1; m <= maxMo; m++) {
          const mm = String(m).padStart(2, '0'), ym = `${yr}-${mm}`;
          sampleClients.forEach((sc, idx) => {
            const qty = Math.round((45 + ((m * 7 + idx * 11) % 55)) * (yr === '2026' ? 1.18 : 1.0));
            const day = String(Math.min(28, 3 + idx * 4 + (m % 5))).padStart(2, '0'), supplyAmt = qty * sc.price;
            rows.push({ date: `${ym}-${day}`, ym, year: yr, mm, day, rawGroup: sc.rawGroup, group: normalizeGroupName(sc.rawGroup), outNo: `${yr}${mm}${String(seq++).padStart(4, '0')}`, rawClient: sc.raw, code: sc.code, name: sc.name, deliveryType: '정상', isReturn: false, qty, unitPrice: sc.price, supplyAmt, vatAmt: Math.round(supplyAmt * 1.1), note: '', carryType: 'NORMAL' });
            if ((m + idx) % 3 === 0) {
              const rQty = Math.max(1, Math.round(qty * (idx === 0 ? 0.13 : 0.04))), rAmt = rQty * sc.price;
              rows.push({ date: `${ym}-${day}`, ym, year: yr, mm, day, rawGroup: sc.rawGroup, group: normalizeGroupName(sc.rawGroup), outNo: `${yr}${mm}${String(seq++).padStart(4, '0')}`, rawClient: sc.raw, code: sc.code, name: sc.name, deliveryType: '반품', isReturn: true, qty: -rQty, unitPrice: sc.price, supplyAmt: -rAmt, vatAmt: -Math.round(rAmt * 1.1), note: idx === 0 ? '단순변심 반품입고' : '박스파손 교환반품', carryType: 'NORMAL' });
            }
          });
        }
      }
      Object.entries(DEFAULT_2026_GROUP_GOALS).forEach(([ym, obj]) => { STATE.monthlyGoals[ym] = { ...obj }; });
      localStorage.setItem(STORAGE_KEY_GOALS, JSON.stringify(STATE.monthlyGoals));

      pickedProducts.clear();
      STATE.allRows = rows; STATE.latestShipDate = computeLatestShipDate(rows); STATE.lastUpdatedAt = formatNowTimestamp(); STATE.compareYoy = true;
      precomputeClientMappings(); rebuildUniqueRawClientsCache();
      await saveStateToIndexedDB(STATE.allRows, { latestShipDate: STATE.latestShipDate, lastUpdatedAt: STATE.lastUpdatedAt });
      syncYearsState('2026'); refreshAllViews();
      showToast('샘플 ERP 데이터(2025~2026년)와 2026년 품목그룹별 월별 목표 매출이 로드되었습니다.', 'success');
    }
  