(function (PVO) {
  'use strict';

  const { sets: originals, bonus, paint, tryOn, equip } = PVO.camouflages;
  const allDrops = originals.flatMap(set=>set.skins);
  const sets = [...originals,...PVO.collections.additions];
  originals.forEach((set,i)=>set.price=[350,900,1600][i]);
  const starter=sets[0];
  const t=PVO.t;
  const price=value=>'$'+value.toLocaleString('en-US');
  const DAY=86400000;
  const byId = id => document.getElementById(id);
  const panel = byId('panel-cases');
  const catalog = byId('case-catalog');
  const options = byId('case-options');
  const skins = byId('case-skins');
  const openButton = byId('case-open');
  const bonusButton = byId('case-bonus');
  const opening = byId('case-opening');
  const reel = byId('case-reel');
  const result = byId('case-result');
  const equipButton = byId('case-equip');
  const again = byId('case-again');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const owns=item=>(item.slot?PVO.profile.ownedKits:PVO.profile.ownedCamouflages).includes(item.id);
  const remaining=set=>set.skins.filter(item=>!owns(item));
  let selected=starter, category='all', scrollTop=0;
  let previewModel, reward, animationFrame, bonusWon, busy=false, freeTime=null;
  let view=0, fixedNotice='';
  const notice=byId('case-notice');
  const daily=byId('case-daily');
  const details=byId('case-details');
  const selector=catalog.querySelector('.case-selector');
  function displayDetails(show) {
    if(show && !options.hidden) scrollTop=options.scrollTop;
    options.hidden=selector.hidden=show;
    details.hidden=!show;
    if(!show) options.scrollTop=scrollTop;
  }
  function inspect(set) {
    select(set);
    displayDetails(true);
    byId('case-focus-name').focus({preventScroll:true});
  }
  byId('case-list').onclick=back;
  const weights=PVO.collections.weights;
  const waitTime=()=>freeTime===null?Infinity:Math.max(0,freeTime+DAY-PVO.daily.now());
  const hasFree=()=>selected===starter && (waitTime()===0 || freeTime===null);
  const formatClock=ms=>{
    const sec=Math.ceil(ms/1000);
    return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(v=>String(v).padStart(2,'0')).join(':');
  };
  function chances(set,owned=owns) {
    const pool=set.skins.map((item,i)=>owned(item)?0:weights[i]);
    const total=pool.reduce((a,b)=>a+b,0);
    return pool.map(n=>total?n/total:0);
  }
  function draw(set,owned) {
    const odds=chances(set,owned);
    let roll=Math.random();
    for(let i=0;i<odds.length;i++) {
      roll-=odds[i];
      if (roll<0) return set.skins[i];
    }
    for(let j=odds.length-1;j>=0;j--) if (odds[j]) return set.skins[j];
    return null;
  }
  function theme(node,set) {
    node.dataset.set=set.id;
    const custom=set.hues || [];
    ['--accent','--shell','--shadow','--haze'].forEach((key,i)=>{
      if(custom.length) node.style.setProperty(key,i===3?custom[0]+'66':custom[i]);
      else node.style.removeProperty(key);
    });
  }

  // The front, lid and side use different projections of the same hard case.
  const emblems = {
    taiga: '<path d="M0-30 16-8H9L23 8H13L29 24H4V31H-4V24H-29L-13 8H-23L-9-8H-16Z"/>',
    polar: '<g stroke="currentColor" stroke-width="5" fill="none">' +
      [0,60,120].map(a => '<path transform="rotate('+a+')" d="M0-32V32M-10-25 0-15 10-25M-10 25 0 15 10 25"/>').join('') + '</g>',
    magma: '<path fill-rule="evenodd" d="M4-33C9-7 19-12 17-1L24-9Q41 31 1 32Q-32 30-24-1L-17 6Q-18-13 4-33ZM2-5Q-19 21 0 26Q16 25 2-5Z"/>'
  };
  function crate(id, instance) {
    const prefix = instance + '-' + id;
    const rib = x => `<g transform="translate(${x})">
      <path d="M-11 0H11V111L7 116H-7L-11 111Z" fill="#070c10" stroke="#8996a0" stroke-opacity=".48"/>
      <rect x="-7" y="1" width="14" height="109" rx="3" fill="url(#${prefix}-steel)"/>
      <rect x="-12" y="22" width="24" height="43" rx="4" fill="#111920" stroke="#02060a" stroke-width="3"/>
      <path d="M-9 26H9V48L5 53H-5L-9 48Z" fill="url(#${prefix}-bolt)" stroke="#a3acb0"/>
      <path d="M-6 32H6M-6 36H6M-6 40H6" stroke="#32393c" stroke-width="2"/>
      <path d="M-7 58H7" stroke="currentColor" stroke-width="3"/>
    </g>`;
    return `<svg class="case-art" viewBox="0 0 380 242" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id="${prefix}-steel" x2=".15" y2="1">
          <stop stop-color="#84929d"/><stop offset=".08" stop-color="#42505c"/>
          <stop offset=".38" stop-color="#263038"/><stop offset="1" stop-color="#0f161e"/>
        </linearGradient>
        <linearGradient id="${prefix}-bolt" x2="0" y2="1">
          <stop stop-color="#ecf2f1"/><stop offset=".25" stop-color="#869496"/>
          <stop offset=".8" stop-color="#505c62"/><stop offset="1" stop-color="#a8b6bd"/>
        </linearGradient>
        <linearGradient id="${prefix}-paint" x1=".2" x2=".7" y2="1">
          <stop stop-color="currentColor"/><stop offset=".28" stop-color="var(--shell)"/>
          <stop offset="1" stop-color="var(--shadow)"/>
        </linearGradient>
        <pattern id="${prefix}-tape" patternUnits="userSpaceOnUse" width="13" height="12" patternTransform="skewX(-32)">
          <rect width="7" height="12" fill="currentColor"/>
        </pattern>
      </defs>
      <g stroke-linejoin="round" stroke-width="2" stroke="#0c1115">
        <g transform="matrix(1 .12 0 1 40 72)">
          <path d="M0 0H232L306-51H74Z" fill="url(#${prefix}-paint)"/>
          <path d="M232 0 306-51V61L232 112Z" fill="var(--shadow)"/>
          <path d="M246 37 295 3V47L246 81Z" fill="var(--shell)"/>
          <path d="M254 53 286 31M254 62 286 40M254 71 286 49" stroke-width="4"/>
          <path d="M232 33 306-18V-10L232 41Z" fill="#121a20"/>
          <path d="M238-4 246-10V101L238 107ZM292-42 303-50V61L292 69Z" fill="url(#${prefix}-steel)"/>
          <path d="M245 90 293 57V64L245 97Z" fill="url(#${prefix}-tape)" stroke="none"/>
          <g class="case-lid">
            <path d="M6-3 72-50H298L232-3Z" fill="var(--shell)"/>
            <path d="M15-7 70-46H290L232-7Z" fill="url(#${prefix}-paint)" stroke="currentColor"/>
            <path d="M47 0 117-50H136L66 0ZM166 0 236-50H255L185 0Z" fill="url(#${prefix}-steel)"/>
            <path d="M96-12 136-41H216L175-12Z" fill="var(--shadow)" stroke="none"/>
            <path d="M117-18V-36L132-46H182L188-42V-26" fill="none" stroke="#10161e" stroke-width="10"/>
            <path d="M116-23V-38L132-48H182L188-44" fill="none" stroke="#899498" stroke-width="3"/>
            <rect width="232" height="37" rx="6" fill="url(#${prefix}-paint)"/>
            <rect x="11" y="10" width="210" height="15" rx="2" fill="var(--shadow)"/>
            <path d="M84 16H148" stroke="currentColor" stroke-width="3"/>
          </g>
          <rect y="38" width="232" height="76" rx="6" fill="url(#${prefix}-paint)"/>
          <path d="M0 33H232V41H0Z" fill="#10161d"/>
          <path d="M4 40H228" stroke="currentColor" stroke-width="2"/>
          <path d="M11 57H222V102H11Z" fill="var(--shadow)"/>
          <path d="M13 95H219V102H13Z" fill="url(#${prefix}-tape)" stroke="none"/>
          <path d="M0 0H16V107L9 117H0ZM216 0H232V117H223L216 107Z" fill="url(#${prefix}-steel)"/>
          <path d="M5 7H12M220 7H227M5 105H12M220 105H227" stroke="#b4c0ca" stroke-width="3"/>
          ${rib(56)}${rib(176)}
          <g transform="translate(116 69)">
            <path d="M-34-23 0-36 34-23V14L0 38-34 14Z" fill="#10191e" stroke="currentColor"/>
            <g fill="currentColor" stroke="none" transform="scale(.79)">${emblems[id] || '<text y="17" text-anchor="middle" font-size="51" font-family="Segoe UI Symbol,Arial" font-weight="900">'+sets.find(s=>s.id===id).mark+'</text>'}</g>
          </g>
        </g>
      </g>
    </svg>`;
  }

  function button(className) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    return element;
  }

  function available() {
    return sets.filter(set=>category==='all' || (category==='kits'?set.slot:
      category==='lux'?set.price>=39000:!set.slot));
  }
  const tabs=Array.from(byId('case-tabs').querySelectorAll('button'));
  function renderPage() {
    const entries=available();
    for (const b of tabs) b.setAttribute('aria-pressed',b.dataset.caseTab===category);
    options.replaceChildren();
    for (const set of entries) {
      const card=button('case-option');
      theme(card,set);
      const count=set.skins.length-remaining(set).length;
      card.classList.toggle('lux',set.price>=39000);
      const ticks=Array.from({length:6},(_,i)=>
        '<path d="M'+(10+i*30)+' 50h21" transform="rotate('+(-9+3.6*i)+' '+(20+i*30)+' 50) translate(0 '+(5-Math.pow(i-2.5,2)*.85)+')" opacity="'+(i<count?1:.2)+'"/>').join('');
      card.innerHTML='<svg aria-hidden="true" class="case-stand" viewBox="0 0 190 60" fill="none" stroke="currentColor">'+
        '<ellipse cx="95" cy="28" rx="91" ry="22" opacity=".38"/><ellipse cx="95" cy="28" rx="81" ry="17" opacity=".17" fill="currentColor"/>'+
        '<g stroke-width="3" stroke-linecap="round">'+ticks+'</g></svg>'+crate(set.id,'catalog')+
        '<strong></strong><b></b>';
      card.title=set.name+' · '+t(set.slot?'lookKits':'lookCamouflage')+' · '+count+'/'+set.skins.length;
      card.querySelector('strong').textContent=set.name;
      card.querySelector('b').textContent=price(set.price);
      card.onclick=()=>{ if(!busy) inspect(set); };
      options.append(card);
    }
    select(entries.includes(selected)?selected:entries[0]);
    if(!options.hidden) options.scrollTop=scrollTop;
    refreshTime();
  }
  for (const b of tabs) b.onclick=()=>{
    if(busy) return;
    category=b.dataset.caseTab;
    scrollTop=0;
    selected=available()[0];
    renderPage();
  };
  daily.onclick=()=>{
    if(busy) return;
    category='all';
    selected=starter;
    scrollTop=0;
    renderPage();
    inspect(starter);
  };

  function actionText(button,repeat=false) {
    const empty=!remaining(selected).length;
    const free=hasFree() && !repeat;
    const missing=Math.max(0,selected.price-PVO.profile.dollars);
    button.disabled=busy || (!free && (empty || missing>0));
    button.classList.toggle('insufficient',!busy && !free && !empty && missing>0);
    button.title=button.classList.contains('insufficient')?t('crateShort',{price:price(missing)}):'';
    button.dataset.free=String(free);
    button.textContent=busy?t('crateWait'):free?(freeTime===null?t('crateCheck'):empty?t('crateReward',{price:price(starter.price)}):t('caseOpen')):
      empty?t('caseComplete'):repeat?t('caseAgain')+' · '+price(selected.price):t('cratePrice',{price:price(selected.price)});
    if (!repeat) {
      const ms=waitTime();
      notice.textContent=fixedNotice || (free?(empty?t('crateCredit',{price:price(starter.price)}):t('crateDailyHint')):
        missing && !empty?t('crateShort',{price:price(missing)}):
        selected===starter && Number.isFinite(ms)?t('crateNextFree',{time:formatClock(ms)}):'');
    }
  }

  function select(set) {
    selected=set;
    fixedNotice='';
    theme(panel,set);
    for (const card of options.children) card.setAttribute('aria-pressed',card.dataset.set===set.id);
    skins.replaceChildren();
    const odds=chances(set);
    byId('case-focus-name').textContent=set.name;
    byId('case-focus-art').innerHTML=crate(set.id,'focus');
    byId('case-contents-label').textContent=t('crateOdds');
    set.skins.forEach((item,i)=>{
      const swatch=button('case-skin');
      const canvas=document.createElement('canvas');
      paint(canvas,item,item.setId?224:96);
      const name=document.createElement('span');
      name.textContent=item.name;
      const percent=document.createElement('b');
      percent.className='drop-rate';
      percent.textContent=Number((odds[i]*100).toFixed(2))+'%';
      swatch.append(canvas,name,percent);
      swatch.classList.toggle('collected',owns(item));
      swatch.setAttribute('aria-label',item.name+' · '+percent.textContent+(owns(item)?' · '+t('caseOwned'):''));
      swatch.onclick=()=>{if(!busy) preview(item,false);};
      skins.append(swatch);
    });
    actionText(openButton);
    byId('case-bonus-label').textContent=t(owns(bonus)?'caseBonusWon':'crateStarter');
    byId('case-bonus-title').textContent=bonus.name;
    const count=allDrops.filter(owns).length;
    byId('case-progress').textContent=count+' / '+allDrops.length;
    bonusButton.style.setProperty('--progress',100*count/allDrops.length+'%');
  }

  function close() {
    view++;
    cancelAnimationFrame(animationFrame);
    reel.replaceChildren();
    byId('case-unlock').replaceChildren();
    if (previewModel) {
      tryOn(previewModel, null);
      PVO.kits.apply(previewModel,previewModel.userData.previewVehicleId,PVO.getLook(previewModel.userData.previewVehicleId));
      previewModel = null;
      PVO.mountMenuShowcase(document.querySelector('.menu-showcase'));
    }
    reward = null;
    bonusWon = false;
  }

  function show(source) {
    close();
    if(source!=='return') {
      category='all';
      selected=starter;
      scrollTop=0;
    }
    if (!owns(bonus) && allDrops.every(owns)) {
      PVO.profile.ownedCamouflages.push(bonus.id);
      PVO.saveProfile('urgent');
    }
    opening.hidden=result.hidden=true;
    catalog.hidden=false;
    if(source!=='return') displayDetails(false);
    paint(bonusButton.querySelector('canvas'),bonus,96);
    renderPage();
  }

  function preview(item, won) {
    cancelAnimationFrame(animationFrame);
    if(!catalog.hidden && !options.hidden) scrollTop=options.scrollTop;
    reward = item;
    catalog.hidden = opening.hidden = true;
    result.hidden = false;
    result.classList.toggle('won', won);
    byId('case-status').textContent = t(won ? (item.slot?'crateKit':'caseReceived') : owns(item) ? 'caseOwned' : 'casePreview');
    byId('case-status').setAttribute('aria-label', byId('case-status').textContent + ' · ' + item.name);
    byId('case-name').textContent = item.name;
    paint(byId('case-sample'), item, item.setId ? 384 : 160);
    result.classList.toggle('is-kit',!!item.slot);
    byId('case-info').textContent = bonusWon
      ? PVO.t('caseBonusAdded', {name:bonus.name, count:allDrops.length})
      : owns(item) ? PVO.t('caseRotate')
      : item === bonus ? PVO.t('crateStarter') : PVO.t('caseExclusive', {name:selected.name});
    equipButton.hidden = !owns(item);
    equipButton.disabled = PVO.getLook()[item.slot || 'paint'] === item.id;
    equipButton.textContent = PVO.t(equipButton.disabled ? 'equipped' : 'caseEquip');
    const vehicle = PVO.VEHICLES.find(v => v.id === PVO.profile.selectedVehicle);
    if (vehicle) byId('case-info').textContent = PVO.shop.vehicleName(vehicle) + ' · ' + byId('case-info').textContent;
    again.hidden = !won || !remaining(selected).length;
    actionText(again,true);
    previewModel = PVO.setMenuShowcaseVehicle(PVO.profile.selectedVehicle);
    if(item.slot) {
      PVO.kits.apply(previewModel,PVO.profile.selectedVehicle,{...PVO.getLook(),[item.slot]:item.id});
      byId('case-info').textContent=t(item.slot==='front'?'lookFront':'lookSides')+' · '+byId('case-info').textContent;
    } else tryOn(previewModel, item);
    PVO.mountMenuShowcase(byId('case-model'));
    if (won) PVO.sound.playCaseClick(true);
    byId('case-return').focus({preventScroll:true});
  }

  function reveal() {
    if (!opening.hidden && reward) preview(reward, true);
  }

  function spin() {
    byId('case-unlock').innerHTML = crate(selected.id, 'unlock');
    reel.replaceChildren();
    const stop = 22;
    // The reel is one card wide, so its center stays fixed even on screen rotation.
    const offset = selected.skins.indexOf(reward);
    const total = selected.skins.length;
    for (let i=0; i<=stop+5; i++) {
      const index = (i - stop % total + offset + total) % total;
      const tile = skins.children[index].cloneNode(true);
      tile.tabIndex = -1;
      tile.classList.remove('collected');
      tile.querySelector('.drop-rate')?.remove();
      const canvas = tile.querySelector('canvas');
      canvas.getContext('2d').drawImage(skins.children[index].firstChild, 0, 0);
      reel.append(tile);
    }
    let start, previous = -1;
    function frame(now) {
      if (start === undefined) start = now;
      const t = Math.min(1, Math.max(0, (now - start - 620) / 2350));
      const position = stop - (stop - 4) * Math.pow(1 - t, 3);
      reel.style.transform = 'translate3d(' + (-100 * (position + .5)) + '%,0,0)';
      if (Math.round(position) !== previous) {
        previous = Math.round(position);
        PVO.sound.playCaseClick();
      }
      if (now - start < 3300) animationFrame = requestAnimationFrame(frame);
      else reveal();
    }
    animationFrame = requestAnimationFrame(frame);
    byId('case-skip').focus({preventScroll:true});
  }

  async function open(event) {
    if (busy || event.currentTarget.disabled || panel.hidden || !opening.hidden) return;
    if(!catalog.hidden && !options.hidden) scrollTop=options.scrollTop;
    const clicked=event.currentTarget;
    const free=clicked.dataset.free==='true';
    const set=selected;
    if(free && !hasFree()) {actionText(openButton);return;}
    if(!free && (!remaining(set).length || PVO.profile.dollars<set.price)) return;
    if (PVO.profile.settings.volume && (window.AudioContext || window.webkitAudioContext)) {
      try { PVO.sound.init(); } catch (error) { console.warn('Case sound unavailable',error); }
    }
    close();
    if (free) {
      const openedIn=view;
      fixedNotice='';
      busy=true;
      catalog.inert=true;
      actionText(openButton);
      try {
        const outcome=await PVO.daily.claimCase(owned=>draw(starter,item=>owned.includes(item.id))?.id || null,starter.price);
        freeTime=outcome.at;
        if(panel.hidden || view!==openedIn) return;
        if(!outcome.received || !outcome.id) {
          renderPage();
          if(outcome.received) fixedNotice=t('cratePaid',{price:price(starter.price)});
          return;
        }
        reward=starter.skins.find(item=>item.id===outcome.id);
      } catch(error) {
        if(view===openedIn) fixedNotice=t('cratePending');
        return;
      } finally {
        busy=false;
        catalog.inert=false;
        if(!panel.hidden && view!==openedIn) renderPage();
        else actionText(openButton);
        refreshTime();
      }
    } else {
      reward=draw(set);
      if(!reward) return;
      PVO.profile.dollars-=set.price;
      PVO.purchases.add('case',set.id,set.name,set.price,1,reward);
      PVO.profile[reward.slot?'ownedKits':'ownedCamouflages'].push(reward.id);
      PVO.updateMoneyUI();
    }
    bonusWon=!owns(bonus) && allDrops.every(owns);
    if(bonusWon) PVO.profile.ownedCamouflages.push(bonus.id);
    if(!free || bonusWon) PVO.saveProfile('urgent');
    result.hidden=catalog.hidden=true;
    opening.hidden=false;
    if(reducedMotion.matches) reveal();
    else spin();
  }

  function back() {
    if (!opening.hidden) return reveal();
    if (!result.hidden) {
      const won=result.classList.contains('won');
      show('return');
      if(won) {
        displayDetails(false);
        options.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      } else if(!details.hidden) byId('case-focus-name').focus({preventScroll:true});
      else bonusButton.focus({preventScroll:true});
      return;
    }
    if(!details.hidden) {
      displayDetails(false);
      options.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    PVO.ui.showMenuScreen('main');
    byId('btn-cases').focus({preventScroll:true});
  }

  equipButton.onclick = () => {
    if (!reward || !owns(reward)) return;
    if(reward.slot) {
      const id=PVO.profile.selectedVehicle;
      PVO.setLook(id,{[reward.slot]:reward.id});
      if(PVO.activeVehicleId===id) PVO.kits.apply(PVO.pickupGroup,id,PVO.getLook(id));
      PVO.saveProfile('urgent');
    } else equip(reward);
    equipButton.disabled = true;
    equipButton.textContent = '✓ ' + PVO.t('equipped');
  };
  openButton.onclick = again.onclick = open;
  bonusButton.onclick = () => preview(bonus, false);
  byId('case-skip').onclick = reveal;
  byId('case-return').onclick = back;
  function refreshTime() {
    if(document.hidden || busy || !PVO.daily || panel.hidden || catalog.hidden) return;
    const ms=waitTime();
    byId('case-daily-time').textContent=ms?(Number.isFinite(ms)?formatClock(ms):'—'):t('dailyReady');
    daily.classList.toggle('is-ready',!ms);
    const first=options.querySelector('[data-set="taiga"]');
    if(first) {
      first.classList.toggle('is-free',!ms);
      first.querySelector('b').textContent=ms?price(starter.price):t('caseOpen');
    }
    if(selected===starter) {
      const free=hasFree();
      if (free!== (openButton.dataset.free==='true')) fixedNotice='';
      if (!free || free!== (openButton.dataset.free==='true')) actionText(openButton);
    }
  }
  setInterval(refreshTime,1000);
  PVO.cases={show,close,back,refreshTime,setFreeTime(value){
    freeTime=value;
    fixedNotice='';
    if(!panel.hidden && !catalog.hidden) actionText(openButton);
    refreshTime();
  }};
})(window.PVO);
