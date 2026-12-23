function openSalesDB() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
          if (!e.target.result.objectStoreNames.contains(IDB_STORE)) e.target.result.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async function saveStateToIndexedDB(rows, meta) {
      try {
        const db = await openSalesDB();
        return new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put({ rows, meta }, IDB_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch (e) { console.error(e); }
    }

    async function loadStateFromIndexedDB() {
      try {
        const db = await openSalesDB();
        return new Promise((resolve) => {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
          req.onsuccess = () => {
            const res = req.result;
            if (Array.isArray(res)) resolve({ rows: res, meta: {} });
            else if (res && Array.isArray(res.rows)) resolve(res);
            else resolve({ rows: [], meta: {} });
          };
          req.onerror = () => resolve({ rows: [], meta: {} });
        });
      } catch { return { rows: [], meta: {} }; }
    }

    function computeLatestShipDate(rows) {
      if (!rows || !rows.length) return null;
      let maxD = '';
      for (const r of rows) { if (r.date && r.date > maxD) maxD = r.date; }
      return maxD || null;
    }

    function formatNowTimestamp() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    }

    const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR');
    const fmtWon = (n) => `${Math.round(Number(n) || 0).toLocaleString('ko-KR')}원`;
    const fmtPct = (n) => `${(Number(n) || 0).toFixed(2)}%`;
    function fmtManWon(n) {
      const val = Number(n) || 0;
      if (Math.abs(val) >= 100000000) return `${(val / 100000000).toFixed(2)}억`;
      if (Math.abs(val) >= 10000) return `${Math.round(val / 10000).toLocaleString('ko-KR')}만`;
      return fmtNum(val);
    }

    function showToast(message,type){
 const raw=String(message??'').trim()
 if(!raw||!document.body)return
 const kind=({danger:'error',error:'error',warn:'warning',warning:'warning',success:'success'})[type]||
 (/^(❌|🚫)|실패|오류|하지 못했/.test(raw)?'error':/^⚠|없습니다|해 주세요|해주세요/.test(raw)?'warning':/^✅|완료|되었습니다|했습니다|복사됨/.test(raw)?'success':'info')
 const msg=raw.replace(/^(?:✅|❌|⚠|ℹ|🚫|✔|📋|📂|💾|🎉|⏳|🔄|📥|📤|📝|📁|❗)\uFE0F?\s*/u,'')||raw
 let host=document.getElementById('zd-notices')
 if(!host?.shadowRoot){
  host?.remove()
  host=document.createElement('div')
  host.id='zd-notices'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
   :host{all:initial!important;position:fixed!important;inset:auto 0 var(--notice-bottom,20px)!important;margin:auto!important;width:min(460px,calc(100vw - 32px))!important;height:auto!important;overflow:visible!important;pointer-events:none!important;z-index:2147483647!important;display:grid!important;gap:8px!important;justify-items:center!important;font:600 14px/1.5 Pretendard,"Malgun Gothic",sans-serif!important}
   .note{display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;min-width:0;padding:11px 18px 11px 12px;border-radius:23px;background:linear-gradient(145deg,#fffffff2,#eff7ffce);border:1px solid #ffffffef;box-shadow:inset 0 1px 1px #fff9,0 6px 22px #122b5326,0 1px 4px #162f5715;backdrop-filter:blur(22px) saturate(155%);color:#172941;--tone:#245fcc;animation:appear .23s cubic-bezier(.2,.8,.25,1) both}
   .success{--tone:#07805d}.warning{--tone:#aa5900}.error{--tone:#c82d49}
   :host([data-night]) .note{background:linear-gradient(145deg,#273b55ef,#111e32df);border-color:#dceaff45;box-shadow:inset 0 1px 1px #fff2,0 6px 24px #0004;color:#f5faff;--tone:#8ebaff}
   :host([data-night]) .success{--tone:#63e3b4}:host([data-night]) .warning{--tone:#ffcd76}:host([data-night]) .error{--tone:#ff95a6}
   svg{flex:none;width:18px;height:18px;padding:4px;color:var(--tone);background:color-mix(in srgb,currentColor 12%,transparent);border-radius:50%}
   span{min-width:0;overflow-wrap:anywhere;word-break:keep-all;white-space:pre-line;max-height:22vh;overflow:auto;pointer-events:auto;user-select:text}
   .out{animation:appear .16s ease-in reverse both}
   @keyframes appear{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
   @media(prefers-reduced-motion:reduce){.note{animation:none}}
  </style>`
  document.body.append(host)
  const place=()=>{
   const html=document.documentElement,bar=document.getElementById('zalnet-utility-footer')
   const h=bar?.offsetHeight?Math.max(0,innerHeight-bar.getBoundingClientRect().top):parseFloat(getComputedStyle(html).paddingBottom)||0
   host.style.setProperty('--notice-bottom',h+20+'px')
   host.toggleAttribute('data-night',!!document.querySelector('html:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"]),body:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"])'))
  }
  const ro=new ResizeObserver(place),mo=new MutationObserver(place)
  ro.observe(document.documentElement)
  const footer=document.getElementById('zalnet-utility-footer')
  if(footer)ro.observe(footer)
  for(const el of [document.documentElement,document.body])mo.observe(el,{attributes:true,attributeFilter:['class','data-theme']})
  window.addEventListener('resize',place)
  host.dispose=()=>{ro.disconnect();mo.disconnect();window.removeEventListener('resize',place);host.remove()}
  place()
 }
 const root=host.shadowRoot
 if(host.showPopover){
  host.popover='manual'
  if(host.matches(':popover-open'))host.hidePopover()
  host.showPopover()
 }
 const note=document.createElement('div')
 note.className='note '+kind
 note.setAttribute('role',kind==='error'?'alert':'status')
 const path={success:'M5 12l5 5L20 7',warning:'M12 7v6m0 4v.1',info:'M12 11v6m0-10v.1',error:'M7 7l10 10M7 17 17 7'}[kind]
 note.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span></span>`
 note.lastChild.textContent=msg
 for(const old of root.querySelectorAll('.note'))if(old.textContent===msg)old.remove()
 root.append(note)
 while(root.childElementCount>4||root.childElementCount>2&&host.offsetHeight>innerHeight*.55)root.children[1].remove()
 let timer
 const start=()=>{timer=setTimeout(()=>{
   note.classList.add('out')
   setTimeout(()=>{note.remove();if(!root.querySelector('.note'))host.dispose()},170)
 },Math.min(12000,Math.max(kind==='error'?5000:3200,msg.length*75)))}
 note.onmouseenter=()=>clearTimeout(timer)
 note.onmouseleave=start
 start()
}


    function showConfirmModal(msg) {
      return new Promise((resolve) => {
        const modal = document.getElementById('customConfirmModal');
        const okBtn = document.getElementById('btnCustomConfirmOk');
        const cancelBtn = document.getElementById('btnCustomConfirmCancel');
        document.getElementById('customConfirmMessage').textContent = msg;
        modal.classList.remove('hidden');
        refreshIcons(modal);
        const cleanup = (res) => { modal.classList.add('hidden'); okBtn.removeEventListener('click', onOk); cancelBtn.removeEventListener('click', onCancel); resolve(res); };
        const onOk = () => cleanup(true), onCancel = () => cleanup(false);
        okBtn.addEventListener('click', onOk); cancelBtn.addEventListener('click', onCancel);
      });
    }

    /* Chart.js 플러그인: YoY 2단 X축 라벨, 꺾은선 X좌표 정렬, 막대 금액·출고수량 라벨 */
    const yoyBarAxisLabelPlugin = {
      id: 'yoyBarAxisLabelPlugin',
      afterDatasetsDraw(chart) {
        const opt = chart.options?.plugins?.yoyDualAxisLabels;
        if (!opt?.enabled) return;
        const scale = opt.scale || 1, currYrShort = String(opt.currYear || '').slice(-2), prevYrShort = String(opt.prevYear || '').slice(-2), gran = opt.granularity || 'month';
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const targetDatasets = [];
        chart.data.datasets.forEach((ds, idx) => {
          if ((ds.type || chart.config.type) === 'bar' && chart.isDatasetVisible(idx) && (ds.seriesKey === 'prevNet' || ds.seriesKey === 'currNet')) targetDatasets.push({ ds, meta: chart.getDatasetMeta(idx) });
        });
        if (!targetDatasets.length) return;
        const labelCount = chart.data.labels?.length || 1;
        const perBarWidth = ((chartArea.right - chartArea.left) / Math.max(1, labelCount)) / scale / targetDatasets.length;
        const step = perBarWidth < 26 ? Math.ceil(26 / Math.max(8, perBarWidth)) : 1;

        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        targetDatasets.forEach(({ ds, meta }) => {
          const isPrev = ds.seriesKey === 'prevNet', yrShort = isPrev ? prevYrShort : currYrShort;
          ctx.fillStyle = isPrev ? '#4f46e5' : '#1d4ed8';
          meta.data.forEach((bar, idx) => {
            if (step > 1 && idx % step !== 0 && idx !== labelCount - 1) return;
            const rawLbl = String(chart.data.labels[idx] || '');
            let l1 = '', l2 = '';
            if (gran === 'month') {
              const mmNum = Number(rawLbl.slice(5, 7)), mmPad = rawLbl.slice(5, 7);
              if (perBarWidth >= 56) l1 = `${yrShort}년 ${mmNum}월`;
              else if (perBarWidth >= 36) l1 = `${yrShort}.${mmPad}`;
              else { l1 = `${yrShort}년`; l2 = `${mmNum}월`; }
            } else {
              if (perBarWidth >= 48) l1 = `${yrShort}.${rawLbl}`;
              else { l1 = `${yrShort}년`; l2 = rawLbl; }
            }
            const fs = Math.round((perBarWidth >= 36 ? 10 : 8.5) * scale);
            ctx.font = `700 ${fs}px Pretendard, sans-serif`;
            const baseY = chartArea.bottom + 5 * scale;
            ctx.fillText(l1, bar.x, baseY);
            if (l2) ctx.fillText(l2, bar.x, baseY + fs + 1.5 * scale);
          });
        });
        ctx.restore();
      }
    };

    const alignLineToCurrBarPlugin = {
      id: 'alignLineToCurrBarPlugin',
      beforeDatasetsDraw(chart) {
        let currMeta = null;
        chart.data.datasets.forEach((ds, idx) => { if (ds.seriesKey === 'currNet' && chart.isDatasetVisible(idx)) currMeta = chart.getDatasetMeta(idx); });
        if (!currMeta?.data?.length) return;
        chart.data.datasets.forEach((ds, idx) => {
          if ((ds.seriesKey === 'grossSales' || ds.seriesKey === 'normQty') && chart.isDatasetVisible(idx)) {
            const lineMeta = chart.getDatasetMeta(idx);
            if (!lineMeta?.data?.length) return;
            lineMeta.data.forEach((pt, i) => { if (currMeta.data[i]) pt.x = currMeta.data[i].x; });
            if (lineMeta.dataset?.updateControlPoints) lineMeta.dataset.updateControlPoints(chart.chartArea, 'x');
          }
        });
      }
    };

    const barValueLabelPlugin = {
      id: 'barValueLabelPlugin',
      afterDatasetsDraw(chart) {
        const opt = chart.options?.plugins?.barValueLabel || {};
        if (!(opt.enabled !== undefined ? opt.enabled : STATE.showBarLabels)) return;
        const scale = opt.scale || 1, isHoriz = chart.options?.indexAxis === 'y', { ctx, chartArea } = chart;
        ctx.save();
        let currBarMeta = null, currBarHasYoy = false;

        chart.data.datasets.forEach((ds, dsIdx) => {
          if ((ds.type || chart.config.type) !== 'bar' || !chart.isDatasetVisible(dsIdx)) return;
          const meta = chart.getDatasetMeta(dsIdx);
          if (!meta?.data) return;
          const color = ds.seriesKey === 'prevNet' ? '#4338ca' : (ds.seriesKey === 'returnAmt' ? '#be123c' : (String(ds.backgroundColor || '').includes('059669') ? '#065f46' : '#1e3a8a'));
          const hasYoy = ds.seriesKey === 'currNet' && Array.isArray(ds.yoyPrevData) && ds.yoyPrevData.length > 0;
          if (ds.seriesKey === 'currNet') { currBarMeta = meta; currBarHasYoy = hasYoy; }

          meta.data.forEach((bar, idx) => {
            const val = Number(ds.data[idx]) || 0;
            if (val === 0) return;
            if (chart.canvas?.id && !isHoriz && chartArea && ds.data.length>1) {
              const spacing=chartArea.width/ds.data.length;
              const twins=chart.data.datasets.some((s,i)=>s.seriesKey==='prevNet' && chart.isDatasetVisible(i));
              const limit=twins?74:45;
              if(spacing<limit && ds.seriesKey==='prevNet')return;
              if(spacing<46 && idx%Math.ceil(46/spacing))return;
            }
            const amtTxt = fmtManWon(val);
            let yoyTxt = '', yoyCol = '#059669';
            if (hasYoy) {
              const pVal = Number(ds.yoyPrevData[idx]) || 0;
              if (pVal === 0 && val > 0) { yoyTxt = 'NEW'; yoyCol = '#b45309'; }
              else if (pVal !== 0) {
                const pct = ((val - pVal) / Math.abs(pVal)) * 100;
                yoyTxt = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
                yoyCol = pct >= 0 ? '#059669' : '#e11d48';
              }
            }
            if (isHoriz) {
              ctx.font = `700 ${Math.round(10 * scale)}px Pretendard, sans-serif`;
              ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
              ctx.fillText(amtTxt, bar.x + 5 * scale, bar.y);
              if (yoyTxt) {
                const w = ctx.measureText(amtTxt).width;
                ctx.font = `800 ${Math.round(9.5 * scale)}px Pretendard, sans-serif`;
                ctx.fillStyle = yoyCol; ctx.fillText(`(${yoyTxt})`, bar.x + 5 * scale + w + 4 * scale, bar.y);
              }
            } else {
              ctx.textAlign = 'center';
              if (val >= 0) {
                ctx.textBaseline = 'bottom';
                ctx.font = `700 ${Math.round(10 * scale)}px Pretendard, sans-serif`;
                ctx.fillStyle = color; ctx.fillText(amtTxt, bar.x, bar.y - 3 * scale);
                if (yoyTxt) {
                  ctx.font = `800 ${Math.round(9.5 * scale)}px Pretendard, sans-serif`;
                  ctx.fillStyle = yoyCol; ctx.fillText(yoyTxt, bar.x, bar.y - 15 * scale);
                }
              } else {
                ctx.textBaseline = 'top';
                ctx.font = `700 ${Math.round(10 * scale)}px Pretendard, sans-serif`;
                ctx.fillStyle = color; ctx.fillText(amtTxt, bar.x, bar.y + 4 * scale);
              }
            }
          });
        });

        if (!isHoriz && chartArea) {
          chart.data.datasets.forEach((ds, dsIdx) => {
            if (ds.seriesKey !== 'normQty' || !chart.isDatasetVisible(dsIdx)) return;
            if(chart.canvas?.id && currBarMeta)return;
            const lineMeta = chart.getDatasetMeta(dsIdx);
            if (!lineMeta?.data?.length) return;
            const totalPts = lineMeta.data.length, step = totalPts > 16 ? Math.ceil(totalPts / 15) : 1;
            ctx.font = `700 ${Math.round(9.5 * scale)}px Pretendard, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

            lineMeta.data.forEach((pt, idx) => {
              if (step > 1 && idx % step !== 0 && idx !== totalPts - 1) return;
              const val = Number(ds.data[idx]) || 0;
              if (val === 0) return;
              const labelTxt = `${fmtNum(val)}개`;
              const pillW = ctx.measureText(labelTxt).width + 10 * scale, pillH = 15 * scale, halfH = pillH / 2;
              let pillY = pt.y - 14 * scale;
              const currBar = currBarMeta?.data?.[idx];
              const barTop = currBar ? (currBar.y - (currBarHasYoy ? 27 : 15) * scale) : Infinity;
              const barBottom = currBar ? (currBar.y - 2 * scale) : -Infinity;

              if (pillY - halfH < chartArea.top + 2 * scale) pillY = pt.y + 14 * scale;
              else if (currBar && pillY + halfH > barTop && pillY - halfH < barBottom) {
                const belowY = pt.y + 14 * scale;
                const belowFits = (belowY + halfH <= chartArea.bottom - 2 * scale) && (belowY - halfH > barBottom || belowY + halfH < barTop);
                pillY = belowFits ? belowY : Math.max(chartArea.top + halfH + 2 * scale, barTop - halfH - 3 * scale);
              }
              const boxX = Math.max(chartArea.left + 1 * scale, Math.min(chartArea.right - pillW - 1 * scale, pt.x - pillW / 2));
              const boxY = pillY - halfH;
              ctx.beginPath();
              if (typeof ctx.roundRect === 'function') ctx.roundRect(boxX, boxY, pillW, pillH, 5 * scale);
              else ctx.rect(boxX, boxY, pillW, pillH);
              ctx.fillStyle = chart.canvas?.id && document.documentElement.classList.contains('dark')?'#073733':'rgba(240,253,250,.96)';ctx.fill();
              ctx.lineWidth = 1 * scale; ctx.strokeStyle = '#0d9488'; ctx.stroke();
              ctx.fillStyle = '#0f766e'; ctx.fillText(labelTxt, boxX + pillW / 2, pillY + 0.5 * scale);
            });
          });
        }
        ctx.restore();
      }
    };
    if (typeof Chart !== 'undefined') Chart.register(yoyBarAxisLabelPlugin, alignLineToCurrBarPlugin, barValueLabelPlugin);

    const escapeHtml = (s) => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

    