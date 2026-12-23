
(function(){
  const BRAND_PREFIX="Sales";
  const BRAND_SUFFIX="Desk";
  const BRAND_KO="매출 분석기";
  const BRAND_FULL=BRAND_PREFIX+BRAND_SUFFIX;
  const CAT_RE=/^(?:ANALYTICS|BRAND\s*HUB|LOGISTICS|MARKETING|FINANCE|CS\s*HUB|SUPPLY|FILE\s*HUB|CUSTOM)$/i;
  const VER_EXACT_RE=/^v\s*\d+(?:\.\d+)*$/i;
  const VAT_EXACT_RE=/^VAT\s*(?:별도|포함)(?:\s*기준)?$/i;
  let busy=false;
  function isDarkBg(el){
    let cur=el;
    while(cur&&cur!==document.documentElement){
      const bg=window.getComputedStyle(cur).backgroundColor;
      const m=bg&&bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if(m){
        const a=m[4]!==undefined?parseFloat(m[4]):1;
        if(a>0.25){
          const lum=(0.299*Number(m[1])+0.587*Number(m[2])+0.114*Number(m[3]))/255;
          return lum<0.48;
        }
      }
      cur=cur.parentElement;
    }
    return document.documentElement.classList.contains("theme-dark")||document.documentElement.classList.contains("dark")||document.body.classList.contains("theme-dark");
  }
  function isLeafMetaPill(node){
    if(!node||node.nodeType!==1)return false;
    if(node.tagName!=="SPAN"&&node.tagName!=="BUTTON")return false;
    if(node.matches(".z-desk-brand-wrap, .z-desk-by-badge, .z-desk-kicker-hidden, .hover-desc-tooltip, .zalnet-app-icon-squircle"))return false;
    if(node.closest(".z-desk-brand-wrap, nav, .header-actions, .nav-tabs"))return false;
    if(node.parentElement&&node.parentElement.closest(".z-desk-meta-btn"))return false;
    if(node.querySelector(".z-desk-brand-wrap, .zalnet-series-name-row, .zalnet-series-title-col, h1, input, select, nav"))return false;
    if(node.id==="headerRefDateBadge"||node.id==="btnLogoSlot"||node.id==="btnOpenSettingsModal"||node.id==="btnCloseAllTabs")return false;
    const txt=(node.textContent||"").replace(/\s+/g," ").trim();
    if(!txt||txt.length>20)return false;
    if(VER_EXACT_RE.test(txt)||VAT_EXACT_RE.test(txt))return true;
    if(node.matches(".v5-badge-btn, .version-badge"))return true;
    return false;
  }
  function neutralizeVersionBadge(el){
    if(!el)return el;
    const txt=(el.textContent||"").replace(/\s+/g," ").trim();
    if(el.tagName==="BUTTON"||el.hasAttribute("onclick")||el.classList.contains("v5-badge-btn")){
      const span=document.createElement("span");
      span.className="z-desk-meta-btn";
      span.textContent=txt;
      if(el.parentNode)el.parentNode.replaceChild(span,el);
      return span;
    }
    el.removeAttribute("onclick");
    el.removeAttribute("title");
    el.classList.remove("cursor-help","cursor-pointer");
    if(el.children.length>0){el.textContent=txt;}
    return el;
  }
  function forceStyleMetaNode(rawEl,dark){
    const el=neutralizeVersionBadge(rawEl);
    if(!el)return;
    el.classList.add("z-desk-meta-btn");
    el.classList.toggle("z-hdr-is-dark",dark);
    const fg=dark?"#60a5fa":"#2563eb";
    const bd=dark?"rgba(148,163,184,0.34)":"rgba(100,116,139,0.38)";
    const s=el.style;
    if(!el.classList.contains("hidden"))s.setProperty("display","none","important");
    s.setProperty("align-items","center","important");
    s.setProperty("justify-content","center","important");
    s.setProperty("height","22px","important");
    s.setProperty("min-height","22px","important");
    s.setProperty("padding","0 7.5px","important");
    s.setProperty("margin","0","important");
    s.setProperty("border-radius","2px","important");
    s.setProperty("border","1px solid "+bd,"important");
    s.setProperty("background","transparent","important");
    s.setProperty("box-shadow","none","important");
    s.setProperty("font-family","\"JetBrains Mono\", \"Pretendard\", Consolas, sans-serif","important");
    s.setProperty("font-size","10px","important");
    s.setProperty("font-weight","700","important");
    s.setProperty("letter-spacing","0.06em","important");
    s.setProperty("line-height","1","important");
    s.setProperty("color",fg,"important");
    s.setProperty("-webkit-text-fill-color",fg,"important");
    s.setProperty("text-transform","uppercase","important");
    s.setProperty("cursor","default","important");
  }
  function isPreservedNode(node){
    if(!node||node.nodeType!==1)return false;
    if(node.classList.contains("z-desk-brand-wrap")||node.classList.contains("z-desk-by-badge")||node.classList.contains("hover-desc-tooltip"))return false;
    if(isLeafMetaPill(node))return true;
    return false;
  }
  function findTitleTarget(){
    const nameRow=document.querySelector(".zalnet-series-name-row");
    if(nameRow)return nameRow;
    const branded=document.querySelector(".zalnet-branded-title");
    if(branded)return branded;
    const h1=document.querySelector("#zalnet-fullbleed-header-shell h1, body > header h1, header h1, h1");
    if(h1)return h1;
    return null;
  }
  function findHeaderRoot(host){
    if(host){
      const shell=host.closest("#zalnet-fullbleed-header-shell, .zalnet-fullbleed-header-shell, header, [data-z-v10-header]");
      if(shell)return shell;
      const row=host.closest(".header-title-row, .header-title-wrap, .hover-desc-wrap");
      if(row&&row.parentElement&&row.parentElement!==document.body)return row.parentElement;
    }
    return document.querySelector("#zalnet-fullbleed-header-shell, body > header, header");
  }
  function forceHideNode(el){
    if(!el)return;
    el.classList.add("z-desk-kicker-hidden");
    el.style.setProperty("display","none","important");
  }
  function stripHeaderTooltipsAndKickers(hdr){
    const scope=hdr||document;
    scope.querySelectorAll(".hover-desc-tooltip, .z-desk-by-badge").forEach(el=>el.remove());
    scope.querySelectorAll(".hover-desc-wrap").forEach(el=>{
      el.classList.remove("hover-desc-wrap","cursor-help");
      el.removeAttribute("title");
      el.style.cursor="default";
    });
    scope.querySelectorAll(".zalnet-series-title-col").forEach(col=>{
      col.style.setProperty("gap","0","important");
      col.style.setProperty("justify-content","center","important");
      Array.from(col.children).forEach(ch=>{
        if(!ch.classList.contains("zalnet-series-name-row")&&!ch.querySelector(".zalnet-series-name-row, .z-desk-brand-wrap")){
          forceHideNode(ch);
        }
      });
    });
    scope.querySelectorAll("[class*=\"kicker\"], [class*=\"eyebrow\"], [class*=\"cat-pill\"], [class*=\"series-cat\"], [class*=\"series-meta\"], [class*=\"series-top\"]").forEach(el=>{
      if(!el.querySelector(".z-desk-brand-wrap, .zalnet-series-name-row, button, nav"))forceHideNode(el);
    });
    scope.querySelectorAll("span, div").forEach(el=>{
      if(el.classList.contains("z-desk-kicker-hidden")||el.classList.contains("z-desk-brand-wrap")||el.classList.contains("z-desk-meta-btn"))return;
      if(el.closest(".z-desk-brand-wrap, .z-desk-meta-btn, button, nav"))return;
      if(el.querySelector(".z-desk-brand-wrap, .zalnet-series-name-row, button, nav, input, select, h1"))return;
      const txt=(el.textContent||"").replace(/\s+/g," ").trim();
      if(!txt||txt.length>42)return;
      if(/ZALNET\s*(?:SUITE|DESK)/i.test(txt)||CAT_RE.test(txt)||/^BY\s+ZALNET$/i.test(txt))forceHideNode(el);
    });
  }
  function applyDeskBranding(){
    if(busy)return;
    busy=true;
    try{
      const host=findTitleTarget();
      if(!host)return;
      const hdr=findHeaderRoot(host);
      const dark=isDarkBg(hdr||host);
      let wrap=host.querySelector(":scope > .z-desk-brand-wrap");
      if(!wrap){
        const preserved=[];
        Array.from(host.children).forEach(ch=>{if(isPreservedNode(ch))preserved.push(ch);});
        host.innerHTML="";
        wrap=document.createElement("span");
        wrap.className="z-desk-brand-wrap";
        wrap.setAttribute("data-z-desk-branded","1");
        wrap.innerHTML=`<span class="z-desk-title-main">${BRAND_PREFIX}</span><span class="z-desk-title-suffix">${BRAND_SUFFIX}</span>`;
        host.appendChild(wrap);
        preserved.forEach(p=>host.appendChild(p));
      }
      wrap.removeAttribute("title");
      wrap.classList.toggle("z-hdr-is-dark",dark);
      stripHeaderTooltipsAndKickers(hdr);
      const col=host.closest(".zalnet-series-title-col")||host;
      const titleRow=col.closest(".header-title-row, .header-title-wrap")||col.parentElement;
      if(titleRow&&titleRow.tagName!=="BODY")titleRow.classList.add("z-desk-host-row");
      const searchRoot=hdr||document;
      Array.from(searchRoot.querySelectorAll("span, button")).forEach(el=>{
        if(isLeafMetaPill(el))forceStyleMetaNode(el,dark);
      });
    }finally{busy=false;}
  }
  function boot(){
    applyDeskBranding();
    window.addEventListener('load',applyDeskBranding,{once:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
  else boot();
  window.addEventListener("message",(e)=>{if(e&&e.data&&e.data.type==="ZALNET_THEME_SYNC")setTimeout(applyDeskBranding,60);});
  if(typeof MutationObserver!=="undefined"){
    let tmr=null;
    const obs=new MutationObserver(()=>{
      if(busy)return;
      clearTimeout(tmr);
      tmr=setTimeout(()=>{applyDeskBranding();},90);
    });
    obs.observe(document.documentElement,{attributes:true,attributeFilter:["class","data-theme","style"]});
    const startObs=()=>{
      const target=document.querySelector("#zalnet-fullbleed-header-shell, body > header, header");
      if(target)obs.observe(target,{childList:true,subtree:true});
    };
    if(document.body)startObs();
    else document.addEventListener("DOMContentLoaded",startObs);
  }
})();
