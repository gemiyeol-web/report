
(function(){
  let busy=false;
  function alignSalesLogo(){
    if(busy)return;
    busy=true;
    try{
      const hdr=document.querySelector("#zalnet-fullbleed-header-shell, .zalnet-fullbleed-header-shell, body > header, header");
      if(!hdr)return;
      const icon=hdr.querySelector(".z-desk-synced-icon, .zalnet-app-icon-squircle, .z-v93-app-icon, .zalnet-series-icon, [data-z-v93-icon]");
      const titleEl=hdr.querySelector(".zalnet-series-title-col, .zalnet-series-name-row, .z-desk-brand-wrap, h1");
      if(icon){
        icon.classList.add("z-sales-icon-box");
        const brandRow=icon.parentElement;
        if(brandRow&&brandRow!==hdr&&brandRow!==document.body){
          brandRow.classList.add("z-sales-brand-row");
          const topBar=brandRow.parentElement;
          if(topBar&&topBar!==hdr&&topBar!==document.body){
            const hasRightSide=topBar.children.length>=2&&!topBar.querySelector(":scope > nav, :scope > .tab-bar, :scope > .nav-tabs");
            if(hasRightSide){
              topBar.classList.add("z-sales-top-bar");
              const inner=topBar.parentElement;
              if(inner&&inner!==document.body)inner.classList.add("z-sales-hdr-inner");
            }else{
              topBar.classList.add("z-sales-hdr-inner");
            }
          }else{
            hdr.classList.add("z-sales-hdr-inner");
          }
        }
      }else if(titleEl){
        const inner=hdr.querySelector("#z-v995-hdr-inner, [data-z-v10-inner], :scope > div")||hdr;
        inner.classList.add("z-sales-hdr-inner");
      }
      const navRow=hdr.querySelector("nav, .nav-tabs, .tab-bar, [data-z-v93-tabbar]");
      if(navRow)navRow.classList.add("z-sales-nav-row");
      document.querySelectorAll("main, body > div.max-w-7xl, body > div.max-w-screen-2xl, body > div[class*=\"max-w-\"]").forEach(el=>{
        if(!hdr.contains(el)&&el!==hdr)el.classList.add("z-sales-main-align");
      });
    }finally{busy=false;}
  }
  function boot(){
    alignSalesLogo();
    window.addEventListener('load',alignSalesLogo,{once:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
  else boot();
  if(typeof MutationObserver!=="undefined"){
    let tmr=null;
    const obs=new MutationObserver(()=>{if(busy)return;clearTimeout(tmr);tmr=setTimeout(alignSalesLogo,90);});
    const start=()=>{
      const h=document.querySelector("#zalnet-fullbleed-header-shell, body > header, header");
      if(h)obs.observe(h,{childList:true,subtree:true});
    };
    if(document.body)start();
    else document.addEventListener("DOMContentLoaded",start);
  }
})();
