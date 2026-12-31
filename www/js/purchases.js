(function(PVO){
  'use strict';
  const el=id=>document.getElementById(id);
  const dialog=el('receipts'),trigger=el('purchase-log'),list=el('receipt-items');
  let account=null;
  const labels={
    ru:['История покупок','Покупок пока нет','Ожидает синхронизации','Баланс','Закрыть','Только местные данные','Загрузка…','Техника','Вооружение','Патроны','Ракеты','Камуфляж','Кейс','Обвес','Ангар'],
    ua:['Історія покупок','Покупок поки немає','Очікує синхронізації','Баланс','Закрити','Лише локальні дані','Завантаження…','Техніка','Озброєння','Набої','Ракети','Камуфляж','Кейс','Обвіс','Ангар'],
    en:['Purchase history','No purchases yet','Pending sync','Balance','Close','Local data only','Loading…','Vehicle','Weapon','Ammo','Rockets','Camouflage','Case','Accessory','Garage']
  };
  const words=()=>labels[PVO.profile.settings.language]||labels.ru;
  const money=n=>'$'+Number(n).toLocaleString('en-US');
  function persist(a){
    try {localStorage.setItem(a.key,JSON.stringify({pending:a.pending,history:a.history}));}
    catch(error){console.warn('Purchase cache unavailable',error);}
  }
  function render(a){
    if(account!==a || !dialog.open) return;
    const t=words(), locale=({ru:'ru-RU',ua:'uk-UA',en:'en-US'})[PVO.profile.settings.language];
    const rows=Object.entries({...a.history,...a.pending}).sort((x,y)=>y[1].at-x[1].at);
    el('receipt-state').textContent=a.reading?t[6]:a.offline?t[5]:rows.length?'':t[1];
    list.replaceChildren();
    const fmt=new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'medium'});
    for(const [key,r] of rows){
      if(!Number.isFinite(r.at)) continue;
      const li=document.createElement('li'),desc=document.createElement('div'),sum=document.createElement('b');
      const small=(parent,value)=>{const line=document.createElement('small');line.textContent=value;parent.append(line);};
      const type=t[7+['vehicle','weapon','ammo','rocket','paint','case','kit','garage'].indexOf(r.type)];
      small(desc,fmt.format(r.at)+' · '+type+(a.pending[key]?' · '+t[2]:''));
      desc.append(r.name+(r.quantity>1?' × '+r.quantity:'')+(r.drop?' → '+r.drop:''));
      sum.textContent='−'+money(r.amount);
      small(sum,t[3]+' '+money(r.balance));
      li.append(desc,sum);list.append(li);
    }
  }
  const target=a=>firebase.firestore().collection('profiles').doc(a.uid);
  // The profile transaction commits each receipt together with its debit and item.
  function batch(uid){
    return account?.uid===uid ? {...account.pending} : {};
  }
  function committed(uid,rows){
    const a=account;
    if(!a || a.uid!==uid) return;
    Object.assign(a.history,rows);
    for(const id of Object.keys(rows)) delete a.pending[id];
    persist(a);
    render(a);
  }
  function bind(uid,rows){
    if(dialog.open) dialog.close();
    list.replaceChildren();
    el('receipt-user').textContent='';
    account=null;
    if(!uid) return;
    const key='sky:purchases:'+uid;
    let saved;
    try {saved=JSON.parse(localStorage.getItem(key));} catch{}
    account={uid,key,pending:{...saved?.pending,...rows},history:saved?.history||{}};
    return Object.keys(account.pending).length>0;
  }
  function add(type,id,name,amount,quantity=1,reward){
    const a=account;
    if(!a || !amount || PVO.recordingMode) return;
    const at=Math.round(PVO.daily.now());
    const key=at+'_'+Math.random().toString(36).slice(2);
    const row={type,id:String(id),name:String(name),quantity,amount,balance:PVO.profile.dollars,at,date:new Date(at).toISOString()};
    if(reward) {row.drop=reward.name;row.dropId=reward.id;}
    a.pending[key]=row;
    // Callers finish installing the purchased item synchronously.
    queueMicrotask(()=>{if(account===a) PVO.saveProfile('urgent');});
  }
  const translate=()=>{trigger.textContent=words()[0];};
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  translate();
  trigger.onclick=async()=>{
    const a=account;
    if(!a) return;
    const t=words();
    el('receipt-heading').textContent=t[0];
    el('receipt-close').setAttribute('aria-label',t[4]);
    el('receipt-user').textContent='UID '+a.uid;
    dialog.showModal();
    a.reading=true;
    render(a);
    try{
      const snap=await target(a).get();
      if(account!==a) return;
      Object.assign(a.history,snap.data()?.purchaseHistory||{});
      a.offline=snap.metadata.fromCache;
      persist(a);
    }catch{a.offline=true;}
    finally{a.reading=false;render(a);}
  };
  el('receipt-close').onclick=()=>dialog.close();
  window.addEventListener('keydown',e=>{
    if(dialog.open && e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();dialog.close();}
  },true);
  PVO.purchases={bind,add,batch,committed};
})(window.PVO);
