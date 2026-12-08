import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, collectionGroup, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy, writeBatch } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const app = initializeApp({apiKey:'AIzaSyB687002gHy4FQgqZVOsC-NwebobnpmDXg',authDomain:'beanoners-3273b.firebaseapp.com',projectId:'beanoners-3273b',appId:'1:82042441784:web:c0562e578118507b1456cd'});
const auth = getAuth(app), db = getFirestore(app);

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)};
const todayS=()=>ymd(new Date());
const dday=s=>Math.round((parse(s)-parse(todayS()))/864e5);
const ddTxt=n=>n===0?'D-Day':n>0?'D-'+n:'D+'+(-n);
const WD='일월화수목금토';
const fmtD=s=>{const d=parse(s);return (d.getMonth()+1)+'월 '+d.getDate()+'일 ('+WD[d.getDay()]+')'};
const now=()=>Date.now();
const endOf=e=>(e.endDate&&e.endDate>=e.date)?e.endDate:e.date;
const covers=(e,d)=>e.date<=d&&d<=endOf(e);
const rangeTxt=e=>endOf(e)===e.date?fmtD(e.date):fmtD(e.date)+' ~ '+fmtD(endOf(e));
const ongoing=e=>covers(e,todayS());
const status=e=>ongoing(e)?(endOf(e)===e.date?'D-Day':'진행 중'):(todayS()>endOf(e)?'종료':ddTxt(dday(e.date)));
const soon=e=>ongoing(e)||(dday(e.date)>=0&&dday(e.date)<=3);

let me='',events=[],sups=[],itemsBy={},cur=null,ym=new Date(),pick=null,loaded=false;
ym.setDate(1);
const imgCache={};

const note=t=>{$('#note').textContent=t||''};
function setTab(t){
  document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===t||(t==='ev'&&b.dataset.tab==='cal'))));
  $('#vCal').hidden=t!=='cal';$('#vEv').hidden=t!=='ev';$('#vSup').hidden=t!=='sup';
  if(t!=='ev')cur=null;
  window.scrollTo(0,0);
}
document.querySelectorAll('nav.tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));

const stats=eid=>{const it=itemsBy[eid]||[];const done=it.filter(i=>i.checked).length;return{total:it.length,done,miss:it.length-done}};

async function loadImgs(){
  for(const el of document.querySelectorAll('img[data-img]')){
    const id=el.dataset.img;if(!id||el.src)continue;
    try{
      if(!imgCache[id]){imgCache[id]=getDoc(doc(db,'images',id)).then(s=>s.exists()?'data:image/jpeg;base64,'+s.data().data:'')}
      const u=await imgCache[id];if(u)el.src=u;else el.replaceWith(Object.assign(document.createElement('span'),{textContent:'사진 없음'}));
    }catch(e){console.error(e)}
  }
}
function renderAlerts(){
  $('#alerts').innerHTML=events.filter(e=>soon(e)&&stats(e.id).miss>0).map(e=>{const s=stats(e.id);
    return `<div class="alert"><span><b>${status(e)} 체크 누락</b> · ${esc(e.name)} — 아직 ${s.miss}개 비품을 챙기지 않았어요.</span><button class="warn" data-open="${esc(e.id)}">확인하기</button></div>`}).join('');
}
function evRow(e){
  const s=stats(e.id),n=dday(e.date),sn=soon(e);
  const p=!s.total?`<span class="pill">${status(e)}</span>`:!s.miss?`<span class="pill ok">완료 ${s.done}/${s.total}</span>`:`<span class="pill ${sn?'bad':''}">${s.done}/${s.total}</span>`;
  return `<button class="erow card" data-open="${esc(e.id)}"><span class="d">${esc(rangeTxt(e))}</span><span class="t">${esc(e.name)}</span>${p}</button>`;
}
function renderCal(){
  $('#ym').textContent=ym.getFullYear()+'년 '+(ym.getMonth()+1)+'월';
  const start=new Date(ym);start.setDate(1-start.getDay());
  const t=todayS();let h=[...WD].map(w=>`<div class="wd">${w}</div>`).join('');
  const last=new Date(ym.getFullYear(),ym.getMonth()+1,0);const cells=Math.ceil((ym.getDay()+last.getDate())/7)*7;
  for(let i=0;i<cells;i++){const d=new Date(start);d.setDate(start.getDate()+i);const s=ymd(d);
    const evs=events.filter(e=>covers(e,s));
    h+=`<button class="day${d.getMonth()!==ym.getMonth()?' out':''}${s===t?' today':''}${s===pick?' pick':''}" data-day="${s}" aria-label="${esc(fmtD(s))} 행사 ${evs.length}개"><span class="n">${d.getDate()}</span>${evs.map(e=>{const st=stats(e.id);return `<span class="ev${st.miss&&soon(e)?' bad':''}">${esc(e.name)}</span>`}).join('')}</button>`;}
  $('#cal').innerHTML=h;
  if(pick){const l=events.filter(e=>covers(e,pick));$('#dayTitle').textContent=fmtD(pick);
    $('#dayList').innerHTML=l.length?l.map(evRow).join(''):'<div class="empty">이 날은 행사가 없어요. 오른쪽 위 버튼으로 추가하세요.</div>';$('#dayList').hidden=false}
  else{$('#dayTitle').textContent='행사';$('#dayList').innerHTML='';$('#dayList').hidden=true}
  const up=events.filter(e=>todayS()<=endOf(e)).slice(0,10);
  $('#upList').innerHTML=up.length?up.map(evRow).join(''):`<div class="empty">${loaded?'예정된 행사가 없어요. 날짜를 누르고 행사를 추가하세요.':'불러오는 중…'}</div>`;
}
function groupBy(list){const g={};list.forEach(i=>{(g[i.cat||'기타']??=[]).push(i)});return g}
function itemHTML(i,mode){
  const th=i.img?`<img data-img="${esc(i.img)}" alt="">`:'사진 없음';
  const sub=[i.qty?'수량 '+esc(i.qty):'',mode==='ev'&&i.checked&&i.by?'✓ '+esc(i.by):''].filter(Boolean).join(' · ');
  const urgent=mode==='ev'&&!i.checked&&cur&&dday(cur.date)<=1&&dday(cur.date)>=0;
  return `<div class="item${i.checked?' on':''}${urgent?' miss':''}">
  ${mode==='ev'?`<button class="chk" data-chk="${esc(i.id)}" aria-label="${esc(i.name)} 체크" aria-pressed="${!!i.checked}">${i.checked?'✓':''}</button>`:'<span></span>'}
  <button class="thumb" data-view="${esc(i.id)}" aria-label="${esc(i.name)} 사진 보기">${th}</button>
  <button class="iname" data-view="${esc(i.id)}"><b>${esc(i.name)}</b><small>${sub}</small></button>
  <button class="ghost" data-edit="${esc(i.id)}" aria-label="수정">⋯</button></div>`;
}
function renderEv(){
  if(!cur)return;const e=events.find(x=>x.id===cur.id);if(!e){setTab('cal');return}cur=e;
  $('#evName').textContent=e.name;$('#evMeta').textContent=rangeTxt(e)+' · '+status(e)+(e.place?' · '+e.place:'');
  const it=itemsBy[e.id]||[];const s=stats(e.id);
  $('#evBar').style.width=(s.total?s.done/s.total*100:0)+'%';
  $('#evCount').textContent=s.total?`${s.total}개 중 ${s.done}개 챙김${s.miss?` · 남은 비품 ${s.miss}개`:' · 모두 챙겼어요'}`:'아직 비품이 없어요.';
  const n=dday(e.date);
  $('#evWarn').innerHTML=s.miss&&soon(e)?`<div class="alert" style="margin-top:10px"><span><b>${status(e)}</b> · 미체크 비품 ${s.miss}개가 있어요. 빨간 테두리 항목을 먼저 챙기세요.</span></div>`:'';
  const list=$('#onlyMiss').checked?it.filter(i=>!i.checked):it;const g=groupBy(list);
  $('#items').innerHTML=Object.keys(g).length?Object.entries(g).map(([c,l])=>`<div class="cat">${esc(c)} · ${l.length}</div>`+l.map(i=>itemHTML(i,'ev')).join('')).join(''):`<div class="empty">${it.length?'모든 비품을 챙겼어요.':'비품을 추가하세요.'}</div>`;
  loadImgs();
}
function renderSup(){
  const g=groupBy(sups);
  $('#sups').innerHTML=sups.length?Object.entries(g).map(([c,l])=>`<div class="cat">${esc(c)} · ${l.length}</div>`+l.map(i=>itemHTML(i,'sup')).join('')).join(''):`<div class="empty" style="margin-top:16px">${loaded?'기본 비품이 없어요. 자주 챙기는 비품을 추가해두면 새 행사마다 자동으로 들어갑니다.':'불러오는 중…'}</div>`;
  loadImgs();
}
function renderAll(){renderAlerts();renderCal();renderEv();renderSup()}

/* dialogs */
const ov=$('#ov'),dlg=$('#dlg');
function open(html){dlg.innerHTML=html;ov.hidden=false;const f=dlg.querySelector('input,button');f&&f.focus()}
function close(){ov.hidden=true;dlg.innerHTML=''}
ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-close]'))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)close()});
function ask(msg,ok,cb){open(`<h3>${esc(msg)}</h3><div class="row"><button data-close>취소</button><button class="warn" id="yes">${esc(ok)}</button></div>`);$('#yes').onclick=async()=>{close();await cb()}}
function err(e){note('저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도하세요.');console.error(e)}
const cats=()=>[...new Set([...sups,...Object.values(itemsBy).flat()].map(i=>i.cat).filter(Boolean))];
const newId=c=>doc(collection(db,c)).id;

function evForm(e){
  open(`<h3>${e?'행사 수정':'행사 추가'}</h3><form id="f">
  <label class="fld">행사 이름<input name="name" required maxlength="60" value="${esc(e?.name)}" placeholder="예: 성수 팝업 부스"></label>
  <label class="fld">시작일<input name="date" type="date" required value="${esc(e?.date||pick||todayS())}"></label>
  <label class="fld">종료일 (하루 행사면 시작일과 같게)<input name="endDate" type="date" required value="${esc(e?endOf(e):(pick||todayS()))}"></label>
  <label class="fld">장소 (선택)<input name="place" maxlength="60" value="${esc(e?.place)}"></label>
  ${e?'':`<label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" name="copy" checked> 기본 비품 ${sups.length}개를 체크리스트로 불러오기</label>`}
  <div class="row">${e?'<button type="button" class="ghost" id="del" style="color:var(--acc);margin-right:auto">행사 삭제</button>':''}<button type="button" data-close>취소</button><button class="pri">저장</button></div></form>`);
  $('#f').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);const d={name:f.get('name').trim(),date:f.get('date'),endDate:f.get('endDate')<f.get('date')?f.get('date'):f.get('endDate'),place:f.get('place').trim()};
    if(!d.name||!d.date)return;dlg.querySelector('.pri').disabled=true;
    try{if(e){await updateDoc(doc(db,'events',e.id),d);close()}else{
      const id=newId('events');await setDoc(doc(db,'events',id),{...d,createdAt:now()});close();
      if(f.get('copy')&&sups.length){const b=writeBatch(db);sups.forEach((s,i)=>b.set(doc(collection(db,'events',id,'items')),{name:s.name,cat:s.cat||'',qty:s.qty||'',img:s.img||'',order:i,checked:false,by:''}));await b.commit()}
      openEv(id)}}catch(x){err(x);close()}};
  if(e)$('#del').onclick=()=>ask(`'${e.name}' 행사와 체크리스트를 삭제할까요? 되돌릴 수 없어요.`,'삭제',async()=>{try{const b=writeBatch(db);(itemsBy[e.id]||[]).forEach(i=>b.delete(doc(db,'events',e.id,'items',i.id)));b.delete(doc(db,'events',e.id));await b.commit();setTab('cal')}catch(x){err(x)}});
}
async function shrink(file){
  const bm=await createImageBitmap(file);const k=Math.min(1,1024/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
  let q=.8,u;do{u=c.toDataURL('image/jpeg',q);q-=.15}while(u.length>800000&&q>.2);
  return u.split(',')[1];
}
function itemForm(eid,i){
  const cl=cats();
  open(`<h3>${i?'비품 수정':'비품 추가'}</h3><form id="f">
  <label class="fld">비품 이름<input name="name" required maxlength="60" value="${esc(i?.name)}"></label>
  <label class="fld">분류<input name="cat" list="cats" maxlength="30" value="${esc(i?.cat)}" placeholder="예: 진열, 홍보물, 소모품"><datalist id="cats">${cl.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
  <label class="fld">수량 (선택)<input name="qty" maxlength="20" value="${esc(i?.qty)}" placeholder="예: 2개, 1박스"></label>
  <label class="fld">사진<input name="img" type="file" accept="image/*"></label>
  ${i?.img?`<img class="big" data-img="${esc(i.img)}" alt="" style="max-height:180px"><label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" name="noimg"> 사진 지우기</label>`:''}
  <div class="row">${i?'<button type="button" class="ghost" id="del" style="color:var(--acc);margin-right:auto">삭제</button>':''}<button type="button" data-close>취소</button><button class="pri">저장</button></div></form>`);
  loadImgs();
  const path=eid?['events',eid,'items']:['supplies'];
  $('#f').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);const btn=dlg.querySelector('.pri');btn.disabled=true;
    const d={name:f.get('name').trim(),cat:f.get('cat').trim(),qty:f.get('qty').trim()};if(!d.name){btn.disabled=false;return}
    try{const file=f.get('img');
      if(file&&file.size){btn.textContent='사진 올리는 중…';const data=await shrink(file);const iid=newId('images');await setDoc(doc(db,'images',iid),{data,at:now()});d.img=iid}
      else if(f.get('noimg'))d.img='';
      const list=eid?(itemsBy[eid]||[]):sups;
      if(i)await updateDoc(doc(db,...path,i.id),d);
      else await setDoc(doc(collection(db,...path)),{img:'',...d,order:Math.max(-1,...list.map(x=>x.order||0))+1,...(eid?{checked:false,by:''}:{})});
      close()}catch(x){err(x);close()}};
  if(i)$('#del').onclick=()=>ask(`'${i.name}'을(를) 삭제할까요?`,'삭제',async()=>{try{await deleteDoc(doc(db,...path,i.id))}catch(x){err(x)}});
}
function viewItem(i){
  open(`<h3>${esc(i.name)}</h3>${i.img?`<img class="big" data-img="${esc(i.img)}" alt="${esc(i.name)} 사진">`:'<div class="empty">등록된 사진이 없어요. ⋯ 버튼으로 사진을 올릴 수 있어요.</div>'}
  <div style="margin-top:10px;color:var(--mute)">${esc([i.cat,i.qty&&'수량 '+i.qty,cur&&i.checked&&i.by&&'✓ '+i.by+' 님이 챙김'].filter(Boolean).join(' · '))}</div>
  <div class="row">${cur?`<button class="${i.checked?'':'pri'}" id="tg">${i.checked?'체크 해제':'챙겼어요 ✓'}</button>`:''}<button data-close>닫기</button></div>`);
  loadImgs();
  const tg=$('#tg');if(tg)tg.onclick=()=>{toggle(i);close()};
}
async function toggle(i){
  if(!cur)return;const v=!i.checked;
  try{await updateDoc(doc(db,'events',cur.id,'items',i.id),{checked:v,by:v?me:'',at:now()})}catch(x){err(x)}
}
function openEv(id){const e=events.find(x=>x.id===id);cur=e||{id,name:'',date:todayS()};$('#onlyMiss').checked=false;setTab('ev');renderEv()}

document.addEventListener('click',e=>{
  const o=e.target.closest('[data-open]');if(o){openEv(o.dataset.open);return}
  const d=e.target.closest('[data-day]');if(d){pick=pick===d.dataset.day?null:d.dataset.day;renderCal();return}
  const inEv=!$('#vEv').hidden,list=inEv?(cur&&itemsBy[cur.id]||[]):sups,eid=inEv?cur?.id:null;
  const c=e.target.closest('[data-chk]');if(c){const i=list.find(x=>x.id===c.dataset.chk);i&&toggle(i);return}
  const v=e.target.closest('[data-view]');if(v){const i=list.find(x=>x.id===v.dataset.view);i&&viewItem(i);return}
  const ed=e.target.closest('[data-edit]');if(ed){const i=list.find(x=>x.id===ed.dataset.edit);i&&itemForm(eid,i)}
});
$('#prev').onclick=()=>{ym.setMonth(ym.getMonth()-1);renderCal()};
$('#next').onclick=()=>{ym.setMonth(ym.getMonth()+1);renderCal()};
$('#todayBtn').onclick=()=>{ym=new Date();ym.setDate(1);pick=todayS();renderCal()};
$('#addEv').onclick=()=>evForm(null);
$('#evEdit').onclick=()=>cur&&evForm(cur);
$('#back').onclick=()=>setTab('cal');
$('#addItem').onclick=()=>cur&&itemForm(cur.id,null);
$('#addSup').onclick=()=>itemForm(null,null);
$('#onlyMiss').onchange=renderEv;
$('#resetAll').onclick=()=>cur&&ask('이 행사의 체크를 모두 해제할까요?','모두 해제',async()=>{try{const b=writeBatch(db);(itemsBy[cur.id]||[]).filter(i=>i.checked).forEach(i=>b.update(doc(db,'events',cur.id,'items',i.id),{checked:false,by:''}));await b.commit()}catch(x){err(x)}});
$('#finish').onclick=()=>{
  if(!cur)return;const it=itemsBy[cur.id]||[];const miss=it.filter(i=>!i.checked);
  if(miss.length){open(`<h3 style="color:var(--acc)">⚠ 아직 ${miss.length}개를 챙기지 않았어요</h3><ul class="misslist">${miss.map(i=>`<li>${esc(i.name)}${i.qty?' ('+esc(i.qty)+')':''}</li>`).join('')}</ul><div class="row"><button data-close>닫기</button><button class="warn" id="showMiss">미체크만 보기</button></div>`);
    $('#showMiss').onclick=()=>{$('#onlyMiss').checked=true;renderEv();close()}}
  else open(`<h3>모두 챙겼어요 ✓</h3><p>${it.length}개 비품 체크 완료. 잘 다녀오세요!</p><div class="row"><button class="pri" data-close>확인</button></div>`);
};

/* 가입 & 데이터 */
const toList=s=>s.docs.map(d=>({id:d.id,...d.data()}));
function start(){
  $('#join').hidden=true;$('#me').textContent=me;
  let gotE=false,gotS=false;const done=()=>{if(gotE&&gotS&&!loaded){loaded=true;note('')}};
  onSnapshot(query(collection(db,'events'),orderBy('date')),s=>{events=toList(s);gotE=true;done();renderAll()},x=>{note('행사 목록을 불러오지 못했어요.');console.error(x)});
  onSnapshot(collection(db,'supplies'),s=>{sups=toList(s).sort((a,b)=>(a.order||0)-(b.order||0));gotS=true;done();renderSup()},x=>console.error(x));
  onSnapshot(collectionGroup(db,'items'),s=>{const m={};s.docs.forEach(d=>{const eid=d.ref.parent.parent?.id;if(!eid)return;(m[eid]??=[]).push({id:d.id,...d.data()})});
    Object.values(m).forEach(l=>l.sort((a,b)=>(a.order||0)-(b.order||0)));itemsBy=m;renderAll()},x=>console.error(x));
}
$('#joinForm').onsubmit=async ev=>{ev.preventDefault();const f=new FormData(ev.target);const name=f.get('name').trim(),code=f.get('code').trim();
  if(!name||!code)return;const btn=ev.target.querySelector('button');btn.disabled=true;$('#joinErr').textContent='';
  try{const u=auth.currentUser||(await signInAnonymously(auth)).user;
    await setDoc(doc(db,'members',u.uid),{name,code,joinedAt:now()});me=name;start()}
  catch(x){$('#joinErr').textContent=x?.code==='permission-denied'?'팀 코드가 맞지 않아요. 다시 확인해 주세요.':'연결하지 못했어요. 인터넷 연결을 확인해 주세요.';console.error(x)}
  btn.disabled=false};
const stop=onAuthStateChanged(auth,async u=>{stop();
  if(u){try{const s=await getDoc(doc(db,'members',u.uid));if(s.exists()){me=s.data().name||'';start();return}}catch(e){}}
  note('');$('#join').hidden=false});
renderAll();
