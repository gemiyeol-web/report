
(function(){
  const ICON_SVG="<svg viewBox=\"0 0 44 44\" xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\"><defs><linearGradient id=\"sdbrand\" x2=\".65\" y2=\".94\"><stop stop-color=\"#c6cfff\"/><stop offset=\".47\" stop-color=\"#776bff\"/><stop offset=\"1\" stop-color=\"#4338ca\"/></linearGradient></defs><rect width=\"44\" height=\"44\" rx=\"14\" fill=\"url(#sdbrand)\"/><rect x=\".85\" y=\".85\" width=\"42.3\" height=\"42.3\" rx=\"13.2\" stroke=\"white\" stroke-opacity=\".64\" stroke-width=\"1.6\"/><g stroke=\"white\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M33 25a11.5 11.5 0 1 1-14-14v14Z\" fill=\"#fff\" fill-opacity=\".11\"/><path d=\"M23 9a12 12 0 0 1 12 12H23Z\" fill=\"#fff\" fill-opacity=\".31\"/></g></svg>";
  const ICON_BG="transparent";
  const ICON_BD="none";
  const ICON_PAD="0";
  const ICON_FULLBLEED=true;
  let busy=false;
  function findHeaderRoot(){
    return document.querySelector("#zalnet-fullbleed-header-shell, .zalnet-fullbleed-header-shell, body > header, header");
  }
  function findIconHost(hdr){
    const scope=hdr||document;
    const exact=scope.querySelector(".zalnet-app-icon-squircle, .z-v93-app-icon, .zalnet-series-icon, [data-z-v93-icon]");
    if(exact)return exact;
    const titleAnchor=scope.querySelector(".zalnet-series-title-col, .zalnet-series-name-row, .z-desk-brand-wrap, h1");
    if(titleAnchor){
      let cur=titleAnchor;
      for(let d=0;d<3&&cur&&cur!==scope;d++){
        const prev=cur.previousElementSibling;
        if(prev&&prev.tagName!=="NAV"&&prev.tagName!=="SCRIPT"){
          const r=prev.getBoundingClientRect();
          if(r.width>=24&&r.width<=64&&r.height>=24&&r.height<=64&&(prev.querySelector("svg, img")||String(prev.className||"").toLowerCase().includes("icon")||String(prev.className||"").toLowerCase().includes("logo"))){
            return prev;
          }
        }
        cur=cur.parentElement;
      }
    }
    return null;
  }
  function syncFavicon(){
    try{
      const bgRect=ICON_FULLBLEED?"":`<rect width="44" height="44" rx="11" fill="${ICON_BG}"/>`;
      let favSvg=ICON_SVG;
      if(!ICON_FULLBLEED){
        const inner=ICON_SVG.replace(/^<svg[^>]*>/i,"").replace(/<\/svg>$/i,"");
        const vbM=ICON_SVG.match(/viewBox=["\x27]([^"\x27]+)["\x27]/i);
        const vb=vbM?vbM[1]:"0 0 24 24";
        favSvg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44">${bgRect}<svg x="6" y="6" width="32" height="32" viewBox="${vb}">${inner}</svg></svg>`;
      }else if(!/xmlns=/i.test(favSvg)){
        favSvg=favSvg.replace(/<svg/i,"<svg xmlns=\"http://www.w3.org/2000/svg\"");
      }
      let link=document.querySelector("link[rel*=\"icon\"]");
      if(!link){link=document.createElement("link");link.rel="icon";document.head.appendChild(link);}
      link.type="image/svg+xml";
      link.href="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(favSvg);
    }catch(_){}
  }
  function applyLauncherIcon(){
    if(busy)return;
    busy=true;
    try{
      const hdr=findHeaderRoot();
      const host=findIconHost(hdr);
      if(!host)return;
      if(!host.classList.contains("z-desk-synced-icon"))host.classList.add("z-desk-synced-icon");
      if(host.dataset.zLauncherIconApplied!=="1"||!host.querySelector("svg[data-z-launcher-svg]")){
        host.innerHTML=ICON_SVG;
        const svgEl=host.querySelector("svg");
        if(svgEl)svgEl.setAttribute("data-z-launcher-svg","1");
        host.dataset.zLauncherIconApplied="1";
      }
      const s=host.style;
      s.setProperty("background",ICON_BG,"important");
      s.setProperty("border",ICON_BD,"important");
      s.setProperty("padding",ICON_PAD,"important");
    }finally{busy=false;}
  }
  function boot(){
    syncFavicon();
    applyLauncherIcon();
    window.addEventListener('load',applyLauncherIcon,{once:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
  else boot();
  if(typeof MutationObserver!=="undefined"){
    let tmr=null;
    const obs=new MutationObserver(()=>{if(busy)return;clearTimeout(tmr);tmr=setTimeout(applyLauncherIcon,80);});
    const start=()=>{const h=findHeaderRoot();if(h)obs.observe(h,{childList:true,subtree:true});};
    if(document.body)start();
    else document.addEventListener("DOMContentLoaded",start);
  }
})();
