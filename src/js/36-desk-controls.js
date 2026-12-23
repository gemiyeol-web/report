(() => {
  const root=document.documentElement;
  const $=s=>document.querySelector(s);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const icons={
    sync:'<rect x="2" y="3" width="20" height="14" rx="2.7"/><path d="M12 17v4m-4 0h8"/>',
    light:'<circle cx="12" cy="12" r="4.2"/><path d="M12 1.5v2M12 20.5v2M1.5 12h2m17 0h2M4.5 4.5l1.4 1.4m12.2 12.2 1.4 1.4m0-15-1.4 1.4M5.9 18.1l-1.4 1.4"/>',
    dark:'<path d="M20.8 14.2A9.5 9.5 0 0 1 9.7 3a9.2 9.2 0 1 0 11.1 11.2Z"/>'
  };
  const labels={sync:'런처 또는 시스템 테마 연동',light:'라이트 모드',dark:'다크 모드'};
  function mountTheme(sales) {
    const host=sales?$('#zalnet-theme-switch'):document.createElement('div');
    if(!sales){
      host.id='bd-theme-switch';
      $('#z-lg-rail-foot').append(host);
    }
    host.setAttribute('role','group');
    host.setAttribute('aria-label','화면 모드');
    host.classList.add('ld-theme');
    host.removeAttribute('title');
    for (const pref of Object.keys(icons)){
      const b=sales?host.querySelector('[data-theme-pref='+pref+']'):document.createElement('button');
      if(!sales){
        b.type='button';
        b.className='zalnet-theme-opt';
        b.dataset.themePref=pref;
        b.addEventListener('click',()=>window.setZalnetAppThemePref(pref));
        host.append(b);
      }
      b.title=labels[pref];
      b.setAttribute('aria-label',b.title);
      b.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[pref]+'</svg>';
    }
    const sync=()=>{
      const pref=root.dataset.zalnetPref || 'sync';
      for (const b of host.querySelectorAll('button')) {
        const selected=b.dataset.themePref===pref;
        b.classList.toggle('is-active',selected);
        b.setAttribute('aria-pressed',String(selected));
      }
    };
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-zalnet-pref']});
    sync();
    host.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const keys=Array.from(host.querySelectorAll('button'));
      const k=(keys.indexOf(document.activeElement)+(/Left|Up/.test(e.key)?2:1))%3;
      keys[k].focus();keys[k].click();
    });
    return host;
  }
  // Keep the same lens across updates so CSS can retarget its current position.
  const tracks=new Map();
  const resize=new ResizeObserver(entries=>{
    for(const {target} of entries) tracks.get(target)?.schedule();
  });
  function bind(node,key,selector,kind,selected) {
    if(!node || tracks.has(node)) return;
    node.dataset.lens=kind;
    let frame=0;
    let last='';
    const align=()=>{
      frame=0;
      if(!node.isConnected || !node.offsetWidth) return;
      const target=[...node.children].find(el=>el.matches(selector)&&el.offsetWidth&&!el.disabled&&selected(el));
      if(!target){
        node.removeAttribute('data-shine');
        return;
      }
      const values=[target.offsetLeft,target.offsetTop,target.offsetWidth,target.offsetHeight];
      const signature=values.join();
      node.setAttribute('data-shine','');
      if(last===signature) return;
      last=signature;
      ['x','y','w','h'].forEach((axis,i)=>node.style.setProperty('--lens-'+axis,values[i]+'px'));
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(align)};
    tracks.set(node,{align:schedule,schedule});
    node.addEventListener('click',schedule);
    resize.observe(node);
    align();
  }
  function start(){
    const sales=!!$('#sales-navigation');
    if(!sales&&!$('#z-lg-rail-foot'))return;
    const toggle=mountTheme(sales);
    const pressed=b=>b.getAttribute('aria-pressed')==='true';
    bind(toggle,'theme','button','theme',pressed);
    const never=()=>false;
    const on=b=>b.matches('.bg-blue-600,.bg-indigo-600,.btn-primary');
    function update(){
      for(const [n,t] of tracks){
        if(!n.isConnected){resize.unobserve(n);tracks.delete(n);continue}
        t.align();
      }
      if(!sales)return;
      const attach=(selector,key,kind,isActive=never)=>{
        const parents=new Set([...document.querySelectorAll(selector)].map(b=>b.parentElement));
        let i=0;for(const n of parents)bind(n,key+(i++),selector,kind,isActive);
      };
      attach('.carryover-mode-btn','carry','over',b=>b.dataset.cmode===STATE.carryoverMode);
      attach('.gran-mode-btn','gran','segment',on);
      attach('.abc-filter-btn','abc','segment',on);
      attach('#btnTrendModeNet,#btnTrendModeAll,#btnTrendModeRet','trend','segment',on);
      attach('.goal-unit-btn','unit','segment',on);
      attach('.goal-grp-btn:not(.gc-mini)','group','segment',on);
      attach('.gc-mini','gauge','card',pressed);
      attach('.goal-strap-seg','period','card',b=>b.classList.contains('ring-2'));
      attach('#groupSummaryBar>.group-filter-card','category','card',b=>b.getAttribute('data-group')===STATE.selectedGroup);
    }
    let pending=0;
    const refresh=()=>{if(!pending)pending=requestAnimationFrame(()=>{pending=0;update()})};
    const obs=new MutationObserver(records=>{
      if(records.some(m=>!m.target.closest?.('tbody'))) refresh();
    });
    if(sales){
      for(const el of document.querySelectorAll('main,body>header,#productDetailModal,#chartExpandModal')){
        obs.observe(el,{childList:true,subtree:true});
      }
    }
    obs.observe(root,{attributes:true,attributeFilter:['class','data-zalnet-pref']});
    window.addEventListener('click',refresh,true);
    document.fonts.ready.then(refresh);
    update();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(start),{once:true});
  else requestAnimationFrame(start);
})();

(() => {
  const start=()=>{
    const $=sel=>document.querySelector(sel);
    const settings=$('#panel-settings');
    const button=$('#sales-navigation [data-tab=settings]');
    button.querySelector('span').textContent='설정';
    button.title='설정 및 데이터 관리';
    button.setAttribute('aria-label','설정');
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls','panel-settings');
    button.setAttribute('aria-expanded','false');
    const mask=document.createElement('div');
    mask.id='sd-settings-backdrop';
    mask.hidden=true;
    document.body.append(mask);
    settings.setAttribute('role','dialog');
    settings.setAttribute('aria-modal','true');
    settings.setAttribute('aria-labelledby','sd-pref-title');
    settings.insertAdjacentHTML('afterbegin','<div class="sd-pref-head"><h2 id="sd-pref-title">설정 및 데이터 관리</h2><button id="sd-pref-close" type="button" aria-label="설정 닫기" title="닫기 (Esc)"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 5l10 10m0-10L5 15"/></svg></button></div>');
    mask.append(settings);
    const close=$('#sd-pref-close');
    const areas=[...document.querySelectorAll('body>header,body>.sd-tools,main>.tab-panel,main>#emptyStateHero')];
    const children=[...document.querySelectorAll('.fixed[id^=modalSettings],#customConfirmModal')];
    const currentChild=()=>children.find(n=>!n.classList.contains('hidden')&&n.offsetWidth);
    const paint=()=>{renderSettingsHubCards();renderSettingsSummary();renderUnmappedClientsCard();refreshIcons(settings)};
    let returnTarget,childActive=false;
    const restore=n=>n?.isConnected&&n.focus({preventScroll:true});
    function dismiss(){
      if(mask.hidden||currentChild())return;
      mask.hidden=true;
      settings.classList.add('hidden');
      document.documentElement.classList.remove('settings-open');
      areas.forEach(n=>n.inert=false);
      button.setAttribute('aria-expanded','false');
      restore(button);
    }
    document.addEventListener('open-preferences',()=>{
      if(!mask.hidden)return;
      paint();
      settings.classList.remove('hidden');
      mask.hidden=false;
      button.setAttribute('aria-expanded','true');
      document.documentElement.classList.add('settings-open');
      settings.scrollTop=0;
      areas.forEach(n=>n.inert=true);
      restore(close);
    });
    settings.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b!==close)returnTarget=b},true);
    close.addEventListener('click',dismiss);
    mask.addEventListener('click',e=>{if(e.target===mask)dismiss()});
    const observer=new MutationObserver(()=>{
      if(mask.hidden)return;
      const dialog=currentChild();
      if(Boolean(dialog)===childActive)return;
      childActive=!!dialog;
      settings.inert=childActive;
      mask.classList.toggle('sd-has-child',childActive);
      if(dialog){
        if(!dialog.contains(document.activeElement))restore(dialog.querySelector('[data-close-modal],button'));
      }else{
        paint();
        restore(returnTarget||close);
      }
    });
    children.forEach(n=>observer.observe(n,{attributes:true,attributeFilter:['class']}));
    document.addEventListener('keydown',e=>{
      if(mask.hidden||currentChild())return;
      if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();dismiss();return}
      if(e.key!=='Tab')return;
      const keys=[...settings.querySelectorAll('button:not(:disabled),input:not(:disabled),select,a[href],[tabindex="0"]')].filter(n=>n.offsetWidth);
      if(document.activeElement===(e.shiftKey?keys[0]:keys.at(-1))||!settings.contains(document.activeElement)){
        e.preventDefault();restore(e.shiftKey?keys.at(-1):keys[0]);
      }
    },true);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);
  else start();
})();

const glassPlots={
  id:'deskGlassPlots',
  afterInit(chart){
    if(!chart.options.responsive||!window.IntersectionObserver||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const io=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting||!chart.canvas)return;
      io.disconnect();
      if(performance.now()-start>950&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        chart.reset();chart.update();
      }
    },{threshold:.23});
    const start=performance.now();
    io.observe(chart.canvas);chart.$deskObserver=io;
  },
  afterDestroy(chart){chart.$deskObserver?.disconnect()},
  beforeDatasetDraw(chart,{meta,index},options){
    const scale=options.scale||1;
    const ctx=chart.ctx,night=!options.exportMode&&document.documentElement.classList.contains('dark');
    if(meta.type==='doughnut'){
      const colors=chart.data.datasets[index].backgroundColor;
      meta.data.forEach((arc,i)=>{
        const {x,y,outerRadius:r,innerRadius:k}=arc;
        if(!r||r<=k)return;
        const base=colors[i];
        const g=ctx.createRadialGradient(x,y,k,x,y,r);
        const tint=(ratio,color)=>'color-mix(in srgb, '+base+' '+ratio+'%, '+color+')';
        g.addColorStop(0,tint(54,'white'));g.addColorStop(.07,tint(80,'white'));
        g.addColorStop(.26,tint(96,'white'));g.addColorStop(.68,base);
        g.addColorStop(.92,tint(85,'#162159'));g.addColorStop(1,tint(68,'white'));
        arc.options={...arc.options,backgroundColor:g};
      });
    }
    if(meta.type==='bar'&&chart.options.indexAxis!=='y'){
      const top=chart.chartArea.top;
      ctx.save();ctx.lineWidth=scale;
      for(const b of meta.data){
        if(!(b.width>3)||!Number.isFinite(b.x)||b.base<=top+2)continue;
        ctx.beginPath();ctx.roundRect(b.x-b.width/2,top,b.width,b.base-top,[Math.min(11*scale,b.width/2),Math.min(11*scale,b.width/2),0,0]);
        ctx.fillStyle=night?'#bbcdff0c':'#9abaff11';ctx.fill();
        ctx.strokeStyle=night?'#bbcdff1f':'#6984b420';ctx.stroke();
      }
      ctx.restore();
    }
  }
};

// Keep all on-screen chart embellishments local to the interactive charts.
const shareCenter={
  id:'salesDeskShare',
  afterDatasetsDraw(chart,_args,options){
    const scale=options.scale||1;
    const arc=chart.getDatasetMeta(0).data[0];
    if(!arc || !arc.innerRadius || arc.innerRadius<28*scale)return;
    const ds=chart.data.datasets[0], active=chart.getActiveElements()[0]?.index;
    const total=ds.data.reduce((sum,v,i)=>sum+(chart.getDataVisibility(i)?Number(v):0),0);
    const caption=active==null?'순매출 합계':String(chart.data.labels[active]);
    const value=fmtManWon(active==null?total:ds.data[active])+'원';
    const {x,y,innerRadius:r}=arc;
    const dark=!options.exportMode&&document.documentElement.classList.contains('dark');
    const ctx=chart.ctx;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='600 '+Math.min(12*scale,Math.max(10*scale,r*.2))+'px Pretendard, sans-serif';
    ctx.fillStyle=dark?'#cad5ef':'#52617c';ctx.fillText(caption,x,y-10*scale,r*1.62);
    ctx.font='750 '+Math.min(19*scale,Math.max(13*scale,r*.32))+'px Pretendard, sans-serif';
    ctx.fillStyle=dark?'#f3f7ff':'#19233b';ctx.fillText(value,x,y+10*scale,r*1.75);
    ctx.restore();
  }
};

// Keep screen and report charts visually consistent at their respective resolutions.
window.deskChartStyle=(key,config,{scale=1,exportMode=false}={})=>{
  config.plugins=[...(config.plugins||[]),glassPlots];
  const o=config.options;
  o.plugins={...o.plugins,deskGlassPlots:{scale,exportMode},salesDeskShare:{scale,exportMode}};
  const dark=()=>!exportMode&&document.documentElement.classList.contains('dark');
  const sideways=o.indexAxis==='y';
  const donut=config.type==='doughnut';
  const datasets=config.data.datasets;
  const legend=o.plugins?.legend;
  if(legend?.labels) Object.assign(legend.labels,{usePointStyle:true,pointStyle:'circle',boxWidth:7*scale,boxHeight:7*scale,padding:13*scale});
  if(o.plugins?.tooltip)Object.assign(o.plugins.tooltip,{backgroundColor:'#151e36ee',padding:12,cornerRadius:13,caretSize:5,boxPadding:5,usePointStyle:true});
  if(donut){
    config.plugins=[...(config.plugins||[]),shareCenter];o.cutout='51%';o.radius='95%';
    for(const ds of datasets)Object.assign(ds,{borderColor:()=>dark()?'#242f46':'#ffffffdd',borderWidth:1.6*scale,borderRadius:7*scale,spacing:3*scale,hoverOffset:8*scale});
    return;
  }
  for(const [id,axis] of Object.entries(o.scales||{})){
    const numeric=id!==(sideways?'y':'x');
    axis.border={...axis.border,display:false,dash:[3*scale,4*scale]};
    axis.grid={...axis.grid,display:numeric&&id!=='y1',drawTicks:false,color:()=>dark()?'#d0deff1f':'#4563981f'};
    axis.ticks={...axis.ticks,padding:6*scale,...(numeric?{maxTicksLimit:6}:{})};
    if(id==='y1'&&axis.display&&datasets.some(v=>v.seriesKey==='normQty'&&!v.hidden)){
      axis.grace='6%';
      if(datasets.some(v=>v.seriesKey==='currNet'&&!v.hidden))axis.suggestedMax=Math.max(0,...datasets.find(d=>d.seriesKey==='normQty').data)*2.1;axis.ticks.color=()=>dark()?'#58e7c6':'#08745f';
    }
  }
  for(const ds of datasets){
    if(ds.type==='line'){
      Object.assign(ds,{borderWidth:2.2*scale,pointRadius:3.4*scale,pointHoverRadius:5.6*scale,pointBorderWidth:1.7*scale,pointBorderColor:'#fff',tension:.27,cubicInterpolationMode:'monotone'});
      if(ds.seriesKey==='normQty')Object.assign(ds,{borderColor:()=>dark()?'#42eaca':'#0ba97c',pointBackgroundColor:()=>dark()?'#0f6455':'#08a77e',order:-1});
      continue;
    }
    if((ds.type||config.type)!=='bar')continue;
    const old=ds.backgroundColor;
    const prev=ds.seriesKey==='prevNet', returned=ds.seriesKey==='returnAmt';
    const pair=prev?['#aabaff','#8796f4']:returned?['#ff8a9f','#f64469']:key==='weekdayPattern'?['#b681ff','#762aff']:['#68adff','#2255ee'];
    const cache=new WeakMap();
    ds.backgroundColor=ctx=>{
      if(Array.isArray(old)&&key==='weekdayPattern'&&ctx.dataIndex>=5)return old[ctx.dataIndex];
      if(!ctx.chart?.chartArea)return pair[0];
      const {left,right,top,bottom}=ctx.chart.chartArea;
      const stamp=[left,right,top,bottom].join();
      const hit=cache.get(ctx.chart);
      if(hit?.stamp===stamp)return hit.gradient;
      const gradient=ctx.chart.ctx.createLinearGradient(left,top,sideways?right:left,sideways?top:bottom);
      gradient.addColorStop(0,pair[0]);gradient.addColorStop(1,pair[1]);
      cache.set(ctx.chart,{stamp,gradient});return gradient;
    };
    ds.hoverBackgroundColor=prev?'#939bfa':returned?'#ef264d':'#2049c8';
    ds.borderWidth=0;
    ds.borderRadius=(sideways?10:14)*scale;
    if(!exportMode&&!matchMedia('(prefers-reduced-motion: reduce)').matches) ds.animation={
      duration:760,easing:'easeOutQuart',
      delay:c=>c.type==='data'&&c.mode==='default'?Math.min(330,c.dataIndex*38):0
    };
    ds.borderSkipped='start';
    ds.categoryPercentage=.76;ds.barPercentage=.87;
  }
};
// Per-row daily or monthly net sales, including returns and periods without sales.
window.deskSparks=(rows,groupKey)=>{
  const ym=[...new Set(rows.map(r=>r.date?.slice(0,7)).filter(Boolean))].sort();
  if(!ym.length)return ()=>'';
  const daily=ym.length===1;
  const keys=daily?Array.from({length:new Date(+ym[0].slice(0,4),+ym[0].slice(5),0).getDate()},(_,i)=>ym[0]+'-'+String(i+1).padStart(2,'0')):ym;
  const idx=new Map(keys.map((d,i)=>[d,i])),map=new Map();
  for(const r of rows){
    const period=idx.get(daily?r.date:r.date?.slice(0,7));if(period===undefined)continue;
    const key=groupKey(r);
    if(!map.has(key))map.set(key,new Float64Array(keys.length));
    map.get(key)[period]+=r.isReturn?-Math.abs(r.supplyAmt):r.supplyAmt;
  }
  return key=>{
    const v=map.get(key);if(!v||v.length<2)return '';
    const max=Math.max(0,...v),min=Math.min(0,...v),d=(max-min)||1;
    const path=Array.from(v,(a,i)=>(i===0?'M':'L')+(1+62*i/(v.length-1)).toFixed(1)+' '+(2+13*(max-a)/d).toFixed(1)).join(' ');
    const tone=v[v.length-1]>=v[0]?'#0ab691':'#ef7a44';
    return '<svg class="desk-spark" viewBox="0 0 64 17" role="img" aria-label="'+(daily?'일별':'월별')+' 순매출 추이" style="color:'+tone+'"><path d="'+path+' L63 17H1Z" fill="currentColor" fill-opacity=".09"/><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
};
