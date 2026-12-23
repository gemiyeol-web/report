
(function() {
const IS_DARK_DEFAULT = false;
const ENABLE_CANVAS_FIX = true;
let isLightExporting = false;
function isDarkThemeOnPage() {
return document.documentElement.classList.contains('zalnet-dark');
}
function isDarkCanvasActive(canvas) {
if (window.__ZALNET_FORCE_LIGHT_CANVAS__ || isLightExporting) return false;
if (!isDarkThemeOnPage()) return false;
if (canvas && !canvas.isConnected) return false;
return true;
}
function parseCssColor(raw) {
const s = String(raw || '').trim().toLowerCase();
if (!s) return null;
const named = {
black: [0,0,0,1], navy: [0,0,128,1], darkblue: [0,0,139,1], midnightblue: [25,25,112,1],
dimgray: [105,105,105,1], dimgrey: [105,105,105,1], gray: [128,128,128,1], grey: [128,128,128,1],
darkslategray: [47,79,79,1], darkslategrey: [47,79,79,1], white: [255,255,255,1]
};
if (named[s]) return { r: named[s][0], g: named[s][1], b: named[s][2], a: named[s][3] };
if (s[0] === '#') {
const h = s.slice(1);
if (h.length === 3 || h.length === 4) {
return {
r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16),
a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1
};
}
if (h.length === 6 || h.length === 8) {
return {
r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
};
}
return null;
}
const m = s.match(/rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/);
if (!m) return null;
return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
}
function getLum(c) { return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }
function getSat(c) { return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b); }
function brightenChromaticForDark(c) {
const r = c.r / 255, g = c.g / 255, b = c.b / 255;
const max = Math.max(r, g, b), min = Math.min(r, g, b);
let h = 0, s = 0, l = (max + min) / 2;
const d = max - min;
if (d !== 0) {
s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
else if (max === g) h = ((b - r) / d + 2) / 6;
else h = ((r - g) / d + 4) / 6;
}
const nl = Math.min(0.80, Math.max(0.71, l + 0.32));
const ns = Math.min(0.95, Math.max(s, 0.70));
const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
const p = 2 * nl - q;
const hue2rgb = (t) => {
if (t < 0) t += 1;
if (t > 1) t -= 1;
if (t < 1 / 6) return p + (q - p) * 6 * t;
if (t < 1 / 2) return q;
if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
return p;
};
const nr = Math.round(hue2rgb(h + 1 / 3) * 255);
const ng = Math.round(hue2rgb(h) * 255);
const nb = Math.round(hue2rgb(h - 1 / 3) * 255);
return c.a < 1 ? ('rgba(' + nr + ',' + ng + ',' + nb + ',' + c.a + ')') : ('rgb(' + nr + ',' + ng + ',' + nb + ')');
}
function classifyHueTag(c) {
const r = c.r / 255, g = c.g / 255, b = c.b / 255;
const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
if (d === 0) return 'ink';
let h = 0;
if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
else if (max === g) h = ((b - r) / d + 2) * 60;
else h = ((r - g) / d + 4) * 60;
if (h >= 335 || h < 20) return 'rose';
if (h >= 20 && h < 65) return 'amber';
if (h >= 65 && h < 170) return 'green';
if (h >= 170 && h < 225) return 'blue';
if (h >= 225 && h < 262) return 'indigo';
return 'violet';
}
function isInjectedDarkColor(col) {
const s = String(col || '').trim().toLowerCase();
return s === '#e2e8f0' || s === '#cbd5e1' || s === '#f8fafc' || s === '#f3f4f6' ||
s === '#9ca0a8' || s === 'rgba(148, 163, 184, 0.16)' || s === 'rgba(148, 163, 184, 0.14)';
}
function saveOrigLightColor(obj, prop, fallbackLight) {
if (!obj) return;
const key = '__zOrig_' + prop;
if (obj[key] !== undefined) return;
const cur = obj[prop];
if (typeof cur === 'string' && cur.trim() && !isInjectedDarkColor(cur)) {
obj[key] = cur;
} else {
obj[key] = fallbackLight;
}
}
function applyChartThemeMode(ch, isDark) {
if (!ch || !ch.options) return;
const darkText = '#e2e8f0';
const darkGrid = 'rgba(148, 163, 184, 0.16)';
const lightText = '#334155';
const lightGrid = 'rgba(148, 163, 184, 0.22)';
saveOrigLightColor(ch.options, 'color', lightText);
ch.options.color = isDark ? darkText : ch.options.__zOrig_color;
if (ch.options.scales) {
Object.values(ch.options.scales).forEach((sc) => {
if (!sc) return;
if (!sc.ticks) sc.ticks = {};
saveOrigLightColor(sc.ticks, 'color', lightText);
sc.ticks.color = isDark ? darkText : sc.ticks.__zOrig_color;
if (sc.grid) { saveOrigLightColor(sc.grid, 'color', lightGrid); sc.grid.color = isDark ? darkGrid : sc.grid.__zOrig_color; }
if (sc.title) { saveOrigLightColor(sc.title, 'color', lightText); sc.title.color = isDark ? darkText : sc.title.__zOrig_color; }
if (sc.pointLabels) { saveOrigLightColor(sc.pointLabels, 'color', lightText); sc.pointLabels.color = isDark ? darkText : sc.pointLabels.__zOrig_color; }
if (sc.angleLines) { saveOrigLightColor(sc.angleLines, 'color', lightGrid); sc.angleLines.color = isDark ? darkGrid : sc.angleLines.__zOrig_color; }
});
}
const pl = ch.options.plugins;
if (pl) {
if (pl.legend && pl.legend.labels) { saveOrigLightColor(pl.legend.labels, 'color', lightText); pl.legend.labels.color = isDark ? darkText : pl.legend.labels.__zOrig_color; }
if (pl.title) { saveOrigLightColor(pl.title, 'color', '#0f172a'); pl.title.color = isDark ? '#f8fafc' : pl.title.__zOrig_color; }
if (pl.subtitle) { saveOrigLightColor(pl.subtitle, 'color', lightText); pl.subtitle.color = isDark ? darkText : pl.subtitle.__zOrig_color; }
if (pl.datalabels && typeof pl.datalabels.color === 'string') { saveOrigLightColor(pl.datalabels, 'color', '#0f172a'); pl.datalabels.color = isDark ? '#f8fafc' : pl.datalabels.__zOrig_color; }
}
if (ch.data && Array.isArray(ch.data.datasets)) {
ch.data.datasets.forEach((ds) => {
if (ds && ds.datalabels && typeof ds.datalabels.color === 'string') {
saveOrigLightColor(ds.datalabels, 'color', '#0f172a');
ds.datalabels.color = isDark ? '#f8fafc' : ds.datalabels.__zOrig_color;
}
});
}
}
function getChartForCanvas(canvas) {
if (!canvas || typeof window.Chart === 'undefined') return null;
try {
if (typeof window.Chart.getChart === 'function') {
const found = window.Chart.getChart(canvas);
if (found) return found;
}
const list = window.Chart.instances ? Object.values(window.Chart.instances) : [];
for (let i = 0; i < list.length; i++) {
if (list[i] && list[i].canvas === canvas) return list[i];
}
} catch (_) {}
return null;
}
function syncAllChartsTheme() {
if (!ENABLE_CANVAS_FIX || isLightExporting || typeof window.Chart === 'undefined') return;
const isDark = isDarkThemeOnPage();
try {
window.Chart.defaults.color = isDark ? '#e2e8f0' : '#334155';
window.Chart.defaults.borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.22)';
const instances = window.Chart.instances ? Object.values(window.Chart.instances) : [];
instances.forEach((ch) => {
if (!ch || !ch.canvas || !ch.canvas.isConnected) return;
applyChartThemeMode(ch, isDark);
try { ch.update('none'); } catch (_) {}
});
} catch (_) {}
}
if (ENABLE_CANVAS_FIX && typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.__zalnetDarkTextPatched) {
CanvasRenderingContext2D.prototype.__zalnetDarkTextPatched = true;
const origFillText = CanvasRenderingContext2D.prototype.fillText;
const origStrokeText = CanvasRenderingContext2D.prototype.strokeText;
const origDrawImage = CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.fillText = function() {
if (isDarkCanvasActive(this.canvas) && typeof this.fillStyle === 'string') {
const c = parseCssColor(this.fillStyle);
if (c && c.a >= 0.3) {
const lum = getLum(c), sat = getSat(c);
if (lum < 145) {
const prev = this.fillStyle;
if (sat <= 38) {
const alpha = c.a < 1 ? c.a : 1;
this.fillStyle = lum < 82
? (alpha < 1 ? 'rgba(248,250,252,' + alpha + ')' : '#f8fafc')
: (alpha < 1 ? 'rgba(203,213,225,' + alpha + ')' : '#cbd5e1');
} else {
this.fillStyle = brightenChromaticForDark(c);
}
try { return origFillText.apply(this, arguments); }
finally { this.fillStyle = prev; }
}
}
}
return origFillText.apply(this, arguments);
};
CanvasRenderingContext2D.prototype.strokeText = function() {
if (isDarkCanvasActive(this.canvas) && typeof this.strokeStyle === 'string') {
const c = parseCssColor(this.strokeStyle);
if (c && c.a >= 0.4 && getLum(c) > 215 && getSat(c) <= 35) {
const prev = this.strokeStyle;
this.strokeStyle = 'rgba(20, 21, 24, 0.92)';
try { return origStrokeText.apply(this, arguments); }
finally { this.strokeStyle = prev; }
}
}
return origStrokeText.apply(this, arguments);
};
function withLightChartSnapshot(canvas, fn) {
const chart = getChartForCanvas(canvas);
if (!chart) return fn(canvas, false);
isLightExporting = true;
window.__ZALNET_FORCE_LIGHT_CANVAS__ = true;
const prevDefColor = window.Chart && window.Chart.defaults ? window.Chart.defaults.color : undefined;
const prevDefBorder = window.Chart && window.Chart.defaults ? window.Chart.defaults.borderColor : undefined;
try {
if (window.Chart && window.Chart.defaults) {
window.Chart.defaults.color = '#334155';
window.Chart.defaults.borderColor = 'rgba(148, 163, 184, 0.22)';
}
applyChartThemeMode(chart, false);
try { chart.update('none'); } catch (_) {}
return fn(canvas, true);
} finally {
if (window.Chart && window.Chart.defaults) {
if (prevDefColor !== undefined) window.Chart.defaults.color = prevDefColor;
if (prevDefBorder !== undefined) window.Chart.defaults.borderColor = prevDefBorder;
}
window.__ZALNET_FORCE_LIGHT_CANVAS__ = false;
if (canvas.isConnected && isDarkThemeOnPage()) {
applyChartThemeMode(chart, true);
try { chart.update('none'); } catch (_) {}
}
isLightExporting = false;
}
}
function compositeOnWhiteCanvas(srcCanvas) {
if (!srcCanvas || srcCanvas.width <= 0 || srcCanvas.height <= 0) return srcCanvas;
const tmp = document.createElement('canvas');
tmp.width = srcCanvas.width;
tmp.height = srcCanvas.height;
const tctx = tmp.getContext('2d');
if (!tctx) return srcCanvas;
tctx.fillStyle = '#ffffff';
tctx.fillRect(0, 0, tmp.width, tmp.height);
origDrawImage.call(tctx, srcCanvas, 0, 0);
return tmp;
}
CanvasRenderingContext2D.prototype.drawImage = function(source) {
if (!isLightExporting && isDarkThemeOnPage() && source instanceof HTMLCanvasElement && this.canvas !== source) {
if (getChartForCanvas(source)) {
const self = this, args = arguments;
return withLightChartSnapshot(source, () => origDrawImage.apply(self, args));
}
}
return origDrawImage.apply(this, arguments);
};
if (typeof HTMLCanvasElement !== 'undefined' && !HTMLCanvasElement.prototype.__zalnetPptLightPatched) {
HTMLCanvasElement.prototype.__zalnetPptLightPatched = true;
const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
const origToBlob = HTMLCanvasElement.prototype.toBlob;
HTMLCanvasElement.prototype.toDataURL = function() {
if (!isLightExporting && isDarkThemeOnPage() && getChartForCanvas(this)) {
const args = arguments;
return withLightChartSnapshot(this, (c) => origToDataURL.apply(compositeOnWhiteCanvas(c), args));
}
return origToDataURL.apply(this, arguments);
};
if (typeof origToBlob === 'function') {
HTMLCanvasElement.prototype.toBlob = function() {
if (!isLightExporting && isDarkThemeOnPage() && getChartForCanvas(this)) {
const whiteBacked = withLightChartSnapshot(this, (c) => compositeOnWhiteCanvas(c));
return origToBlob.apply(whiteBacked, arguments);
}
return origToBlob.apply(this, arguments);
};
}
}
}
const SKIP_TAGS = new Set(['SCRIPT','STYLE','LINK','META','SVG','PATH','LINE','CIRCLE','RECT','POLYLINE','POLYGON','IMG','CANVAS','BR','HR','OPTION']);
const CONTAINER_TAGS = new Set(['DIV','SECTION','ARTICLE','ASIDE','MAIN','FORM','TABLE','THEAD','TBODY','TFOOT','TR','TD','TH','UL','OL','LI','HEADER','FOOTER','NAV','P','DL','DT','DD']);
function getEffectiveBg(el) {
let cur = el;
for (let i = 0; i < 8 && cur && cur.nodeType === 1; i++) {
const c = parseCssColor(window.getComputedStyle(cur).backgroundColor);
if (c && c.a >= 0.55) return c;
cur = cur.parentElement;
}
return { r: 13, g: 14, b: 16, a: 1 };
}
function clearDarkContrastAttrs() {
document.querySelectorAll('[data-z-cf],[data-z-cb]').forEach((el) => {
el.removeAttribute('data-z-cf');
el.removeAttribute('data-z-cb');
});
}
function checkSingleNode(el) {
if (!el || el.nodeType !== 1 || SKIP_TAGS.has(el.tagName)) return;
if (el.closest('#zalnet-side-logo-dock, .zalnet-app-icon-squircle, .zalnet-theme-switch, .zalnet-logo-modal-backdrop')) return;
const cs = window.getComputedStyle(el);
if (cs.display === 'none' || cs.visibility === 'hidden') return;
if (!IS_DARK_DEFAULT && CONTAINER_TAGS.has(el.tagName) && !el.hasAttribute('data-z-cb')) {
const ownBg = parseCssColor(cs.backgroundColor);
if (ownBg && ownBg.a >= 0.65) {
const bLum = getLum(ownBg), bSat = getSat(ownBg);
if (bSat <= 42 && bLum > 195) el.setAttribute('data-z-cb', bLum >= 242 ? 'surface' : 'subtle');
else if (bSat > 42 && bLum > 212) el.setAttribute('data-z-cb', 'tint');
}
}
if (el.hasAttribute('data-z-cf')) return;
const fg = parseCssColor(cs.color);
if (!fg || fg.a < 0.35) return;
const effBg = getEffectiveBg(el);
const bgLum = getLum(effBg), fgLum = getLum(fg), fgSat = getSat(fg);
if (bgLum < 95 && fgLum < 126) {
el.setAttribute('data-z-cf', fgSat <= 38 ? (fgLum < 80 ? 'ink' : 'sec') : classifyHueTag(fg));
} else if (bgLum > 195 && fgLum > 185) {
el.setAttribute('data-z-cf', 'dark-on-light');
}
}
function enforceDarkTextContrast(root) {
if (!document.body || !isDarkThemeOnPage()) return;
const scope = root && root.nodeType === 1 ? root : document.body;
if (scope !== document.body) checkSingleNode(scope);
const nodes = scope.querySelectorAll('*');
for (let i = 0; i < nodes.length; i++) checkSingleNode(nodes[i]);
}
let fullTimer = null;
let incTimer = null;
const pendingRoots = new Set();
function scheduleFullSync() {
clearTimeout(fullTimer);
pendingRoots.clear();
fullTimer = setTimeout(() => {
if (isDarkThemeOnPage()) {
enforceDarkTextContrast(document.body);
} else {
clearDarkContrastAttrs();
}
syncAllChartsTheme();
}, 120);
}
function scheduleIncrementalSync() {
clearTimeout(incTimer);
incTimer = setTimeout(() => {
if (!isDarkThemeOnPage()) { pendingRoots.clear(); return; }
if (pendingRoots.size > 35) {
pendingRoots.clear();
enforceDarkTextContrast(document.body);
} else {
const list = Array.from(pendingRoots);
pendingRoots.clear();
for (let i = 0; i < list.length; i++) {
if (list[i] && list[i].isConnected) enforceDarkTextContrast(list[i]);
}
}
if (ENABLE_CANVAS_FIX) syncAllChartsTheme();
}, 200);
}
function initContrastWatcher() {
scheduleFullSync();
setTimeout(syncAllChartsTheme, 450);
if (typeof MutationObserver !== 'undefined') {
new MutationObserver(() => {
scheduleFullSync();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-zalnet-theme'] });
if (document.body) {
new MutationObserver((mutations) => {
if (!isDarkThemeOnPage()) return;
let added = false;
for (let i = 0; i < mutations.length; i++) {
const nodes = mutations[i].addedNodes;
for (let j = 0; j < nodes.length; j++) {
if (nodes[j].nodeType === 1) {
pendingRoots.add(nodes[j]);
added = true;
}
}
}
if (added) scheduleIncrementalSync();
}).observe(document.body, { childList: true, subtree: true });
}
}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initContrastWatcher);
else initContrastWatcher();
})();
