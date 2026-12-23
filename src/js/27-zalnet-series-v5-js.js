
(function(){
const VERSION_RE = /^v\s*\d+(?:[._]\d+)*(?:\s+[a-z0-9가-힣-]+)?$/i;
function unifyVersionBadge() {
const titleEl = document.querySelector('.zalnet-branded-title');
if (!titleEl) return;
const nameRow = titleEl.querySelector('.zalnet-series-name-row');
if (!nameRow) return;
const headerScope = titleEl.closest('header, .topbar, .header') || document.querySelector('body > header, header');
if (!headerScope) return;
let badge = nameRow.querySelector('.zalnet-version-badge, .v5-badge-btn, .version-badge');
if (!badge) {
badge = Array.from(nameRow.children).find((el) => {
if (el.classList.contains('zalnet-title-accent-word') || el.classList.contains('zalnet-title-rest-word')) return false;
const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
return VERSION_RE.test(t);
}) || null;
}
if (!badge) {
let parent = titleEl.parentElement;
for (let d = 0; d < 3 && parent && parent !== headerScope.parentElement && !badge; d++) {
const candidates = Array.from(parent.children);
for (let i = 0; i < candidates.length; i++) {
const el = candidates[i];
if (el === titleEl || el.contains(titleEl)) continue;
if (el.closest('.zalnet-theme-switch, #zalnet-side-logo-dock, nav')) continue;
if (el.id === 'headerRefDateBadge' || el.id === 'topFolderBadge') continue;
if (el.tagName !== 'SPAN' && el.tagName !== 'BUTTON' && el.tagName !== 'DIV') continue;
if (el.querySelector('input, select, a, h1, h2')) continue;
const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
if (t && t.length <= 18 && VERSION_RE.test(t)) {
badge = el;
break;
}
}
parent = parent.parentElement;
}
}
if (badge) {
badge.classList.add('zalnet-version-badge');
if (badge.parentElement !== nameRow) nameRow.appendChild(badge);
}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(unifyVersionBadge,0));
else setTimeout(unifyVersionBadge,0);
window.addEventListener('load',unifyVersionBadge,{once:true});
})();
