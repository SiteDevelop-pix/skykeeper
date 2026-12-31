(function (PVO) {
  'use strict';

  const el = id => document.getElementById(id);
  const camos = PVO.camouflages;
  const tabs = document.querySelectorAll('[data-workshop]');
  const slots = {
    front: ['none','fern','pine','scrub','mesh'],
    sides: ['none','grove','sand','frost','roll']
  };
  const label = id => PVO.collections.kits.get(id)?.name || PVO.t('look'+id.charAt(0).toUpperCase()+id.slice(1));
  let vehicle, model, tab, draft;

  function canSave() {
    return !!vehicle && (vehicle.temporaryAvailable || PVO.profile.ownedVehicles.includes(vehicle.id));
  }

  function describe(v) {
    const look = PVO.getLook(v.id);
    const paint = camos.items.find(item => item.id === look.paint) || camos.items[0];
    const icon = el('garage-paint-icon');
    if (icon.dataset.paint !== paint.id) {
      icon.dataset.paint = paint.id;
      if (paint.id==='standard') {
        icon.width = icon.height = 1;
        icon.style.background=paint.base;
      } else camos.paint(icon,paint,64);
    }
    el('garage-paint-name').textContent = paint.id==='standard' ? label('stock') : paint.name;
    el('garage-kit-name').textContent = [look.front,look.sides].filter(id=>id!=='none')
      .map(label).join(' · ') || label('none');
  }

  function icon(type) {
    const palette=PVO.kits.palettes[type]?.map(c=>'#'+c.toString(16).padStart(6,'0'));
    let shape='';
    if (type==='none') {
      shape='<circle cx="32" cy="21" r="15"/><path d="m21 32 22-22"/>';
    } else if (type==='roll') {
      shape='<path fill="#819067" d="M10 13 47 7q12 1 11 12l-2 7-36 8Z"/>'+
        '<circle fill="#525e44" cx="15" cy="23" r="11"/><circle cx="15" cy="23" r="5"/>'+
        '<path stroke="#392f22" stroke-width="5" d="M24 11q10 6 9 20M40 9q10 6 9 20"/>';
    } else if (['fern','pine','scrub'].includes(type)) {
      const pine=type==='pine', grass=type==='scrub';
      shape=Array.from({length:9},(_,i)=>{
        const leaf=pine?'M0-29 7-16H4L10-5H6L13 1H-13L-6-5H-10L-4-16H-7Z'
          : grass?'M-1 0Q-6-22 3-32L2-1Z':'M0 0Q-14-14 0-28Q14-14 0 0Z';
        return '<path stroke="none" fill="'+palette[1+i%4]+'" transform="translate('+
          (17+i*3.7)+' 36) rotate('+(i*15-60)+')" d="'+leaf+'"/>';
      }).join('');
      shape+='<path stroke="#ad9261" d="M15 33h34"/>';
    } else {
      for(let row=0;row<4;row++) for(let col=0;col<6;col++) {
        const x=10+col*8+row%2*4, y=8+row*7+Math.sin(col*1.8)*2;
        shape+='<path transform="translate('+x+' '+y+')" d="M-6 1 0-5 6 1 0 7Z" fill="'+
          palette[(col*3+row*7)%5]+'" stroke-width="1" stroke="#171c1b"/>';
      }
    }
    return '<svg viewBox="0 0 64 42" fill="none" stroke="#a3b5ac" stroke-width="2" aria-hidden="true">'+shape+'</svg>';
  }

  const priceText=n=>'$'+n.toLocaleString('en-US');
  function kitOrder() {
    const items=[draft.front,draft.sides].filter(id=>id!=='none' && !PVO.profile.ownedKits.includes(id));
    const total=items.reduce((sum,id)=>sum+(PVO.kitPrices[id] ?? Infinity),0);
    return {items,total};
  }
  function updateKits() {
    PVO.bay?.effects.cancelPaintUnless(null);
    PVO.bay?.dirty();
    PVO.kits.apply(model,vehicle.id,draft);
    for (const b of el('kit-rows').querySelectorAll('button')) {
      b.setAttribute('aria-pressed', draft[b.dataset.slot]===b.dataset.type);
      const tag=b.querySelector('small');
      if(tag) {
        const owned=PVO.profile.ownedKits.includes(b.dataset.type);
        tag.classList.toggle('owned',owned);
        tag.textContent=owned?'✓':priceText(PVO.kitPrices[b.dataset.type]);
      }
    }
    const old=PVO.getLook(vehicle.id);
    const same=old.front===draft.front && old.sides===draft.sides;
    const {total}=kitOrder();
    const shortage=total-PVO.profile.dollars;
    const save=el('kit-save');
    save.disabled=!canSave() || same || shortage>0;
    save.classList.toggle('insufficient',canSave() && shortage>0);
    save.textContent=!canSave()?label('locked'):same?'✓ '+label('saved'):
      total?PVO.t('vehicleBuy')+' '+priceText(total):label('save');
    el('kit-reset').disabled=draft.front==='none' && draft.sides==='none';
    el('kit-note').textContent=!canSave()?label('locked'):shortage>0?
      PVO.t('crateShort',{price:priceText(shortage)}):total?PVO.t('kitPurchaseNote'):label('free');
  }

  function renderKits() {
    const rows=el('kit-rows');
    rows.replaceChildren();
    for (const [slot,choices] of Object.entries(slots)) {
      const group=document.createElement('fieldset');
      const legend=document.createElement('legend');
      legend.textContent=label(slot);
      const list=document.createElement('div');
      const unlocked=PVO.profile.ownedKits.filter(id=>PVO.collections.kits.get(id)?.slot===slot);
      for (const type of [...choices,...unlocked]) {
        const choice=document.createElement('button');
        choice.type='button';
        choice.dataset.slot=slot;
        choice.dataset.type=type;
        const special=PVO.collections.kits.get(type);
        if (special) {
          const art=document.createElement('canvas');
          PVO.collections.draw(art,special,100);
          choice.append(art);
        } else choice.innerHTML=icon(type);
        const caption=document.createElement('span');
        caption.textContent=label(type);
        choice.append(caption);
        if(type!=='none') choice.append(document.createElement('small'));
        choice.onclick=()=>{
          draft[slot]=type;
          updateKits();
        };
        list.append(choice);
      }
      group.append(legend,list);
      rows.append(group);
    }
    updateKits();
  }

  function refresh() {
    if (!model) return;
    el('camouflage-title').textContent=PVO.shop.vehicleName(vehicle);
    el('workshop-paint').hidden=tab!=='paint';
    el('workshop-kits').hidden=tab!=='kits';
    tabs.forEach(b=>b.setAttribute('aria-pressed', b.dataset.workshop===tab));
    if (tab==='paint') {
      PVO.kits.apply(model, vehicle.id, PVO.getLook(vehicle.id));
      camos.render(vehicle.id);
    } else {
      camos.tryOn(model,null);
      renderKits();
    }
  }
  tabs.forEach(b=>b.onclick=()=>{
    if (tab===b.dataset.workshop) return;
    tab=b.dataset.workshop;
    refresh();
  });
  el('kit-reset').onclick=()=>{
    draft.front=draft.sides='none';
    updateKits();
  };
  el('kit-save').onclick=()=>{
    if(!canSave() || !draft || tab!=='kits') return;
    const {items,total}=kitOrder();
    if(!Number.isFinite(total) || total>PVO.profile.dollars) return updateKits();
    for(const id of items) {
      const cost=PVO.kitPrices[id];
      PVO.profile.dollars-=cost;
      PVO.profile.ownedKits.push(id);
      PVO.purchases.add('kit',id,label(id),cost);
    }
    if(total) PVO.updateMoneyUI();
    PVO.setLook(vehicle.id,{front:draft.front,sides:draft.sides});
    if(vehicle.id===PVO.activeVehicleId) PVO.kits.apply(PVO.pickupGroup,vehicle.id,draft);
    PVO.saveProfile('urgent');
    updateKits();
  };
  PVO.workshop={
    describe, canSave, refresh,
    vehicleId:()=>vehicle?.id,
    previewPaint(item) { if(model && tab==='paint') camos.tryOn(model,item); },
    open(option) {
      vehicle=PVO.shop.currentGarageVehicle();
      tab=option==='kits'?'kits':'paint';
      draft={...PVO.getLook(vehicle.id)};
      model=PVO.setMenuShowcaseVehicle(vehicle.id);
      PVO.mountMenuShowcase(el('workshop-model'));
      refresh();
    },
    close() {
      if (!model) return;
      camos.tryOn(model,null);
      PVO.kits.apply(model,vehicle.id,PVO.getLook(vehicle.id));
      PVO.mountMenuShowcase(el('garage-preview-host'));
      model=vehicle=draft=null;
    }
  };

  // Use the same presets as the wave generator so the numbers follow tuning changes.
  const tones = ['#a9db91','#89d7fa','#ffc077','#fa887c'];
  const marks = [
    '<path d="M40 9 64 18V35Q65 54 40 69Q15 54 16 35V18Z"/><path d="m28 37 9 9 16-18"/>',
    '<circle cx="40" cy="40" r="23"/><circle cx="40" cy="40" r="7"/><path d="M40 6V24M40 56V74M6 40H24M56 40H74"/>',
    '<path d="M47 6 17 46H36L30 74 64 31H43Z" fill="currentColor" stroke="none"/>',
    '<path d="M18 42Q7 8 40 9Q73 8 62 42L53 49V62L40 69 27 62V49Z"/><path fill="currentColor" stroke="none" d="m22 30 14 6-4 8H22Zm36 0-14 6 4 8h10ZM40 41l-5 10h10Z"/><path d="M35 58v7m10-7v7"/>'
  ];
  PVO.shiftMenu = {
    render() {
      document.querySelectorAll('#panel-difficulty .difficulty-card').forEach((card,i)=>{
        const id=card.dataset.difficulty;
        const preset=PVO.difficultyPresets[id];
        card.style.setProperty('--tone',tones[i]);
        card.querySelector('.shift-art').innerHTML =
          '<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">'+marks[i]+'</svg>'+
          '<i>'+tones.map((_,j)=>'<em class="'+(j<=i?'lit':'')+'"></em>').join('')+'</i>';
        const speed=card.querySelector('.shift-speed');
        speed.textContent=preset.minSpeed+'–'+preset.maxSpeed+' '+PVO.t('shiftUnits');
        speed.title=PVO.t('shiftSpeed');
        card.querySelector('.shift-chance').textContent=PVO.t('shiftAttack')+' '+Math.round(100*preset.attackChance)+'%';
        card.querySelector('.shift-picked').hidden = PVO.profile.settings.difficulty!==id;
      });
    }
  };
})(window.PVO);
