window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  // Entries retain their original shop IDs and price curve.
  const palettes = [
    ['Лесной дозор','field','20281c 37482d 637043 93875e c5bd88'],
    ['Хвойная тень','field','101e1a 243831 385342 748263 afbc8b'],
    ['Сухая степь','field','47362b 81613e b59465 d2bc91 efe1bb'],
    ['Полярный лёд','field','273540 56707d 97adb3 d6dfe0 fffff7'],
    ['Кармин','red','190f18 540d20 ab1328 ed2936 ff8a65'],
    ['Сакура','pink','401831 922d61 ed6398 ffaac3 fff0db'],
    ['Пыльный хаки','field','272720 504d35 83805b aba175 dcd09a'],
    ['Морской патруль','field','101d27 203d48 326864 70a699 b9dfcb'],
    ['Неон','pink','22132c 641757 bf177c ff42ad ffbcde'],
    ['Графит','field','10151b 262d33 424952 717984 b9c2ca'],
    ['Лава','red','110e11 321316 7e1210 dd2713 ff9e37'],
    ['Кобальт','blue','10172f 192959 24489e 6096dd bddcfd']
  ];
  const patterns = ['Лиственный','Цифровой','Тигровая полоса','Топография','Осколки',
    'Мелкий пиксель','Саванна','Соты','Шторм','Гравировка','Вулкан','Контур'];
  const generatedItems = Array.from({length:120},(_,index)=>{
    const premium = index >= 108;
    const [name,category,inks] = premium ? ['Оникс и золото','gold','09090b 19181c 312824 b58840 ffe49a'] : palettes[index%12];
    const style = premium ? index%12 : (Math.floor(index/12)+index%12)%9;
    const colors = inks.split(' ').map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)));
    return {
      id:'camo-'+String(index+1).padStart(3,'0'),name,category,style,colors,
      pattern:patterns[style], seed:index+17, base:'#'+inks.split(' ')[2],
      price:Math.round(400*Math.pow(250000/400,index/119))
    };
  });

  // Case IDs are stable across languages and independent of the shop's price curve.
  function localized(ru, ua, en) {
    return ({ru, ua, en})[PVO.profile.settings.language] || ru;
  }
  function drop(id, names, style, seed, palette) {
    const inks = palette.split(' ');
    return {
      id: 'drop-' + id, category: 'cases', style, seed, base: '#' + inks[2],
      get name() { return localized(...names); },
      pattern: patterns[style] || 'Перламутр',
      colors: inks.map(hex => [0,2,4].map(i => parseInt(hex.slice(i,i+2),16)))
    };
  }
  const sets = [
    {
      id: 'taiga', get name() { return localized('Тайга','Тайга','Taiga'); },
      skins: [
        drop('fern', ['Папоротник','Папороть','Fern'], 0, 153, '111d1d 18443a 338058 84ac60 d7e994'),
        drop('lichen', ['Лишайник','Лишайник','Lichen'], 5, 148, '20221b 514f35 999059 dddb95 fff6cd'),
        drop('hunter', ['Следопыт','Слідопит','Tracker'], 2, 149, '111917 2c3327 656736 c7772d f3bf65'),
        drop('willow', ['Ивняк','Верболіз','Willow'], 3, 162, '112724 215146 468176 78b79a c8f5bd'),
        drop('bark', ['Кедр','Кедр','Cedar'], 4, 165, '271714 613930 9d714d c09678 f1d3ab'),
        drop('viper', ['Гадюка','Гадюка','Viper'], 7, 173, '0d1712 192c20 294931 60893e c3fb53')
      ]
    },
    {
      id: 'polar', get name() { return localized('Полюс','Полюс','Polar'); },
      skins: [
        drop('ice', ['Торосы','Тороси','Ice Floes'], 4, 202, '223654 4985ac 9fcbdc e1f6f3 ffffff'),
        drop('fjord', ['Фьорд','Фіорд','Fjord'], 3, 209, '101737 162957 205695 2eafca 9ff7ff'),
        drop('whiteout', ['Метель','Заметіль','Blizzard'], 1, 212, '4e5968 8493a5 b6c5ca e0e8eb ffffff'),
        drop('deep', ['Глубина','Глибина','Abyss'], 8, 215, '080d29 181b55 373d92 757de4 c6b5ff'),
        drop('frost', ['Изморозь','Паморозь','Rime'], 9, 227, '293348 496478 7ca1ac a7ddd9 e9fffc'),
        drop('pulsar', ['Пульсар','Пульсар','Pulsar'], 10, 230, '09142b 16465b 1975a2 49d8eb 71faff')
      ]
    },
    {
      id: 'magma', get name() { return localized('Магма','Магма','Magma'); },
      skins: [
        drop('crater', ['Кратер','Кратер','Crater'], 6, 303, '211720 4b262a 92432c d68049 efbd7d'),
        drop('flare', ['Вспышка','Спалах','Flare'], 2, 306, '3c1026 921c2a f44227 ff943a ffe297'),
        drop('ash', ['Пепел','Попіл','Ash'], 5, 312, '141115 3a363c 66565e aa938f f6ddd2'),
        drop('garnet', ['Гранат','Гранат','Garnet'], 4, 319, '240f1a 6d0a31 b3214b f55b6c fba593'),
        drop('ember', ['Уголь','Вугілля','Ember'], 11, 321, '0b0d14 2c252c 553438 984332 ff8853'),
        drop('rift', ['Разлом','Розлом','Rift'], 10, 330, '200e1b 972124 d24c32 ff6828 ffca46')
      ]
    }
  ];
  const bonus = drop('aurora', ['Северное сияние','Північне сяйво','Northern Lights'],
    12, 412, '111333 4531a1 266eab 28edbd e5fd97');

  // Periodic value noise. Every scale wraps at the edge of the paint tile.
  function paint(canvas,item,size) {
    if (item.setId) return PVO.collections.draw(canvas,item,size);
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size,size);
    let seed = item.seed;
    const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const field = Float32Array.from({length:65536},random);
    function noise(x,y,n,m=n) {
      x*=n; y*=m;
      const i=Math.floor(x), j=Math.floor(y);
      const l=(i+n*4)%n, r=(l+1)%n, t=(j+m*4)%m*256;
      const b=item.category==='cases' ? (t+256)%(m*256) : (t+256) & 65535;
      let a=x-i, f=y-j;
      a*=a*(3-2*a); f*=f*(3-2*f);
      return (field[t+l]*(1-a)+field[t+r]*a)*(1-f)+(field[b+l]*(1-a)+field[b+r]*a)*f;
    }
    const style=item.style, digital=style===1||style===5;
    const cells=style===5?96:48;
    const contour=style===3||style===9||style===11;
    const data=image.data;
    for(let y=0,p=0;y<size;y++) for(let x=0;x<size;x++,p+=4) {
      const u=digital?Math.floor(x*cells/size)/cells:x/size;
      const v=digital?Math.floor(y*cells/size)/cells:y/size;
      const fine=noise(u,v,64), fleck=noise(u,v,128);
      let a=u, b=v;
      if(style===4) {
        a=Math.floor((u+v)*12)/12;
        b=Math.floor((v-u)*18)/18;
      } else if(style===2||style===8) {
        b=v+u+(noise(u,v,5)-.5)*.16;
      } else if(!digital) {
        a+=(noise(u,v,7)-.5)*.1;
        b+=(noise(v,u,8)-.5)*.08;
      }
      const band=style===2||style===8;
      const broad=noise(a,b,band?3:6,band?16:6);
      const mid=noise(a,b,band?7:15,band?32:15);
      const edge=noise(a,b,32);
      let h=.56*broad+.26*mid+.13*edge+.05*fine;
      if(style===6) h=.7*mid+.3*edge;
      if(style===8) h=.55*mid+.3*broad+.15*fine;
      let ink=h<.32?0:h<.45?1:h<.56?2:h<.69?3:4;
      if(style===10) ink=Math.abs(h-.5)<.028?4:h<.46?1:0;
      if(contour && (h*(style===9?24:13))%1<.13) ink=ink>2?1:4;
      if(style===7) {
        const hx=u*16, hy=v*18;
        const dx=Math.abs(hx-Math.floor(hx)-.5);
        const dy=Math.abs(hy-Math.floor(hy)-.5);
        if(Math.min(Math.max(dx,dx*.5+dy),Math.max(.5-dx,(.5-dx)*.5+.5-dy))>.31) ink=4;
      }
      if(fine>.79 && mid<.5) ink=0;
      if(fleck>.86 && edge>.52) ink=4;
      let color=item.colors[ink], blend=0, nextColor=color;
      if (style===12) {
        const wave = v + .18*Math.sin(u*Math.PI*2) + .24*(broad-.5);
        const light = Math.pow(.5+.5*Math.sin(4*Math.PI*wave), 1.6);
        const level = Math.min(3.999, light*(3.4+fine*.6) + .3*mid);
        const low = Math.floor(level);
        color=item.colors[low];
        nextColor=item.colors[low+1];
        blend=level-low;
      }
      const grain=(random()-.5)*14+(fleck-.5)*13+(fine-.5)*9;
      for(let c=0;c<3;c++) data[p+c]=color[c]+(nextColor[c]-color[c])*blend+grain;
      data[p+3]=255;
    }
    ctx.putImageData(image,0,0);
  }

  const items=[{id:'standard',name:'Заводская раскраска',pattern:'Штатная',base:'#424c37',price:0},
    ...generatedItems, ...sets.flatMap(set => set.skins), bonus, ...PVO.collections.paints];
  const grid=document.getElementById('camouflage-grid');
  const count=document.getElementById('camouflage-count');
  const baseMaps=new WeakMap();
  let filter='all';
  // The garage may show another vehicle while the current one remains in the world.
  const equippedTexture = {}, menuTextures = new Map(), previewTexture = {};
  let vehicleId = PVO.profile.selectedVehicle;
  const previews = new WeakMap();

  function getTexture(item, slot) {
    if(slot.id===item.id) return slot.texture;
    let currentTexture=slot.texture;
    if(!currentTexture) {
      currentTexture=new THREE.CanvasTexture(document.createElement('canvas'));
      currentTexture.wrapS=currentTexture.wrapT=THREE.RepeatWrapping;
      currentTexture.anisotropy=PVO.isTouchDevice?2:4;
      currentTexture.encoding=THREE.sRGBEncoding;
    }
    currentTexture.repeat.setScalar(item.setId ? 1 : 2);
    paint(currentTexture.image,item,item.setId ? 512 : PVO.isTouchDevice || slot!==equippedTexture ? 256 : 512);
    currentTexture.needsUpdate=true;
    slot.id=item.id;
    slot.texture=currentTexture;
    return currentTexture;
  }

  const pending=new Set();
  let scheduled=false;
  function drawNext() {
    scheduled=false;
    for(const canvas of pending) {
      pending.delete(canvas);
      if(!canvas.isConnected || !canvas.offsetWidth) continue;
      paint(canvas,canvas.paintItem,128);
      canvas.ready=true;
      break;
    }
    if(pending.size) schedule();
  }
  function schedule() {
    if(!scheduled) requestAnimationFrame(drawNext);
    scheduled=true;
  }
  const observer=window.IntersectionObserver && new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries) {
      if(isIntersecting && !target.ready) pending.add(target);
      else if(!isIntersecting) {
        pending.delete(target);
        if(target.ready) {target.width=target.height=1;target.ready=false;}
      }
    }
    if(pending.size) schedule();
  },{rootMargin:'120px'});

  function applyMaterial(material, id, slot, previewItem) {
    if (!material) return;
    const paintId = PVO.getLook(id).paint;
    const item = previewItem || items.find(camo => camo.id === paintId);
    if (!baseMaps.has(material)) baseMaps.set(material, {map: material.map, color: material.color.clone()});
    const base = baseMaps.get(material);
    const previousMap = material.map;
    material.color.copy(base.color);
    if (!item || item.id === 'standard') {
      material.map = base.map;
    } else {
      if (item.category==='cases') material.color.setHex(0xffffff);
      material.map = getTexture(item, previewItem ? previewTexture : slot);
    }
    if (previousMap !== material.map) material.needsUpdate = true;
  }

  const peerSlot={};
  function applyPeer(model,look) {
    const id=model.group.userData.lookVehicleId;
    const paint=items.find(c=>c.id===look.paint) || items.find(c=>c.id==='standard');
    applyMaterial(model.materials?.camoMat,id,peerSlot,paint);
    PVO.kits.livery(model.group,id,paint);
  }

  function applyToModel(model) {
    if (!model) return;
    const id=model.group.userData.lookVehicleId;
    applyMaterial(model.materials?.camoMat, id, equippedTexture);
    PVO.kits.livery(model.group,id,items.find(x=>x.id===PVO.getLook(id).paint));
  }

  function applyToGroup(group) {
    if (!group) return;
    // Late loading of Pickup-Lite must not recolor another vehicle on display.
    const id = group.userData.previewVehicleId;
    if(PVO.bay?.active){
      PVO.bay.effects.bindPaint(group.userData.camouflageMaterial);
      PVO.bay.dirty();
    }
    if (!menuTextures.has(id)) menuTextures.set(id, {});
    applyMaterial(group.userData.camouflageMaterial, id, menuTextures.get(id), previews.get(group));
    PVO.kits.livery(group,id,previews.get(group) || items.find(x=>x.id===PVO.getLook(id).paint));
  }

  function tryOn(group, item) {
    if(PVO.bay?.active)PVO.bay.effects.cancelPaintUnless(item?.id||PVO.getLook(group.userData.previewVehicleId).paint);
    if (item) previews.set(group, item);
    else previews.delete(group);
    applyToGroup(group);
  }

  function equip(item, id = PVO.profile.selectedVehicle) {
    if (!PVO.profile.ownedCamouflages.includes(item.id)) return;
    PVO.setLook(id, {paint:item.id});
    if (id===PVO.activeVehicleId) applyToModel(PVO.activePickupModel);
    if(PVO.applyMenuCamouflage) PVO.applyMenuCamouflage();
    PVO.saveProfile('urgent');
  }

  const buy=document.getElementById('paint-buy');
  const preview=document.getElementById('paint-preview');
  let focused, tiles=new Map();

  function inspect(item) {
    const old=tiles.get(focused);
    if(old) old.setAttribute('aria-pressed','false');
    focused=item;
    tiles.get(item).setAttribute('aria-pressed','true');
    const owned=PVO.profile.ownedCamouflages.includes(item.id);
    const installed=PVO.getLook(vehicleId).paint===item.id;
    PVO.workshop.previewPaint(item);
    document.getElementById('paint-name').textContent=item.name;
    document.getElementById('paint-style').textContent=item.pattern;
    if(item.id!=='standard') paint(preview,item,128);
    else {preview.width=1;preview.style.background=item.base;}
    const locked = !PVO.workshop.canSave();
    buy.disabled=locked || installed || (!owned && PVO.profile.dollars<item.price);
    buy.textContent=locked ? PVO.t('lookLocked') : installed ? '✓ '+PVO.t('equipped')
      : owned ? PVO.t('caseEquip') : PVO.t('vehicleBuy')+' $'+item.price.toLocaleString('en-US');
  }

  buy.onclick=()=>{
    const item=focused, profile=PVO.profile;
    if(!item || !PVO.workshop.canSave() || item.id===PVO.getLook(vehicleId).paint) return;
    const purchase=!profile.ownedCamouflages.includes(item.id);
    if(purchase){
      if(!item.price || profile.dollars<item.price) return;
      profile.dollars-=item.price;
      PVO.purchases.add('paint',item.id,item.name,item.price);
      profile.ownedCamouflages.push(item.id);
    }
    equip(item,vehicleId);
    PVO.updateMoneyUI();
    tiles.forEach((tile,other)=>updateTile(tile,other));
    inspect(item);
    if(purchase && PVO.bay?.active)PVO.bay.effects.bought(vehicleId,item);
  };

  function updateTile(tile,item){
    const equipped=PVO.getLook(vehicleId).paint===item.id;
    tile.classList.toggle('equipped',equipped);
    tile.lastChild.textContent=equipped?'✓':PVO.profile.ownedCamouflages.includes(item.id)?PVO.t('lookMine'):'$'+item.price.toLocaleString('en-US');
  }

  function render(id = vehicleId) {
    vehicleId=id;
    const owned=PVO.profile.ownedCamouflages;
    const catalog=items.filter(item=>item.category!=='cases'||owned.includes(item.id));
    const visible=catalog.filter(item=>filter==='all'||(filter==='owned'?owned.includes(item.id):item.category===filter));
    if (!visible.length) {
      document.querySelector('[data-camouflage-filter="all"]').click();
      return;
    }
    count.textContent=visible.length+' / '+catalog.length;
    if(observer) observer.disconnect();
    pending.clear();
    tiles.clear();
    grid.replaceChildren();
    grid.scrollTop=0;
    const fragment=document.createDocumentFragment();
    for(const item of visible) {
      const tile=document.createElement('button');
      tile.type='button';
      tile.className='paint-tile';
      tile.title=item.name+' · '+item.pattern;
      tile.setAttribute('aria-label',tile.title);
      tile.setAttribute('aria-pressed','false');
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1;
      canvas.style.background=item.base;
      if(item.id!=='standard'){
        canvas.paintItem=item;
        if(observer) observer.observe(canvas);
        else {pending.add(canvas);schedule();}
      }
      const title=document.createElement('span');
      title.textContent=item.name;
      tile.append(canvas,title,document.createElement('b'));
      updateTile(tile,item);
      tile.onclick=()=>inspect(item);
      tiles.set(item,tile);
      fragment.append(tile);
    }
    grid.append(fragment);
    inspect(visible.find(item=>item.id===PVO.getLook(vehicleId).paint)||visible[0]);
  }


  document.querySelectorAll('[data-camouflage-filter]').forEach(button => {
    button.addEventListener('click', () => {
      filter = button.dataset.camouflageFilter;
      document.querySelectorAll('[data-camouflage-filter]').forEach(option => {
        const active = option === button;
        option.classList.toggle('is-active', active);
        option.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      render();
    });
  });

  PVO.camouflages = { applyPeer, items, sets, bonus, paint, render, equip, tryOn, applyToModel, applyToGroup };
})(window.PVO);
