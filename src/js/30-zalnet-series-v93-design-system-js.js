
(function() {

const FALLBACK_COLOR = '#6366f1';
const FALLBACK_RGB = '99, 102, 241';
let isApplying = false;
let debounceTimer = null;
let bodyObserver = null;
const observedTabBars = new WeakSet();
function parseRgb(str) {
if (!str) return null;
const s = String(str).trim();
const hexM = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
if (hexM) {
let h = hexM[1];
if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
return { r: parseInt(h.slice(0,2),16), g: parseInt(h.slice(2,4),16), b: parseInt(h.slice(4,6),16) };
}
const triM = s.match(/^(\d+)\s*,\s*(\d+)\s*,\s*(\d+)$/);
if (triM) return { r: Number(triM[1]), g: Number(triM[2]), b: Number(triM[3]) };
const rgbM = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
if (rgbM) return { r: Number(rgbM[1]), g: Number(rgbM[2]), b: Number(rgbM[3]) };
return null;
}
function luminance(rgb) {
const lin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}
function applyAccentTokens(accentHex, accentRgb) {
const root = document.documentElement;
const rgb = parseRgb(accentRgb) || parseRgb(accentHex) || parseRgb(FALLBACK_RGB);
if (!rgb) return;
const hex = accentHex || FALLBACK_COLOR;
const rgbStr = rgb.r + ', ' + rgb.g + ', ' + rgb.b;
const fg = luminance(rgb) > 0.62 ? '#0f172a' : '#ffffff';
root.style.setProperty('--z-v93-accent', hex);
root.style.setProperty('--z-v93-accent-rgb', rgbStr);
root.style.setProperty('--z-v93-accent-fg', fg);
}
function syncAccentFromRoot() {
const cs = window.getComputedStyle(document.documentElement);
const existingAccent = (cs.getPropertyValue('--zalnet-accent') || cs.getPropertyValue('--z-accent') || cs.getPropertyValue('--accent-color') || '').trim();
const existingRgb = (cs.getPropertyValue('--zalnet-accent-rgb') || cs.getPropertyValue('--z-accent-rgb') || '').trim();
applyAccentTokens(existingAccent || FALLBACK_COLOR, existingRgb || FALLBACK_RGB);
}
window.addEventListener('message', function(ev) {
const d = ev && ev.data;
if (d && d.type === 'ZALNET_THEME_SYNC' && (d.accent || d.accentRgb)) {
applyAccentTokens(d.accent || FALLBACK_COLOR, d.accentRgb || FALLBACK_RGB);
}
});
function collectMainTabs() {







return Array.from(document.querySelectorAll('.tab-btn')).filter(function(el) {
return !el.closest('.category-tabs, .ui-subtab-group, table, .zalnet-logo-modal-backdrop');
});
}
function isMainTabActive(t) {
const cls = String(t.className || '');















return t.classList.contains('active') || t.classList.contains('is-active') || t.getAttribute('aria-current') === 'page' || t.getAttribute('aria-selected') === 'true';
}
function tagBadgesInsideTab(tab) {
const spans = tab.querySelectorAll('span');
for (let i = 0; i < spans.length; i++) {
const sp = spans[i];
if (sp.children.length > 0) continue;
const cls = String(sp.className || '');
const id = String(sp.id || '');
const txt = (sp.textContent || '').trim();
const isBadge = /z-tab-pill|badge|pill|rounded-full/i.test(cls) ||
/count|badge|pill/i.test(id) ||
(/^\d+(?:품목|건|종|일)?$/.test(txt) && sp.previousSibling) ;

if (isBadge && sp.getAttribute('data-z-v93-tab-badge') !== '1') {
sp.setAttribute('data-z-v93-tab-badge', '1');
}
}
}
function syncNavTabs() {
const tabs = collectMainTabs();
if (!tabs || tabs.length === 0) return null;
const parents = new Set();
for (let i = 0; i < tabs.length; i++) {
const t = tabs[i];
if (!t || t.classList.contains('tab-close') || t.classList.contains('tab-btn-manage')) continue;
if (t.getAttribute('data-z-v93-tab') !== '1') t.setAttribute('data-z-v93-tab', '1');
const actStr = isMainTabActive(t) ? '1' : '0';
if (t.getAttribute('data-z-v93-tab-active') !== actStr) t.setAttribute('data-z-v93-tab-active', actStr);
tagBadgesInsideTab(t);
if (t.parentElement) parents.add(t.parentElement);
}
let primaryBar = null;
parents.forEach(function(bar) {
if (!primaryBar) primaryBar = bar;
let mode = 'strip';







if (bar.getAttribute('data-z-v93-tab-bar') !== mode) {
bar.setAttribute('data-z-v93-tab-bar', mode);
}
const p = bar.parentElement;
if (p && p.tagName === 'DIV' && p.closest('header')) {
const visKids = Array.from(p.children).filter(function(c) { return c.nodeType === 1 && !c.classList.contains('hidden'); });
if (visKids.length === 1 && visKids[0] === bar) {
p.setAttribute('data-z-v93-tab-shell', '1');
}
}
if (!observedTabBars.has(bar) && typeof MutationObserver !== 'undefined') {
observedTabBars.add(bar);
new MutationObserver(function() {
if (!isApplying) syncNavTabs();
}).observe(bar, {
subtree: true,
attributes: true,
attributeFilter: ['class', 'aria-current', 'aria-selected']
});
}
});
return primaryBar;
}
function syncHeaderAndSpacing(primaryTabBar) {
const shell = document.getElementById('zalnet-fullbleed-header-shell');
const hdr = document.querySelector('body > header') || document.querySelector('header');
const outerHeader = shell || hdr;
if (shell) shell.setAttribute('data-z-v93-header', '1');
if (hdr) hdr.setAttribute('data-z-v93-header', '1');
if (outerHeader) {
const titleEl = outerHeader.querySelector('h1, .header-title-row, .header-title-wrap');
const tabBar = primaryTabBar || outerHeader.querySelector('[data-z-v93-tab-bar]');
if (titleEl && tabBar && outerHeader.contains(tabBar)) {
let common = titleEl.parentElement;
while (common && !common.contains(tabBar)) {
common = common.parentElement;
}
if (common && common !== document.body) {
if (common !== outerHeader) common.setAttribute('data-z-v93-header-inner', '1');
let cur = common.parentElement;
while (cur && cur !== outerHeader && cur !== document.body) {
cur.setAttribute('data-z-v93-header-inner', '1');
cur = cur.parentElement;
}
const rows = Array.from(common.children).filter(function(c) { return c.nodeType === 1; });
for (let i = 0; i < rows.length; i++) {
const r = rows[i];
if (r === titleEl || r.contains(titleEl)) {
r.setAttribute('data-z-v93-hdr-top', '1');
} else if (r === tabBar || r.contains(tabBar)) {
r.setAttribute('data-z-v93-tab-row', '1');
} else if (r.tagName === 'HR' || ((r.textContent || '').trim() === '' && r.querySelectorAll('button, input, select, svg').length === 0)) {
r.setAttribute('data-z-v93-hide-divider', '1');
}
}
}
} else if (hdr) {
const firstInner = hdr.querySelector(':scope > div');
if (firstInner) firstInner.setAttribute('data-z-v93-header-inner', '1');
}
}
let mainEl = document.querySelector('body > main') || document.getElementById('main-content') || document.querySelector('main');
if (!mainEl && outerHeader) {
let sib = outerHeader.nextElementSibling;
while (sib) {
if (sib.nodeType === 1 && !sib.matches('script, style, #toastContainer, #toast-container, #toastMsg, #toastBox, .modal-overlay, .modal-backdrop') && !sib.classList.contains('hidden')) {
mainEl = sib;
break;
}
sib = sib.nextElementSibling;
}
}
if (!mainEl) {
const cont = document.querySelector('body > .container, body > .app-container');
if (cont && cont !== outerHeader) mainEl = cont;
}
if (mainEl) {
mainEl.setAttribute('data-z-v93-main', '1');
const kids = Array.from(mainEl.children).filter(function(c) {
return c.nodeType === 1 && !c.matches('script, style, .modal-overlay, .modal-backdrop');
});
for (let i = 0; i < kids.length; i++) {
const k = kids[i];
const cls = String(k.className || '');
const isLayoutWrap = k.classList.contains('tab-view') ||
/^tabSection_|^view-|^consultView|^manageView|^storageView|^converterTab|^dateSummaryTab|^masterTab|^logisticsTab/.test(k.id || '') ||
/\b(?:max-w-|container|space-y-)\b/.test(cls);
if (isLayoutWrap && !/\b(?:bg-white|shadow-sm|border\s|card)\b/.test(cls)) {
k.setAttribute('data-z-v93-main-wrap', '1');
const firstGrand = Array.from(k.children).find(function(gc) {
return gc.nodeType === 1 && !gc.matches('script, style') && !gc.classList.contains('hidden');
});
if (firstGrand) firstGrand.setAttribute('data-z-v93-first-block', '1');
} else if (i === 0) {
k.setAttribute('data-z-v93-first-block', '1');
}
}
}
}



































const SKIP_CLASS_RE = /\b(?:tab-btn|zalnet-balju-tab-btn|nav-tab|tab-close|year-pill|month-pill|goal-strap-seg|goal-grp-btn|goal-unit-btn|gran-mode-btn|btn-expand-chart|zalnet-logo|color-swatch)\b/i;
const BIG_BOX_CLASS_RE = /\b(?:drop-?zone|upload-?zone|py-6|py-8|p-6|p-8|h-24|h-28|h-32)\b/i;
const FOLDER_OPEN_RE = /(폴더|디렉토리|탐색기|경로\s*열기|폴더\s*열기|바로가기)/i;
const FOLDER_ATTR_RE = /(openFolder|openDir|openPath|openDownload|folder|explorer|filterFolder|selectFolder)/i;

const DOWNLOAD_RE = /(다운로드|다운|내보내기|엑셀↓|PPT|통합\s*백업|JSON\s*백업|백업\s*파일\s*저장|^백업$|양식\s*(?:받기|다운|다운로드)|업로드\s*양식|HTML\s*(?:저장|다운)|export)/i;
const DOWNLOAD_EXCLUDE_RE = /(복원|불러오기|가져오기|초기화|삭제|비우기|양식\s*관리|양식\s*적용|양식\s*선택|폴더|경로|열기|탐색기)/i;
const UPLOAD_RE = /(업로드|불러오기|가져오기|복원|임포트|import|엑셀\s*파일\s*선택)/i;
const UPLOAD_EXCLUDE_RE = /(초기화|삭제|비우기|양식)/i;
const FILTER_RESET_RE = /(필터\s*초기화|검색\s*\/?\s*필터\s*초기화|입력칸\s*비우기|입력\s*초기화)/i;
const DANGER_RE = /(삭제|비우기|제거|초기화)/i;
const PRIMARY_TEXT_RE = /^(?:[+➕💾⚡🌐✓✔📝✨]\s*)?(?:저장|저장하기|저장\/반영|즉시\s*저장|변경사항\s*저장(?:하기)?(?:\s*\(Ctrl\+S\))?|전체\s*수정사항\s*저장|적용|적용하기|적용\s*및\s*닫기|등록|추가|경로\s*추가|신규\s*(?:상품|제품).*등록|신규\s*제품\s*저장하기|새\s*질문\s*(?:등록|추가)|제품\s*리스트에\s*등록하기|자동\s*변환기\s*실행|목표\s*매출\s*저장.*|확인|생성)$/i;
const SECONDARY_TEXT_RE = /^(?:[↺🔄⚙️✏️📋🔍✖✕📁📂]\s*)?(?:취소|닫기|수정|복사|설정|관리|미리보기|인쇄|양식\s*선택|양식\s*적용|상품등록\s*양식\s*관리|참고업체\s*추가|과거\s*발주이력\s*수동추가|공급가\s*행\s*추가|거래처\s*목록\s*관리.*)$/i;
function isFolderOpenButton(el, txt) {
if (FOLDER_OPEN_RE.test(txt)) return true;
const meta = (el.getAttribute('onclick') || '') + ' ' + (el.getAttribute('title') || '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('data-path') || '') + ' ' + (el.getAttribute('data-folder') || '');
if (FOLDER_ATTR_RE.test(meta) && !/export|backup|excel|xlsx|ppt|json/i.test(meta + ' ' + txt)) return true;

return false;
}








function shouldSkipButton(el) {
if (!el || el.nodeType !== 1) return true;
if (el.getAttribute('data-z-v93-ignore') === '1' || el.getAttribute('data-z-v93-tab') === '1') return true;
if (el.closest('.zalnet-logo-modal-backdrop, #zalnet-logo-modal, .ui-subtab-group, #quickTabsBar')) return true;
const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();








const cls = String(el.className || '');
if (SKIP_CLASS_RE.test(cls) || BIG_BOX_CLASS_RE.test(cls)) return true;
const isLabel = el.tagName === 'LABEL';
if (isLabel && !el.querySelector('input[type="file"]') && !/\bbtn\b/i.test(cls)) return true;
const alphaNumKor = txt.replace(/[^0-9A-Za-z가-힣]/g, '');
if (alphaNumKor.length === 0 || txt.length > 36) return true;
if (el.querySelector('h1, h2, h3, h4, p, table')) return true;
if (/\brounded-full\b/.test(cls) && !/\bbtn\b/i.test(cls)) {
if (!UPLOAD_RE.test(txt) && !DOWNLOAD_RE.test(txt) && !DANGER_RE.test(txt)) return true;
}
return false;
}
function detectRole(el) {
const cls = String(el.className || '');
const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
if (isFolderOpenButton(el, txt)) return 'secondary';
if (FILTER_RESET_RE.test(txt) || /\bbtn-reset-filter\b/i.test(cls)) return 'secondary';
if (DANGER_RE.test(txt) || /\bbtn-danger\b/i.test(cls)) return 'danger';
if (DOWNLOAD_RE.test(txt) && !DOWNLOAD_EXCLUDE_RE.test(txt)) return 'download';
if ((UPLOAD_RE.test(txt) || el.querySelector('input[type="file"]')) && !UPLOAD_EXCLUDE_RE.test(txt)) return 'upload';
if (/\bbtn-primary\b/i.test(cls) || PRIMARY_TEXT_RE.test(txt)) return 'primary';
if (/\b(?:btn-secondary|btn-outline)\b/i.test(cls) || SECONDARY_TEXT_RE.test(txt) || el.hasAttribute('data-close-modal')) return 'secondary';
return '';
}
function detectSize(el) {
const cls = String(el.className || '');
if (el.closest('table, tbody, td, tr') || /\bbtn-xs\b/i.test(cls)) return 'xs';
if (/\b(?:btn-sm|!h-8|h-7|h-8)\b/i.test(cls)) return 'sm';
if (el.closest('header, .modal-actions, .modal-footer')) return 'md';
if (/\b(?:btn-std|btn-lg|h-9|h-10)\b/i.test(cls)) return 'md';
return 'sm';
}
function syncButtons() {
const els = document.querySelectorAll('button, label');
for (let i = 0; i < els.length; i++) {
const el = els[i];
if (el._zV93Done) continue;
el._zV93Done = true;
if (el.closest('tbody')) continue;
if (shouldSkipButton(el)) continue;
const role = detectRole(el);
if (!role) continue;
el.setAttribute('data-z-v93-role', role);
const cls = String(el.className || '');
if (!/\bw-full\b/.test(cls)) {
el.setAttribute('data-z-v93-size', detectSize(el));
}
}
}
function syncInputsAndKpis() {
const inputs = document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="color"]):not([type="range"]):not([type="hidden"]), select');
for (let i = 0; i < inputs.length; i++) {
const inp = inputs[i];
if (inp._zV93InpDone) continue;
inp._zV93InpDone = true;
if (inp.closest('tbody, .zalnet-logo-modal-backdrop, #zalnet-logo-modal, .btn-header-date-wrap')) continue;
if (inp.id === 'leadTimeInput' || /\bw-(?:10|11|12|14|16)\b/.test(String(inp.className || ''))) continue;
inp.setAttribute('data-z-v93-input', 'md');
}
const kpiNums = document.querySelectorAll('[id^="kpi"], [class*="kpi-card"]');
for (let i = 0; i < kpiNums.length; i++) {
const el = kpiNums[i];
if (el._zV93KpiDone) continue;
el._zV93KpiDone = true;
const card = el.classList.contains('kpi-card') ? el : el.closest('.rounded-xl, .rounded-2xl, .card, .kpi-card');
if (card && !card.querySelector('table')) {
card.setAttribute('data-z-v93-kpi', '1');
}
}
}
function applyAll() {
if (isApplying) return;
isApplying = true;
try {
syncAccentFromRoot();
const primaryBar = syncNavTabs();
syncHeaderAndSpacing(primaryBar);

syncButtons();
syncInputsAndKpis();
} finally {
if (bodyObserver) bodyObserver.takeRecords();
isApplying = false;
}
}
function scheduleDebouncedApply() {
if (debounceTimer) clearTimeout(debounceTimer);
debounceTimer = setTimeout(function() {
debounceTimer = null;
applyAll();
}, 150);
}
function initV93() {
applyAll();
setTimeout(applyAll, 220);
document.addEventListener('click', function(e) {
if (e.target && e.target.closest && e.target.closest('[data-z-v93-tab], .tab-btn, .nav-tab, .zalnet-balju-tab-btn, button[id^="mainTabBtn_"], #navTabDashboard, #navTabProducts')) {
setTimeout(function() {
const bar = syncNavTabs();
syncHeaderAndSpacing(bar);
}, 25);
}
}, true);
if (typeof MutationObserver !== 'undefined') {
bodyObserver = new MutationObserver(function(mutations) {
if (isApplying) return;
for (let i = 0; i < mutations.length; i++) {
const m = mutations[i];
if (m.type === 'childList' && m.addedNodes.length > 0) {
if (m.target && (m.target.tagName === 'TBODY' || (m.target.closest && m.target.closest('tbody')))) continue;
scheduleDebouncedApply();
return;
}
}
});
bodyObserver.observe(document.body, { childList: true, subtree: true });
new MutationObserver(syncAccentFromRoot).observe(document.documentElement, {
attributes: true,
attributeFilter: ['style', 'class', 'data-theme']
});
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV93);
else initV93();
})();
