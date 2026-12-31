(function (PVO) {
  'use strict';

  const DAY = 24*60*60*1000;
  const cycle = [
    {type:'cash', amount:7500},
    {type:'rounds', amount:1200},
    {type:'camo'},
    {type:'rockets', amount:20},
    {type:'cash', amount:18000},
    {type:'stock', amount:1600},
    {type:'rare'}
  ];
  const el=id=>document.getElementById(id);
  const layer=el('daily-layer');
  const shortcut=el('daily-shortcut');
  const ok=el('daily-ok');
  const t=PVO.t;
  const art={
    cash:'<g fill="#805529" stroke="#fcd681" stroke-width="2"><rect x="7" y="33" width="34" height="14" rx="6"/><ellipse cx="24" cy="33" rx="17" ry="6"/><circle cx="39" cy="23" r="17" fill="#da962e"/><circle cx="39" cy="23" r="12" fill="#f7c562"/><path d="M43 18h-6a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6h-6m4-15v18" fill="none" stroke="#8c551f" stroke-width="3"/></g>',
    rounds:[0,1,2].map(i=>'<g transform="translate('+(12+15*i)+' '+(i===1?0:5)+')"><path fill="#f7cc78" d="M0 22h10v22H0zm0 23h10v3H0zM2 19h6l2 3H0Z"/><path fill="#e88350" d="M2 18V9l3-6 3 6v9Z"/><path stroke="#fff3bf" stroke-width="2" d="M3 23v19"/></g>').join(''),
    stock:'<path fill="#959f73" d="M6 19h52v30H6Z"/><path fill="#616f4c" d="M3 12h58v10H3Z"/><path stroke="#303c2a" stroke-width="4" d="M15 12v37m34-37v37M22 12V6h20v6"/><path d="M27 36h10M32 31v10" stroke="#fff1b7" stroke-width="4"/>',
    rockets:'<g transform="rotate(36 32 28)"><path fill="#9bb2c0" d="M26 18Q26 9 32 2Q38 9 38 18V44H26Z"/><path fill="#dcedf3" d="M32 4v38h6V18Q38 9 32 4"/><path fill="#df7956" d="M26 18h12v5H26zm0 13-8 15 8-3zm12 0 8 15-8-3z"/><path fill="#ffce78" d="m27 46 5 9 5-9z"/></g>',
    camo:'<path d="M32 3 55 12V33L32 53 9 33V12Z" fill="#526c45" stroke="#b5d996" stroke-width="2"/><path fill="#acd890" d="M11 19 25 10l12 8-9 7-17 4zm13 21 18-19 11 5v6L32 50Z"/><path fill="#2c4337" d="M11 13 25 7l11 8 17-1v6L27 26l-8-4zM20 38l9-11 15 7-11 10Z"/>',
    rare:'<path fill="#4c394c" stroke="#ffd37d" stroke-width="2" d="M32 3 55 12V33L32 53 9 33V12Z"/><path fill="#ffd17a" d="m32 10 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z"/>'
  };
  const icon=type=>'<svg viewBox="0 0 64 56" aria-hidden="true">'+art[type]+'</svg>';
  let doc, receipt, timer, offsetRef, session=0, offset=0, retryAt=0, onCommit;
  let pending=false, failed=false, showWhenReady=false;
  const now=()=>Date.now()+offset;
  const remaining=()=>receipt ? Math.max(0, receipt.at+DAY-now()) : 0;
  const visible=()=>!layer.hidden;
  const inMenu=()=>el('overlay').dataset.activeScreen==='main' && !PVO.state.missionStarted &&
    el('overlay').style.display!=='none' && el('auth-screen').classList.contains('is-hidden');

  function rewardFor(number, profile) {
    const base=cycle[(number-1)%cycle.length];
    if (base.type!=='camo' && base.type!=='rare') return base;
    const rare=base.type==='rare';
    const choices=PVO.camouflages.items.filter(item =>
      item.price>0 && (rare ? item.price>=100000 : item.price>=10000 && item.price<30000) &&
      !profile.ownedCamouflages.includes(item.id));
    if (!choices.length) return {type:'cash',amount:rare?50000:15000};
    return {type:base.type, paint:choices[Math.floor(Math.random()*choices.length)].id};
  }

  // Return only fields being awarded, for both the transaction and the active profile.
  function award(profile, gift) {
    if (gift.type==='cash') return {dollars:(profile.dollars||0)+gift.amount};
    if (gift.type==='rockets') return {zrkRocketStock:(profile.zrkRocketStock||0)+gift.amount};
    if (gift.paint) return {ownedCamouflages:Array.from(new Set([...profile.ownedCamouflages,gift.paint]))};
    const ammoStock={...profile.ammoStock};
    const types=gift.type==='stock'?['12-7x108','7-62x54r']:['12-7x108'];
    for (const id of types) ammoStock[id]=(ammoStock[id]||0)+gift.amount/types.length;
    return {ammoStock};
  }

  function clock(ms) {
    const seconds=Math.ceil(ms/1000);
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
  }
  const label=type=>t('daily'+type.charAt(0).toUpperCase()+type.slice(1));
  const quantity=gift=>gift.amount ? (gift.type==='cash'?'$':'×')+gift.amount : label(gift.type);
  function updateTimer() {
    const left=remaining();
    const text=failed ? t('dailyRetry') : left?clock(left):pending?'…':t('dailyReady');
    el('daily-clock').textContent=text;
    if (visible()) el('daily-timer').textContent=left ? t('dailyNext')+' '+text : '';
  }
  function render(animate) {
    const day=receipt ? (receipt.number-1)%cycle.length : -1;
    const prize=el('daily-prize');
    const week=el('daily-week');
    prize.replaceChildren();
    week.replaceChildren();
    layer.classList.remove('received');
    if (failed || !receipt) {
      prize.textContent=t(failed?'dailyOffline':'dailyWait');
    } else {
      const gift=receipt.gift;
      const item=gift.paint && PVO.camouflages.items.find(c=>c.id===gift.paint);
      const symbol=document.createElement('div');
      symbol.className='daily-symbol';
      if(item) {
        const canvas=document.createElement('canvas');
        PVO.camouflages.paint(canvas,item,112);
        symbol.append(canvas);
      } else symbol.innerHTML=icon(gift.type);
      const info=document.createElement('div');
      const status=document.createElement('small');
      status.textContent=t('dailyReceived')+' · '+t('dailyDay',{day:day+1});
      const name=document.createElement('strong');
      name.textContent=item?item.name:gift.type==='cash'?quantity(gift):label(gift.type)+' '+quantity(gift);
      info.append(status,name);
      if (item || gift.type==='stock') {
        const note=document.createElement('span');
        note.textContent=item ? label(gift.type)+' · '+item.pattern : (gift.amount/2)+' × 12,7×108 + '+(gift.amount/2)+' × 7,62×54R';
        info.append(note);
      }
      prize.append(symbol,info);
    }
    cycle.forEach((gift,i)=>{
      const li=document.createElement('li');
      li.className=i===day?'today':i<day?'collected':'';
      const small=document.createElement('small');
      small.textContent=t('dailyDay',{day:i+1});
      const title=document.createElement('b');
      const shown=i===day?receipt.gift:gift;
      title.textContent=quantity(shown);
      li.innerHTML=icon(shown.type);
      li.prepend(small);
      li.append(title);
      li.setAttribute('aria-label',small.textContent+' · '+label(shown.type)+' '+(shown.amount||''));
      week.append(li);
    });
    ok.textContent=t(failed?'dailyRetry':animate?'dailyDone':'dailyClose');
    layer.classList.toggle('received',animate);
    updateTimer();
  }

  function show(animate=false) {
    if (!inMenu()) return;
    layer.hidden=false;
    el('overlay').inert=true;
    render(animate);
    ok.focus({preventScroll:true});
    showWhenReady=false;
  }
  function hide() {
    if (!visible()) return;
    layer.hidden=true;
    el('overlay').inert=false;
    shortcut.focus({preventScroll:true});
  }

  async function collect() {
    if (pending || remaining() || !doc) return;
    const token=session, target=doc;
    pending=true;
    failed=false;
    if (visible()) render(false);
    try {
      await PVO.withProfileReward(target,async validate=>{
        if (token!==session) return;
        // The receipt lives outside "profile", so a stale save cannot reset the cooldown.
        // Only the winning transaction writes both the receipt and the prize.
        const result=await target.firestore.runTransaction(async tx=>{
          const snapshot=await tx.get(target);
          const data=snapshot.data();
          if (token!==session || !data?.profile) throw new Error('Profile unavailable');
          validate(data.profile);
          const last=data.dailyReceipt;
          const at=now();
          if (last && last.at+DAY>at) return {receipt:last};
          const number=(last?.number || 0)+1;
          const gift=rewardFor(number,data.profile);
          const next={at,number,gift};
          const changes=award(data.profile,gift);
          tx.set(target,{dailyReceipt:next,profile:changes,
            updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
          return {receipt:next, saved:{...data.profile,...changes}};
        });
        if (token!==session) return;
        receipt=result.receipt;
        if (result.saved) {
          Object.assign(PVO.profile,award(PVO.profile,receipt.gift));
          PVO.saveProfileLocally();
          onCommit(result.saved);
          PVO.updateMoneyUI();
          showWhenReady=true;
        }
      });
    } catch (error) {
      if (token!==session) return;
      failed=true;
      retryAt=Date.now()+60000;
      console.warn('Daily gift temporarily unavailable',error);
    } finally {
      if (token===session) {
        pending=false;
        if (showWhenReady && inMenu()) show(true);
        else if (visible()) render(false);
        updateTimer();
      }
    }
  }

  function tick() {
    if (document.hidden || !doc) return;
    if (inMenu()) {
      if (showWhenReady) show(true);
      if (!remaining() && !pending && Date.now()>=retryAt) collect();
      updateTimer();
    }
  }
  function syncOffset(snapshot) {
    const value=snapshot.val();
    if (Number.isFinite(value)) offset=value;
  }
  function stop() {
    session++;
    clearInterval(timer);
    if (offsetRef) offsetRef.off('value',syncOffset);
    offsetRef=doc=receipt=onCommit=null;
    offset=retryAt=0;
    pending=failed=showWhenReady=false;
    hide();
    shortcut.hidden=true;
  }
  function start(profileDoc,database,committed) {
    stop();
    if (!profileDoc || PVO.recordingMode) return;
    doc=profileDoc;
    onCommit=committed;
    if(database) {
      offsetRef=database.ref('.info/serverTimeOffset');
      offsetRef.on('value',syncOffset,()=>{});
    }
    shortcut.hidden=false;
    tick();
    timer=setInterval(tick,1000);
  }

  shortcut.onclick=()=>{ show(); if(!remaining()) collect(); };
  ok.onclick=()=>{ if(failed) collect(); else hide(); };
  el('daily-close').onclick=hide;
  layer.onclick=e=>{ if (e.target===layer) hide(); };
  layer.addEventListener('keydown',e=>{
    if (e.key!=='Tab') return;
    e.preventDefault();
    (document.activeElement===ok?el('daily-close'):ok).focus();
  });
  document.addEventListener('visibilitychange',tick);
  window.addEventListener('online',()=>{retryAt=0;tick();});
  async function claimCase(choose,price) {
    const target=doc, token=session;
    if (!target) throw new Error('No profile');
    return PVO.withProfileReward(target,async validate=>{
      const result=await target.firestore.runTransaction(async tx=>{
        const snapshot=await tx.get(target);
        const data=snapshot.data();
        if(token!==session || !data?.profile) throw new Error('Profile unavailable');
        validate(data.profile);
        const at=now(), previous=data.freeCase?.at || 0;
        if(previous+DAY>at) return {at:previous,claimed:data.freeCase.id};
        const owned=[...new Set([...(data.profile.ownedCamouflages||[]),...PVO.profile.ownedCamouflages])];
        const id=choose(owned);
        const changes=id ? {ownedCamouflages:[...owned,id]} : {dollars:(data.profile.dollars||0)+price};
        tx.set(target,{freeCase:{at,id},profile:changes,
          updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
        return {at,id,saved:{...data.profile,...changes}};
      });
      if(token!==session) throw new Error('Profile changed');
      if(result.claimed && !PVO.profile.ownedCamouflages.includes(result.claimed)) {
        // Another session just received the case. Keep this device's future draws in sync.
        PVO.profile.ownedCamouflages.push(result.claimed);
        PVO.saveProfileLocally();
      }
      if(result.saved) {
        if(result.id) PVO.profile.ownedCamouflages=[...new Set([...PVO.profile.ownedCamouflages,...result.saved.ownedCamouflages])];
        else PVO.profile.dollars+=price;
        onCommit(result.saved);
        PVO.saveProfileLocally();
        PVO.updateMoneyUI();
      }
      return {at:result.at,id:result.id,received:!!result.saved};
    });
  }
  PVO.daily={start,stop,hide,visible,now,claimCase};
})(window.PVO);
