
(function() {
const SKIP_ANCESTOR = '#zalnet-side-logo-dock, #zalnet-brand-logo-modal, .zalnet-theme-switch, .nav-tabs, [role="tablist"], [data-z-io-skip="1"]';
const DROPZONE_RE = /dropzone|drop-zone|upload-area|upload-box|file-drop|drag-drop/i;
const EXCLUDE_TEXT_RE = /폴더\s*열기|경로\s*복원|기본\s*경로|기본값\s*복원|백업\s*관리|업로드\s*이력|다운로드\s*이력|업로드\s*내역|다운로드\s*내역|초기화|삭제|제거|비우기|정리|취소|닫기|로고/;
const PRIORITY_DOWNLOAD_RE = /다운로드|내보내기|양식\s*받기|템플릿\s*받기|양식\s*다운|템플릿\s*다운|\bdownload\b|\bexport\b/i;
const UPLOAD_TEXT_RE = /업로드|불러오기|가져오기|복구|(?:백업|데이터|json|파일)\s*복원|파일\s*선택|파일선택|엑셀\s*등록|파일\s*등록|파일\s*열기|\bupload\b|\bimport\b/i;
const DOWNLOAD_TEXT_RE = /(?:엑셀|excel|xlsx|csv|ppt|pptx|pdf|json|html|파일|보고서|리포트|발주서|견적서|백업)\s*(?:저장|출력|생성|변환|다운)|^백업$|데이터\s*백업|전체\s*백업|백업\s*생성/i;
const UPLOAD_ATTR_RE = /upload|import|restore|loadBackup|triggerFile|pickFile|openFile/i;
const DOWNLOAD_ATTR_RE = /download|export|saveExcel|saveWorkbook|exportExcel|exportPpt|exportJson|backup/i;
function cleanText(el) {
const raw = (el.textContent || el.value || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, ' ');
return raw.replace(/\s+/g, ' ').trim();
}
function isTabLike(el) {
if (el.getAttribute('role') === 'tab') return true;
const cls = typeof el.className === 'string' ? el.className : '';
return /(?:^|\s)(?:nav-tab|tab-btn|tab-item)(?:\s|$)/i.test(cls);
}
function isLargeDropzone(el) {
const cls = (typeof el.className === 'string' ? el.className : '') + ' ' + (el.id || '');
if (DROPZONE_RE.test(cls)) return true;
if (el.tagName !== 'BUTTON' && el.tagName !== 'INPUT') {
const rect = el.getBoundingClientRect();
if (rect.height > 56 || rect.width > 360) return true;
}
return false;
}
function isFileInputLabel(el) {
if (el.tagName !== 'LABEL') return false;
if (el.querySelector('input[type="file"]')) return true;
const forId = el.getAttribute('for');
if (forId) {
const target = document.getElementById(forId);
if (target && target.tagName === 'INPUT' && target.type === 'file') return true;
}
return false;
}
function classifyElement(el) {
if (!el || el.nodeType !== 1) return null;
if (el.closest(SKIP_ANCESTOR)) return null;
if (isTabLike(el) || isLargeDropzone(el)) return null;
const text = cleanText(el);
const meta = ((el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '')).trim();
const onclick = el.getAttribute('onclick') || '';
const checkText = text || meta;
if (!checkText && !el.hasAttribute('download') && !isFileInputLabel(el)) return null;
if (text.length > 34) return null;
if (EXCLUDE_TEXT_RE.test(checkText)) return null;
if (el.tagName === 'A' && el.hasAttribute('download')) return 'download';
if (PRIORITY_DOWNLOAD_RE.test(checkText)) return 'download';
if (UPLOAD_TEXT_RE.test(checkText)) return 'upload';
if (isFileInputLabel(el)) return 'upload';
if (DOWNLOAD_TEXT_RE.test(checkText)) return 'download';
if (text.length <= 4) {
if (UPLOAD_ATTR_RE.test(onclick) || UPLOAD_ATTR_RE.test(meta)) return 'upload';
if (DOWNLOAD_ATTR_RE.test(onclick) || DOWNLOAD_ATTR_RE.test(meta)) return 'download';
}
return null;
}
const ioSelector = 'button, a[download], a[onclick], a[class*="btn"], label, input[type="button"], input[type="submit"]';
function applyIoButtonColors(root) {
const scope = root && root.nodeType === 1 ? root : document;
const nodes = Array.from(scope.querySelectorAll(ioSelector));
if (scope.matches?.(ioSelector)) nodes.unshift(scope);
for (let i = 0; i < nodes.length; i++) {
const el = nodes[i];
if (el.tagName === 'LABEL' && !isFileInputLabel(el)) {
const cls = typeof el.className === 'string' ? el.className : '';
if (!/btn|button|cursor-pointer|rounded/i.test(cls)) continue;
}
const role = classifyElement(el);
if (role) {
if (el.getAttribute('data-z-io-btn') !== role) {
el.setAttribute('data-z-io-btn', role);
}
if (el.hasAttribute('data-z-cf')) el.removeAttribute('data-z-cf');
if (el.hasAttribute('data-z-cb')) el.removeAttribute('data-z-cb');
} else if (el.hasAttribute('data-z-io-btn')) {
el.removeAttribute('data-z-io-btn');
}
}
}
function initIoButtons() {
  applyIoButtonColors(document);
  const roots = new Set();
  let timer;
  function flush() {
    timer = null;
    for (const el of roots) {
      if (!el.isConnected) continue;
      let parent = el.parentElement;
      while (parent && !roots.has(parent)) parent = parent.parentElement;
      if (!parent) applyIoButtonColors(el);
    }
    roots.clear();
  }
  new MutationObserver(records => {
    for (const m of records) {
      const button = m.target.closest?.(ioSelector);
      if (button) roots.add(button);
      else for (const el of m.addedNodes) if (el.nodeType === 1 && el.namespaceURI === document.documentElement.namespaceURI) roots.add(el);
    }
    if (roots.size && !timer) timer = setTimeout(flush, 90);
  }).observe(document.body, {childList:true, subtree:true});
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initIoButtons);
else initIoButtons();
})();
