
    /* ===== [SEC-01] 기본 상수, 유통채널 프리셋, 거래처 별칭 프리셋 ===== */
    const STORAGE_KEY_ALIASES = 'jalnet_sales_analyzer_aliases_v4';
    const STORAGE_KEY_CHANNELS = 'jalnet_sales_analyzer_channels_v4';
    const STORAGE_KEY_CHANNEL_COLORS = 'jalnet_sales_analyzer_channel_colors_v4';
    const STORAGE_KEY_GOALS = 'jalnet_sales_analyzer_goals_v4';
    const STORAGE_KEY_TARGET_GROUPS = 'jalnet_sales_analyzer_target_groups_v4';
    const STORAGE_KEY_GROUP_COLORS = 'jalnet_sales_analyzer_group_colors_v4';
    const STORAGE_KEY_FORECASTS = 'jalnet_sales_analyzer_forecasts_v4';
    const IDB_NAME = 'JalnetSalesAnalyzerDB_v4';
    const IDB_STORE = 'salesRowsStore';
    const IDB_KEY = 'all_rows_v4';
    const HIGH_RETURN_THRESHOLD = 15.0;
    const ABC_A_WARN_RETURN_THRESHOLD = 10.0;
    const TABLE_PAGE_SIZE = 100;

    /* 기본 목표 품목그룹 프리셋 및 2026년 기본 목표 (VAT별도 · 원 단위) - 매출 비중이 가장 큰 보이러 우선 배치 */
    const DEFAULT_TARGET_GROUP_CONFIGS = [
      { id: 'tg_beurer', name: '보이러', rawGroups: ['보이러'], isFallback: false },
      { id: 'tg_bakery', name: '베이커리', rawGroups: ['베이커리', '로앤오일'], isFallback: false },
      { id: 'tg_worldcraft', name: '월드크래프트', rawGroups: ['월드크래프트'], isFallback: false },
      { id: 'tg_venta_etc', name: '벤타/보네이도/UVH', rawGroups: [], isFallback: true }
    ];
    const DEFAULT_GROUP_COLORS = {
      '보이러': '#2563eb',
      '베이커리': '#059669',
      '월드크래프트': '#d97706',
      '벤타/보네이도/UVH': '#7c3aed',
      '마감예상': '#0284c7'
    };
    const DEFAULT_2026_GROUP_GOALS = {
      '2026-01': { '베이커리': 100000000, '월드크래프트': 6000000,  '벤타/보네이도/UVH': 20000000,  '보이러': 250000000 },
      '2026-02': { '베이커리': 80000000,  '월드크래프트': 6000000,  '벤타/보네이도/UVH': 15000000,  '보이러': 80000000 },
      '2026-03': { '베이커리': 120000000, '월드크래프트': 6000000,  '벤타/보네이도/UVH': 10000000,  '보이러': 50000000 },
      '2026-04': { '베이커리': 100000000, '월드크래프트': 8000000,  '벤타/보네이도/UVH': 10000000,  '보이러': 30000000 },
      '2026-05': { '베이커리': 110000000, '월드크래프트': 8000000,  '벤타/보네이도/UVH': 10000000,  '보이러': 20000000 },
      '2026-06': { '베이커리': 80000000,  '월드크래프트': 8000000,  '벤타/보네이도/UVH': 10000000,  '보이러': 10000000 },
      '2026-07': { '베이커리': 100000000, '월드크래프트': 10000000, '벤타/보네이도/UVH': 10000000,  '보이러': 12500000 },
      '2026-08': { '베이커리': 100000000, '월드크래프트': 10000000, '벤타/보네이도/UVH': 10000000,  '보이러': 12500000 },
      '2026-09': { '베이커리': 100000000, '월드크래프트': 10000000, '벤타/보네이도/UVH': 15000000,  '보이러': 190000000 },
      '2026-10': { '베이커리': 110000000, '월드크래프트': 10000000, '벤타/보네이도/UVH': 174000000, '보이러': 670000000 },
      '2026-11': { '베이커리': 130000000, '월드크래프트': 10000000, '벤타/보네이도/UVH': 180000000, '보이러': 725000000 },
      '2026-12': { '베이커리': 130000000, '월드크래프트': 10000000, '벤타/보네이도/UVH': 174000000, '보이러': 550000000 }
    };

    const DEFAULT_CHANNELS = ['이커머스', '공동구매', '폐쇄몰', '특판', '기타'];
    const DEFAULT_CHANNEL_COLORS = {
      '이커머스': '#2563eb', '공동구매': '#059669', '폐쇄몰': '#7c3aed', '특판': '#d97706', '기타': '#64748b'
    };
    const CHANNEL_PALETTE_PRESETS = [
      '#2563eb', '#059669', '#7c3aed', '#d97706', '#dc2626', '#0891b2',
      '#db2777', '#4f46e5', '#65a30d', '#ea580c', '#0d9488', '#64748b'
    ];

    const DEFAULT_ALIAS_PRESETS = [
      { id: 'p1',  raw: '네이버(주)', unified: '네이버', channel: '이커머스' },
      { id: 'p2',  raw: '네이버(주)_보이러', unified: '네이버', channel: '이커머스' },
      { id: 'p3',  raw: '십일번가주식회사', unified: '11번가', channel: '이커머스' },
      { id: 'p4',  raw: '십일번가주식회사_보이러', unified: '11번가', channel: '이커머스' },
      { id: 'p5',  raw: '주식회사 폴가든리빙', unified: '폴가든', channel: '공동구매' },
      { id: 'p6',  raw: '폴가든(PolGarden)', unified: '폴가든', channel: '공동구매' },
      { id: 'p7',  raw: '주식회사 카카오*', unified: '카카오', channel: '공동구매' },
      { id: 'p8',  raw: '(주)이베이코리아-지마켓*', unified: '지마켓(이베이)', channel: '이커머스' },
      { id: 'p9',  raw: '(주)이베이코리아-옥션*', unified: '옥션(이베이)', channel: '이커머스' },
      { id: 'p10', raw: '쿠팡(주)', unified: '쿠팡', channel: '이커머스' },
      { id: 'p11', raw: '삼성카드주식회사', unified: '삼성카드', channel: '폐쇄몰' },
      { id: 'p12', raw: '에스케이엠앤서비스 주식회사', unified: 'SK엠앤서비스(베네피아)', channel: '폐쇄몰' },
      { id: 'p13', raw: '삼성웰스토리 (주)', unified: '삼성웰스토리', channel: '폐쇄몰' },
      { id: 'p14', raw: '삼성물산(주)패션부문', unified: '삼성물산', channel: '폐쇄몰' },
      { id: 'p15', raw: '주식회사 무신사(MUSINSA Co.,Ltd)', unified: '무신사', channel: '이커머스' },
      { id: 'p16', raw: '롯데쇼핑(주)e커머스사업본부', unified: '롯데쇼핑(롯데온)', channel: '이커머스' }
    ];

    const CHART_COLORS = ['#2563eb','#4f46e5','#059669','#d97706','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d','#475569'];
    const GROUP_DISTINCT_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#dc2626', '#4f46e5', '#475569'];

    /* ===== [SEC-02] 전역 상태(STATE), 지연 로더, 사전 캐시 & IndexedDB 저장소 ===== */
    const STATE = {
      allRows: [],
      dataRev: 0,
      latestShipDate: null,
      lastUpdatedAt: null,
      availableYears: [],
      selectedYear: 'ALL',
      selectedMonths: [],
      lastClickedMonth: null,
      selectedGlobalClients: [],
      selectedClientChannelFilter: 'ALL',
      compareYoy: false,
      showBarLabels: true,
      carryoverMode: 'EXCLUDE_ZERO',
      goalStrapUnit: 'quarter',
      goalGroupFilter: 'ALL',
      activeTab: 'dashboard',
      dirtyTabs: { dashboard: true, clients: true, products: true, settings: true },
      trendLineMode: 'net',
      timeGranularity: 'month',
      seriesVisibility: { currNet: true, prevNet: true, normQty: true, grossSales: false, returnAmt: false },
      topClientVisibility: { currNet: true, prevNet: true },
      channels: [...DEFAULT_CHANNELS],
      channelColors: { ...DEFAULT_CHANNEL_COLORS },
      editingChannelIdx: null,
      aliasRules: [],
      editingAliasIdx: null,
      aliasDirty: false,
      uniqueRawClientsCache: [],
      selectedUnmappedRaws: new Set(),
      targetGroupConfigs: JSON.parse(JSON.stringify(DEFAULT_TARGET_GROUP_CONFIGS)),
      groupColors: { ...DEFAULT_GROUP_COLORS },
      editingTargetGroupId: null,
      monthlyGoals: {},
      forecastItems: [],
      includeForecast: true,
      editingForecastId: null,
      selectedClientUnified: null,
      clientDetailMode: 'SINGLE',
      clientDetailDismissed: false,
      selectedClientRawAccount: 'ALL',
      selectedClientGroupFilter: 'ALL',
      cdShowAllProducts: false,
      crmActiveCategory: 'ALL',
      crmFilterProductCode: null,
      selectedGroup: 'ALL',
      selectedAbcFilter: 'ALL',
      highReturnOnly: false,
      newProductOnly: false,
      modalProductCode: null,
      expandedChartScope: null,
      pptClientGroupFilter: 'ALL',
      clientRenderLimit: TABLE_PAGE_SIZE,
      productRenderLimit: TABLE_PAGE_SIZE,
      clientSort: { key: 'netSales', dir: 'desc' },
      productSort: { key: 'netSales', dir: 'desc' },
      cdProductSort: { key: 'netSales', dir: 'desc' },
      cdReturnSort: { key: 'returnAmt', dir: 'desc' },
      pmClientSort: { key: 'netSales', dir: 'desc' },
      charts: {}
    };

    const CLIENT_INFO_CACHE = new Map();
    let FILTER_CACHE = { key: '', value: null };
    let COMBINED_ROWS_CACHE = { key: '', rows: [] };
    const LOADED_SCRIPTS = new Map();

    function ensureExternalScript(urls, globalCheck, timeoutMs = 10000) {
      if (globalCheck()) return Promise.resolve();
      const urlList = Array.isArray(urls) ? urls : [urls];
      const cacheKey = urlList.join('|');
      if (LOADED_SCRIPTS.has(cacheKey)) return LOADED_SCRIPTS.get(cacheKey);

      const loadSingle = (url) => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          s.onload = s.onerror = null;
          s.remove();
          reject(new Error(`시간 초과(${timeoutMs / 1000}초): ${url}`));
        }, timeoutMs);
        s.src = url;
        s.onload = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (globalCheck()) resolve();
          else { s.remove(); reject(new Error(`스크립트 초기화 확인 실패: ${url}`)); }
        };
        s.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          s.remove();
          reject(new Error(`로드 실패: ${url}`));
        };
        document.head.appendChild(s);
      });

      const p = (async () => {
        let lastErr = null;
        for (const url of urlList) {
          if (globalCheck()) return;
          try {
            await loadSingle(url);
            return;
          } catch (err) {
            lastErr = err;
            console.warn('[CDN 폴백 전환]', err.message);
          }
        }
        LOADED_SCRIPTS.delete(cacheKey);
        throw new Error(`모든 CDN 서버에서 라이브러리를 불러오지 못했습니다. 네트워크/방화벽을 확인해 주세요. (${lastErr?.message || ''})`);
      })();

      LOADED_SCRIPTS.set(cacheKey, p);
      return p;
    }
    function loadBundledOffice(name) {
      const bundled = document.getElementById('office-' + name);
      if (bundled) {
        const script = document.createElement('script');
        script.textContent = bundled.textContent;
        bundled.replaceWith(script);
      }
    }
    function ensureSheetJs() {
      if (typeof XLSX === 'undefined') loadBundledOffice('xlsx');
      if (typeof XLSX === 'undefined') throw new Error('엑셀 파서를 불러올 수 없습니다.');
    }
    async function ensureOfficeLibrary(name, urls, isReady) {
      if (isReady()) return;
      loadBundledOffice(name);
      if (!isReady()) await ensureExternalScript(urls, isReady);
    }
    const ensureExcelJs = () => ensureOfficeLibrary('exceljs', [
      'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',
      'https://unpkg.com/exceljs@4.4.0/dist/exceljs.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'
    ], () => typeof ExcelJS !== 'undefined');
    const ensurePptxGen = () => ensureOfficeLibrary('pptxgenjs', [
      'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
      'https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
      'https://fastly.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
    ], () => typeof PptxGenJS !== 'undefined');

    function refreshIcons() {
      if (!window.lucide) return;
      // 번들 버전은 root 옵션을 무시하므로 새 아이콘만 표시해 변환한다.
      const pending = document.querySelectorAll('i[data-lucide]');
      if (!pending.length) return;
      pending.forEach(i => i.setAttribute('data-pending-icon', i.dataset.lucide));
      lucide.createIcons({nameAttr:'data-pending-icon'});
      document.querySelectorAll('[data-pending-icon]').forEach(i => i.removeAttribute('data-pending-icon'));
    }

    