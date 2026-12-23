
(()=>{
const by=id=>document.getElementById(id),box=by('sheetPaste'),area=by('spText'),info=by('spInfo'),apply=by('spApply'),cancel=by('spCancel');
let kind,plan,busy=false;
function check(ok,msg){if(!ok)throw new Error(msg)}
function readTable(input){
 const rows=[];let row=[],field='',quoted=false;
 const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n';
  if(quoted){
   if(c!=='"')field+=c;
   else if(text[i+1]==='"'){field+='"';i++}
   else quoted=false;
  }else if(c==='"'&&!field)quoted=true;
  else if(c==='\t'||c==='\n'){
   row.push(field.trim());field='';
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else field+=c;
 }
 check(!quoted,'셀의 따옴표가 닫히지 않았습니다. 표 전체를 다시 복사해 주세요.');
 check(rows.length>1&&rows.some(r=>r.length>1),'열 제목과 데이터 행을 포함해 엑셀에서 두 열 이상 복사해 주세요.');
 return rows;
}
const clean=v=>String(v??'').replace(/\s/g,'');
function number(v,label,optional=false){
 let s=clean(v).replace(/[₩원]/g,'').replace(/^\((.*)\)$/,'-$1');
 if(s==='-'||(!s&&optional))return 0;
 check(/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(s),label+' 값을 숫자로 확인해 주세요.');
 const n=Number(s.replace(/,/g,''));check(Number.isFinite(n),label+' 값이 너무 큽니다.');return n;
}
function dateCell(v){
 const d=clean(v).replace(/년|월/g,'-').replace(/일$/,'').replace(/^(\d{4})(\d\d)(\d\d)$/,'$1-$2-$3');
 if(/^\d{5}$/.test(d))return Number(d);
 return d;
}
function validDay(s){const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s}
const makeSheet=rows=>XLSX.utils.aoa_to_sheet(rows);
function sharePaste(matrix,kind){
 const inventory=kind==='inventory'||kind==='stock';
 const id='inputMainExcel';
      ensureSheetJs();
 const wb=XLSX.utils.book_new();
 const name=inventory?('재고'):'납품출고처리현황';
 XLSX.utils.book_append_sheet(wb,makeSheet(matrix),name);
 const arrayBuffer=XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true});
 const size=arrayBuffer.byteLength;
 if(size>35*1024*1024)throw Error('공용 엑셀은 35MB까지 지원합니다.');
 window.parent.postMessage({type:'ZALNET_EXCEL_FILE_CAPTURED',appId:'report',
  fileName:(inventory?'재고':'납품출고')+'_붙여넣기.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',size,arrayBuffer,extraFileCount:0,
  descriptor:{inputKey:'id:'+id,id,inputLabel:inventory?'재고 표 붙여넣기':'출고 표 붙여넣기',name:'',explicitSlot:''}
 },'*',[arrayBuffer]);
}
function prepare(kind,rows){

 if(kind==='goal'){
  const h=rows.findIndex(row=>row.filter(x=>/^\d{1,2}월$/.test(x)).length>=6);
  check(h>=0,'1월부터 12월까지 월별 제목을 포함해 주세요.');
  const months=rows[h].map((v,i)=>/^\d{1,2}월$/.test(v)?i:-1).filter(i=>i>=0);
  for(const r of rows.slice(h+1))if(getTargetGroupNames().includes(normalizeGroupName(r[0])))for(const c of months)r[c]=number(r[c],rows[h][c],true);
  const result=parseTargetGoalMatrix(rows);
  check(Object.keys(result.goals).length,'등록된 품목그룹을 찾지 못했습니다.');
  return {summary:result.yearStr+'년 '+Object.keys(result.goals).length+'개월의 목표를 불러옵니다. 확인 후 목표 매출 저장을 눌러 주세요.',commit:()=>applyTargetGoals(result)}
 }
 const h=rows.slice(0,15).findIndex(row=>row.map(clean).includes('출고일자'));
 check(h>=0,'납품출고처리현황의 출고일자 열을 포함해 주세요.');
 const header=rows[h].map(clean),date=header.indexOf('출고일자');
 check(header.includes('출고수량')&&header.includes('금액(공급가)'),'출고수량과 금액(공급가) 열을 함께 복사해 주세요.');
 const matrix=[header];
 for(const [i,r] of rows.entries()){
  if(i<=h||[r[date],r[header.indexOf('반품')],r[0]].some(x=>/^<?(총계|합계|소계)>?$/.test(clean(x))))continue;
  const raw=dateCell(r[date]),day=normalizeExcelDate(raw);
  check(day&&validDay(day),(i+1)+'행 출고일자를 확인해 주세요.');
  r[date]=day;
  for(const label of ['출고수량','금액(공급가)','금액(부가세포함)','단가']){
   const c=header.indexOf(label);if(c>=0)r[c]=number(r[c],(i+1)+'행 '+label,label==='단가'||label==='금액(부가세포함)');
  }
  matrix.push(r)
 }
 const data=parseErpMatrix(matrix);
 check(data.length,'유효한 출고 행이 없습니다.');
 const months=new Set(data.map(r=>r.ym)),old=STATE.allRows.filter(r=>months.has(r.ym)).length;
 return {shared:header.some(x=>/^(품목코드|제품코드|상품코드|코드|품명|한글품명|제품명|상품명)$/.test(x))?matrix:null,summary:data.length.toLocaleString()+'건 · '+[...months].sort().join(', ')+' 전체 자료를 교체합니다. 기존 '+old.toLocaleString()+'건이 대체되고 해당 월 예상매출은 해제됩니다.',commit:async()=>{await applyErpRows(data);by('modalSettingsData').classList.add('hidden')}};
}
const config={"sales":["ERP 매출","납품출고처리현황의 열 제목부터 복사하세요. 출고일자, 출고수량, 금액(공급가)이 필요합니다. 해당 월 전체를 복사해 주세요."],"goal":["목표 매출","품목그룹과 1월~12월 열을 함께 복사하세요."]};
function reset(){
 plan=null;apply.textContent='표 확인';info.dataset.error='false';info.textContent='표를 확인한 뒤 반영할 수 있습니다.';
}
window.openSheetPaste=key=>{
 kind=key;const [title,hint]=config[key];
 by('spTitle').textContent=title+' · 엑셀 표 붙여넣기';by('spHint').textContent=hint;
 reset();area.value='';box.showModal();area.focus();
};
area.oninput=reset;
cancel.onclick=()=>box.close();
box.oncancel=e=>{if(busy)e.preventDefault()};
box.onclose=()=>{area.value='';plan=null};
box.addEventListener('keydown',e=>e.stopPropagation());
apply.onclick=async()=>{
 if(busy)return;
 try{
  if(!plan){
   plan=prepare(kind,readTable(area.value));
   info.dataset.error='false';info.textContent=plan.summary;apply.textContent='반영하기';return;
  }
  busy=apply.disabled=cancel.disabled=area.readOnly=true;
  const done=plan;
  await done.commit();box.close();
  if(done.shared&&window.parent!==window&&window.__ZALNET_INITIAL_THEME__){
   try{sharePaste(done.shared,kind)}catch(e){showToast('이 앱에는 반영했지만 공용 엑셀 전송 실패 · '+e.message,'warning')}
  }
 }catch(e){reset();info.dataset.error='true';info.textContent=e.message||'표를 처리하지 못했습니다.'}
 finally{busy=apply.disabled=cancel.disabled=area.readOnly=false}
};
})();
