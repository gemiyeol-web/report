
(function() {
const APP_ID = 'report';
const PREF_KEY = 'zalnet_app_theme_pref';
const DEFAULT_ACCENT = '#6366f1';
const DEFAULT_ACCENT_RGB = '99, 102, 241';
const DEFAULT_ICON_BG = 'linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)';
const DEFAULT_LIGHT_TEXT = '#4338ca';
const DEFAULT_DARK_TEXT = '#a5b4fc';
const APP_SVG_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83" fill="rgba(255,255,255,0.18)"/><path d="M22 12A10 10 0 0 0 12 2v10z" fill="rgba(255,255,255,0.34)"/></svg>';
const PALETTE_BY_HEX = {
'#f97316': { iconBg: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)', lightText: '#c2410c', darkText: '#fb923c' },
'#0ea5e9': { iconBg: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)', lightText: '#0369a1', darkText: '#38bdf8' },
'#8b5cf6': { iconBg: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)', lightText: '#6d28d9', darkText: '#a78bfa' },
'#10b981': { iconBg: 'linear-gradient(135deg, #34d399 0%, #059669 100%)', lightText: '#047857', darkText: '#34d399' },
'#f59e0b': { iconBg: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)', lightText: '#b45309', darkText: '#fbbf24' },
'#14b8a6': { iconBg: 'linear-gradient(135deg, #2dd4bf 0%, #0d9488 100%)', lightText: '#0f766e', darkText: '#2dd4bf' },
'#6366f1': { iconBg: 'linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)', lightText: '#4338ca', darkText: '#a5b4fc' },
'#f43f5e': { iconBg: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)', lightText: '#be123c', darkText: '#fb7185' },
'#64748b': { iconBg: 'linear-gradient(135deg, #64748b 0%, #334155 100%)', lightText: '#334155', darkText: '#94a3b8' }
};
let launcherTheme = null;
function getSystemTheme() {
return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
}
function getSavedPref() {
try {
const v = window.localStorage.getItem(PREF_KEY);
return (v === 'light' || v === 'dark' || v === 'sync') ? v : 'sync';
} catch (_) { return 'sync'; }
}
function applyAccentVars(payload) {
const root = document.documentElement;
const accent = (payload && payload.accent) || DEFAULT_ACCENT;
const rgb = (payload && payload.accentRgb) || DEFAULT_ACCENT_RGB;
const matched = PALETTE_BY_HEX[String(accent).toLowerCase()];
const iconBg = (payload && payload.iconBg) || (matched && matched.iconBg) || DEFAULT_ICON_BG;
const lightText = (payload && payload.accentTextLight) || (matched && matched.lightText) || DEFAULT_LIGHT_TEXT;
const darkText = (payload && payload.accentTextDark) || (matched && matched.darkText) || DEFAULT_DARK_TEXT;
root.style.setProperty('--z-accent', accent);
root.style.setProperty('--z-accent-rgb', rgb);
root.style.setProperty('--z-icon-bg', iconBg);
root.style.setProperty('--z-accent-text-light', lightText);
root.style.setProperty('--z-accent-text-dark', darkText);
root.style.setProperty('--z-accent-text', root.classList.contains('zalnet-dark') ? darkText : lightText);
}
function syncToggleUI(pref) {
document.querySelectorAll('.zalnet-theme-opt').forEach((btn) => {
const active = btn.getAttribute('data-theme-pref') === pref;
btn.classList.toggle('is-active', active);
btn.setAttribute('aria-pressed', active ? 'true' : 'false');
});
}
function syncChartJsTheme(isDark) {
if (typeof window.Chart === 'undefined') return;
const textColor = isDark ? '#cbd5e1' : '#334155';
const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)';
try {
window.Chart.defaults.color = textColor;
window.Chart.defaults.borderColor = gridColor;
const instances = window.Chart.instances ? Object.values(window.Chart.instances) : [];
instances.forEach((ch) => {
if (!ch || !ch.options) return;
if (ch.options.scales) {
Object.values(ch.options.scales).forEach((sc) => {
if (!sc) return;
if (sc.ticks) sc.ticks.color = textColor;
if (sc.grid) sc.grid.color = gridColor;
if (sc.title) sc.title.color = textColor;
});
}
if (ch.options.plugins && ch.options.plugins.legend && ch.options.plugins.legend.labels) {
ch.options.plugins.legend.labels.color = textColor;
}
try { ch.update('none'); } catch (_) {}
});
} catch (_) {}
}
function applyUnifiedTheme(prefOverride) {
const pref = prefOverride || getSavedPref();
const resolved = pref === 'sync' ? (launcherTheme || getSystemTheme()) : pref;
const isDark = resolved === 'dark';
const root = document.documentElement;
root.classList.toggle('zalnet-dark', isDark);
root.classList.toggle('zalnet-light', !isDark);
root.classList.toggle('dark', isDark);
root.setAttribute('data-zalnet-theme', resolved);
root.setAttribute('data-zalnet-pref', pref);
const lt = root.style.getPropertyValue('--z-accent-text-light') || DEFAULT_LIGHT_TEXT;
const dt = root.style.getPropertyValue('--z-accent-text-dark') || DEFAULT_DARK_TEXT;
root.style.setProperty('--z-accent-text', isDark ? dt : lt);
syncToggleUI(pref);
syncChartJsTheme(isDark);
}
window.setZalnetAppThemePref = function(pref) {
if (pref !== 'sync' && pref !== 'light' && pref !== 'dark') return;
try { window.localStorage.setItem(PREF_KEY, pref); } catch (_) {}
applyUnifiedTheme(pref);
};
function mountReportHeader() {
const h1 = document.querySelector('body > header h1');
if (!h1) return;
const leftGroup = h1.closest('header')?.querySelector('.h-16 > div:first-child');
if (leftGroup) {
const firstChild = leftGroup.firstElementChild;
if (firstChild && !firstChild.contains(h1) && firstChild.classList.contains('bg-blue-600')) {
firstChild.setAttribute('data-zalnet-legacy-icon-hidden', '1');
}
}
const sub = document.getElementById('headerDatasetStatus');
if (sub) sub.style.display = 'none';
if (h1.querySelector('.zalnet-series-title-col')) return;
const rawTitle = (h1.textContent || '잘넷 매출분석기').replace(/\s+/g, ' ').trim();
const words = rawTitle.match(/^(\S+)(\s+[\s\S]+)$/);
const nameRow = document.createElement('span');
nameRow.className = 'zalnet-series-name-row';
if (words) {
const w1 = document.createElement('span');
w1.className = 'zalnet-title-accent-word';
w1.textContent = words[1];
const wRest = document.createElement('span');
wRest.className = 'zalnet-title-rest-word';
wRest.textContent = words[2];
nameRow.appendChild(w1);
nameRow.appendChild(wRest);
} else {
const w1 = document.createElement('span');
w1.className = 'zalnet-title-accent-word';
w1.textContent = rawTitle;
nameRow.appendChild(w1);
}
const eyebrow = document.createElement('span');
eyebrow.className = 'zalnet-series-eyebrow';
eyebrow.innerHTML = '<span>ZALNET SUITE</span><span>·</span><span class="zalnet-series-eyebrow-cat">ANALYTICS</span>';
const titleCol = document.createElement('span');
titleCol.className = 'zalnet-series-title-col';
titleCol.appendChild(eyebrow);
titleCol.appendChild(nameRow);
const iconWrap = document.createElement('span');
iconWrap.className = 'zalnet-app-icon-squircle';
iconWrap.setAttribute('aria-hidden', 'true');
iconWrap.innerHTML = APP_SVG_ICON;
h1.innerHTML = '';
h1.className = 'zalnet-branded-title';
h1.appendChild(iconWrap);
h1.appendChild(titleCol);
}
function mountThemeSwitcher() {
document.querySelectorAll('.zalnet-theme-switch').forEach((el) => el.remove());
const wrap = document.createElement('div');
wrap.id = 'zalnet-theme-switch';
wrap.className = 'zalnet-theme-switch';
wrap.setAttribute('role', 'group');
wrap.setAttribute('aria-label', '앱 테마 설정');
wrap.title = '연동: 런처 테마 따라가기 / 라이트·다크: 이 앱만 개별 지정';
wrap.innerHTML =
'<button type="button" class="zalnet-theme-opt" data-theme-pref="sync" onclick="setZalnetAppThemePref(\'sync\')">연동</button>' +
'<button type="button" class="zalnet-theme-opt" data-theme-pref="light" onclick="setZalnetAppThemePref(\'light\')" title="라이트 모드">☀</button>' +
'<button type="button" class="zalnet-theme-opt" data-theme-pref="dark" onclick="setZalnetAppThemePref(\'dark\')" title="다크 모드">🌙</button>';
const rightSlot = document.querySelector('body > header .h-16 > div:last-child');
if (rightSlot) rightSlot.appendChild(wrap);
syncToggleUI(getSavedPref());
}
function initReportSkin() {
mountReportHeader();
mountThemeSwitcher();
syncChartJsTheme(document.documentElement.classList.contains('zalnet-dark'));
}
if (window.__ZALNET_INITIAL_THEME__) {
if (window.__ZALNET_INITIAL_THEME__.theme === 'dark' || window.__ZALNET_INITIAL_THEME__.theme === 'light') {
launcherTheme = window.__ZALNET_INITIAL_THEME__.theme;
}
applyAccentVars(window.__ZALNET_INITIAL_THEME__);
} else {
applyAccentVars(null);
}
applyUnifiedTheme();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initReportSkin);
else initReportSkin();
window.addEventListener('message', function(ev) {
const msg = ev.data;
if (!msg || typeof msg !== 'object') return;
if (msg.type === 'ZALNET_THEME_SYNC' && ev.source === window.parent) {
if (msg.theme === 'dark' || msg.theme === 'light') launcherTheme = msg.theme;
applyAccentVars(msg);
applyUnifiedTheme();
}
});
if (window.matchMedia) {
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function() {
if (getSavedPref() === 'sync' && !launcherTheme) applyUnifiedTheme('sync');
});
}
try {
if (window.parent && window.parent !== window) {
window.parent.postMessage({ type: 'ZALNET_THEME_REQUEST', appId: APP_ID }, '*');
}
} catch (_) {}
})();
