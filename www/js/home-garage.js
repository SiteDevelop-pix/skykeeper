(function(PVO){
  'use strict';
  const items=[
    ['studio','lightbulb',1800],['locker','box-archive',3200],
    ['lift','up-down',6500],['lounge','mug-hot',4200]
  ];
  const words={
    ru:{
      walk:'Прогулка',car:'К машине',tools:'Улучшения',garage:'Мой ангар',level:'Уровень',
      open:'Открыть ворота',close:'Закрыть ворота',up:'Поднять',down:'Опустить',
      light:['Дневной свет','Тёплый свет','Осмотр'],reset:'Вернуть ракурс',
      studio:['Рабочий свет','Дополнительные лампы и белый свет для осмотра окраски.'],
      locker:['Шкаф комплектов','Сохраняет камуфляж и обвесы отдельно для каждой машины.'],
      lift:['Подъёмник','Поднимает машину на 1,55 м для осмотра снизу.'],
      lounge:['Уголок отдыха','Диван, торшер и кубки за 10, 50 и 150 сбитых целей.'],
      save:'Сохранить',apply:'Установить',saved:'Комплект сохранён',applied:'Комплект установлен',
      own:'Для своей машины',installed:'Установлено',buy:'Купить',cancel:'Отмена',
      goals:'Сбито целей',kits:'Верстак · Обвесы',paint:'Покраска',preset:'Шкаф комплектов',
      keys:'WASD — ходить  ·  Потяните для обзора  ·  E — действие',
      touch:'Слева — джойстик. Ведите пальцем по гаражу для обзора.'
    },
    ua:{
      walk:'Прогулянка',car:'До машини',tools:'Покращення',garage:'Мій ангар',level:'Рівень',
      open:'Відкрити ворота',close:'Закрити ворота',up:'Підняти',down:'Опустити',
      light:['Денне світло','Тепле світло','Огляд'],reset:'Повернути ракурс',
      studio:['Робоче світло','Додаткові лампи та біле світло для огляду фарбування.'],
      locker:['Шафа комплектів','Зберігає камуфляж та обвіси окремо для кожної машини.'],
      lift:['Підіймач','Підіймає машину на 1,55 м для огляду знизу.'],
      lounge:['Куточок відпочинку','Диван, торшер та кубки за 10, 50 і 150 збитих цілей.'],
      save:'Зберегти',apply:'Встановити',saved:'Комплект збережено',applied:'Комплект встановлено',
      own:'Для власної машини',installed:'Встановлено',buy:'Купити',cancel:'Скасувати',
      goals:'Збито цілей',kits:'Верстак · Обвіси',paint:'Фарбування',preset:'Шафа комплектів',
      keys:'WASD — рух  ·  Потягніть для огляду  ·  E — дія',
      touch:'Ліворуч джойстик. Проведіть пальцем для огляду.'
    },
    en:{
      walk:'Walk',car:'Vehicle',tools:'Upgrades',garage:'My garage',level:'Level',
      open:'Open door',close:'Close door',up:'Raise',down:'Lower',
      light:['Daylight','Warm light','Inspection'],reset:'Reset view',
      studio:['Work lights','Additional lamps and neutral white light for checking the finish.'],
      locker:['Equipment locker','Save a paint and accessory preset for each vehicle.'],
      lift:['Scissor lift','Raise the vehicle by 1.55 m to inspect the underside.'],
      lounge:['Break area','Sofa, reading lamp and trophies for 10, 50 and 150 targets down.'],
      save:'Save',apply:'Apply',saved:'Preset saved',applied:'Preset applied',
      own:'Owned vehicles only',installed:'Installed',buy:'Buy',cancel:'Cancel',
      goals:'Targets down',kits:'Workbench · Accessories',paint:'Paint',preset:'Equipment locker',
      keys:'WASD to walk  ·  Drag to look around  ·  E to interact',
      touch:'Use the left stick to move. Swipe to look around.'
    }
  };
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  // Keep the icon-only controls legible when the device is offline.
  const paths={
    'person-walking':'M14 5a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 14 5ZM5 13l2-5 5-1 4 5 4 1M12 7l-2 7 5 3 1 5M10 14l-2 4-4 3',
    'car-side':'M6 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 16h6M3 15H2v-5l4-5h8l4 5 4 1v4h-1M3 10h15M10 5v5',
    warehouse:'M2 21V7L12 2l10 5v14H2ZM6 21V10h12v11M6 14h12M6 17h12',
    'door-closed':'M2 21V4h20v17H2ZM3 8h18M3 12h18M3 16h18M10 19h4',
    'door-open':'M2 21V4h20v17M2 8h20M12 21V11m-4 4 4-4 4 4',
    sun:'M12 17a5 5 0 1 0 0-10 5 5 0 1 0 0 10ZM12 2v2M12 20v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    moon:'M20 15A9 9 0 0 1 9 3a9.3 9.3 0 1 0 11 12Z',
    lightbulb:'M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8H9ZM10 21h4',
    'up-down':'M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5',
    'rotate-left':'M3 3v6h6M3 9a9 9 0 1 1 1 9',
    'box-archive':'M3 3h18v5H3ZM5 8v13h14V8M10 12h4',
    'mug-hot':'M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 10h2a3 3 0 0 1 0 6h-2M8 6 7 3M13 6l-1-3',
    xmark:'M5 5l14 14M5 19 19 5',plus:'M4 12h16M12 4v16',check:'M3 12l6 6L21 5'
  };
  const icon=id=>'<i aria-hidden="true"><svg viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg></i>';
  const price=n=>'$'+n.toLocaleString('en-US');
  PVO.initHomeGarage=function(scene,camera,platform,vehicle,canvas){
    const el=id=>document.getElementById(id);
    const panel=el('panel-garage'),host=el('garage-preview-host');
    const display=host.parentElement;
    const controls=['walk','tools','door','light','lift','reset'];
    display.insertAdjacentHTML('beforeend',
      '<div class="bay-bar">'+controls.map(id=>'<button type="button" id="bay-'+id+'"></button>').join('')+'</div>'+
      '<div id="bay-message" role="status" hidden></div>'+
      '<button type="button" id="bay-near" hidden></button>'+
      '<div id="bay-stick" hidden><b></b></div>');
    const aside=document.createElement('aside');
    aside.id='bay-upgrades';aside.hidden=true;display.parentElement.append(aside);
    const stick=el('bay-stick'),near=el('bay-near'),message=el('bay-message');
    const keys=new Set(),home=()=>PVO.profile.garageHome;
    const owns=id=>home().upgrades.includes(id);
    const lights=scene.children.filter(node=>node.isLight);
    let room,backup,t,active=false,walking=false,tools=false,confirmKey='',selected;
    let azimuth,eye,zoom,yaw,pitch,x,z,axisX=0,axisZ=0,stickId=null;
    let door=0,opening=false,height=0,raised=false,light=0;
    let action='',timer,dirtyUntil=0,summary='',lastBusy=false;
    const dirty=(ms=120)=>{dirtyUntil=performance.now()+ms;};
    function tell(text,ms=2350){
      clearTimeout(timer);message.textContent=text;message.hidden=false;
      timer=setTimeout(()=>{message.hidden=true;},ms);
    }
    function resetView(){
      azimuth=.71;eye=3.12;zoom=0;dirty();
    }
    function refreshRoom(){
      for(const [key] of items)room[key].visible=owns(key);
      room.cups.forEach((cup,i)=>cup.visible=PVO.profile.totalKills>=[10,50,150][i]);
      const name=el('profile-account-name')?.textContent.trim();
      room.writeName(name && !name.includes('@')?name.slice(0,24):t.garage,1+home().upgrades.length);
      if(!owns('studio') && light===2)light=0;
      if(!owns('lift')){height=0;raised=false;}
      illuminate();
    }
    function illuminate(){
      const warm=light===1,white=light===2;
      lights.forEach((lamp,i)=>{
        const base=backup.lights[i];
        lamp.color.copy(base.color);
        if(white)lamp.color.setHex(0xf6fbff);
        if(warm)lamp.color.multiplyScalar(.94).multiply(warmTints[i%2]);
        lamp.intensity=base.intensity*(white?1.26:warm ? .91 : 1)+(lamp.isHemisphereLight?door*.25:0);
      });
      room.slab.material.color.setHex(white?0xffffff:warm?0xe6b889:0xe8e2d7);
      room.fixture.color.setHex(white?0xf8ffff:warm?0xffcb89:0xffefdc);
      dirty();
    }
    const warmTints=[new THREE.Color(1,.86,.71),new THREE.Color(1,.75,.49)];
    function button(id,symbol,label,pressed){
      const b=el('bay-'+id);
      b.innerHTML=icon(symbol)+'<span>'+label+'</span>';
      b.title=label;b.setAttribute('aria-label',label);
      if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
    }
    function bar(){
      button('walk',walking?'car-side':'person-walking',walking?t.car:t.walk,walking);
      button('tools','warehouse',t.tools,tools);
      button('door','door-'+(opening?'open':'closed'),opening?t.close:t.open,opening);
      button('light',['sun','moon','lightbulb'][light],t.light[light]);
      button('lift','up-down',raised?t.down:t.up,raised);
      button('reset','rotate-left',t.reset);
      el('bay-lift').hidden=!owns('lift');
      el('bay-reset').hidden=walking;
      el('bay-tools').hidden=walking;
    }
    function drawUpgrades(){
      const p=PVO.profile,v=PVO.shop.currentGarageVehicle();
      const canUse=v?.preview && (p.ownedVehicles.includes(v.id)||v.temporaryAvailable);
      const saved=home().presets[v?.id];
      let html='<header><div><small>'+t.level+' 0'+(1+home().upgrades.length)+' / 05</small><h2>'+t.garage+'</h2></div>'+
        '<button type="button" data-op="exit" aria-label="'+t.car+'">'+icon('xmark')+'</button></header>';
      for(const [key,symbol,cost] of items){
        const bought=owns(key),pending=key===confirmKey;
        html+='<section id="bay-item-'+key+'" class="'+(bought?'built':'')+'"><div class="bay-item">'+icon(symbol)+
          '<div><strong>'+t[key][0]+'</strong><p>'+t[key][1]+'</p></div></div><footer>';
        if(bought)html+='<small>'+icon('check')+' '+t.installed+'</small>';
        else {
          if(pending)html+='<button type="button" data-op="cancel">'+t.cancel+'</button>';
          html+='<button type="button" class="bay-price" data-op="'+key+'" '+(p.dollars>=cost?'':'disabled')+'>'+
            (pending?t.buy+' ':icon('plus')+' ')+price(cost)+'</button>';
        }
        if(bought && key==='lounge')html+='<small>'+t.goals+' · '+p.totalKills+'</small>';
        html+='</footer>';
        if(bought && key==='locker')html+='<div class="bay-preset"><b></b>'+
          (canUse?'<button type="button" data-op="save">'+t.save+'</button><button type="button" data-op="apply" '+
            (saved?'':'disabled')+'>'+t.apply+'</button>':'')+'</div>';
        html+='</section>';
      }
      aside.innerHTML=html;
      const caption=aside.querySelector('.bay-preset b');
      if(caption)caption.textContent=canUse?el('garage-vehicle-name').textContent:t.own;
    }
    function showTools(on,focus){
      tools=on;confirmKey='';aside.hidden=!on;
      panel.classList.toggle('bay-tools',on);
      if(on){
        drawUpgrades();aside.scrollTop=0;
        if(focus)aside.scrollTop=el('bay-item-'+focus).offsetTop-10;
      }
      bar();dirty();
    }
    function preset(op){
      const v=PVO.shop.currentGarageVehicle();
      if(!owns('locker') || !v?.preview || !(PVO.profile.ownedVehicles.includes(v.id)||v.temporaryAvailable))return;
      const id=v.id,previous=home().presets[id];
      if(op==='save'){
        home().presets[id]={...PVO.getLook(id),updated:Math.max(Date.now(),(previous?.updated||0)+1)};
      }else{
        if(!previous)return;
        const {front,sides,paint}=previous;
        PVO.setLook(id,{front,sides,paint});
        if(id===PVO.activeVehicleId){
          PVO.camouflages.applyToModel(PVO.activePickupModel);
          PVO.kits.apply(PVO.pickupGroup,id,PVO.getLook(id));
        }
        PVO.shop.renderGarage();
      }
      PVO.saveProfile('urgent');drawUpgrades();dirty();tell(op==='save'?t.saved:t.applied);
    }
    aside.addEventListener('click',event=>{
      const op=event.target.closest('button')?.dataset.op;
      if(!active || !tools || !op)return;
      if(op==='exit')return showTools(false);
      if(op==='save'||op==='apply')return preset(op);
      const item=items.find(row=>row[0]===op);
      if(!item || op!==confirmKey){confirmKey=item?op:'';drawUpgrades();return;}
      const cost=item[2],p=PVO.profile;
      if(owns(op)||!(p.dollars>=cost))return;
      confirmKey='';p.dollars-=cost;home().upgrades.push(op);
      PVO.purchases.add('garage',op,t[op][0],cost);
      PVO.saveProfile('urgent');PVO.updateMoneyUI();PVO.shop.renderGarage();
      if(op==='studio')light=2;
      if(op==='lift')raised=true;
      resetView();
      if(op==='lounge')azimuth=-2.35;
      if(op==='locker')azimuth=-.5;
      refreshRoom();bar();drawUpgrades();tell(t.installed+' · '+t[op][0]);
    });

    function switchDoor(){
      opening=!opening;
      if(!walking){resetView();azimuth=Math.PI+.44;}
      action='';bar();dirty();
    }
    function switchLight(){
      light=(light+1)%(owns('studio')?3:2);
      illuminate();bar();tell(t.light[light]);
    }
    function switchLift(){
      if(!owns('lift'))return;
      raised=!raised;
      if(!walking){resetView();eye=raised ? .68 : 3.12;}
      action='';bar();dirty();
    }
    function stop(){
      keys.clear();axisX=axisZ=0;stickId=null;
      stick.firstElementChild.style.transform='';
    }
    function walk(on){
      stop();walking=on;action='';near.hidden=true;stick.hidden=!on;
      panel.classList.toggle('bay-walk',on);
      if(on){
        x=4.1;z=6.65;yaw=.57;pitch=-.085;
        tell(PVO.isTouchDevice?t.touch:t.keys,4700);
      }else message.hidden=true;
      showTools(false);
    }
    el('bay-tools').onclick=()=>showTools(!tools);
    el('bay-walk').onclick=()=>walk(!walking);
    el('bay-reset').onclick=resetView;
    el('bay-door').onclick=switchDoor;
    el('bay-light').onclick=switchLight;
    el('bay-lift').onclick=switchLift;
    function inside(px,pz,large){
      if((px+4.15)**2+(pz+8.83)**2<1.3)return false;
      if(Math.abs(px)>9 || Math.abs(pz)>10.94)return false;
      if(Math.abs(px)<(large?2.05:1.67) && Math.abs(pz)<(room.lift.visible?5.46:large?4.98:3.35))return false;
      if(px< -8.03 && pz< -1.85 || px< -8.3 && pz>4 && pz<6.7)return false;
      if(px> -7.48 && px< -5.45 && pz> -7.26 && pz< -5.71)return false;
      if(pz< -9.85 && (Math.abs(px)<3.65 || px< -4.92 || room.locker.visible && px>3.94 && px<7.96))return false;
      if(px>8.08 && pz< -3.15 && pz> -8.85)return false;
      if(room.lounge.visible && (px>7.31 && pz>4.29 && pz<9.65 || (px-6.71)**2+(pz-6.6)**2<1.15))return false;
      return true;
    }
    function move(dt,large){
      const held=(a,b)=>keys.has(a)||keys.has(b)?1:0;
      const right=axisX+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
      const forward=-axisZ+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
      if(!right && !forward)return;
      const step=dt*3.85/Math.max(1,Math.hypot(right,forward));
      const dx=(right*Math.cos(yaw)-forward*Math.sin(yaw))*step;
      const dz=(-forward*Math.cos(yaw)-right*Math.sin(yaw))*step;
      if(inside(x+dx,z,large))x+=dx;
      if(inside(x,z+dz,large))z+=dz;
      dirty();
    }
    function nearby(){
      let next='',label;
      if(z>8.45 && Math.abs(x)<6.5){next='door';label=opening?t.close:t.open;}
      else if(z< -7.72 && Math.abs(x)<3.5){next='kits';label=t.kits;}
      else if(z< -7.72 && x>3.5){next='preset';label=t.preset;}
      else if((x+6.45)**2+(z+6.49)**2<6.6){next='paint';label=t.paint;}
      else if(room.lift.visible && Math.abs(x)<3.2 && Math.abs(z)<5.8){next='lift';label=raised?t.down:t.up;}
      else if((x>5.25 && z>4.15 && z<9.32)||(x< -4 && z< -8.3)){
        next='lounge';label=room.lounge.visible?t.goals+' · '+PVO.profile.totalKills:t.lounge[0];
      }else if(x>6.1 && z< -3.3){next='light';label=t.light[(light+1)%(room.studio.visible?3:2)];}
      if(next===action && (next || near.hidden))return;
      action=next;near.hidden=!next;
      near.textContent=next?(PVO.isTouchDevice?'':'E  ·  ')+label:'';
    }
    function interact(){
      if(!walking || !action)return;
      switch(action){
        case 'door':return switchDoor();
        case 'lift':return switchLift();
        case 'light':action='';return switchLight();
        case 'kits':case 'paint':return PVO.ui.showMenuScreen('camouflages',action==='kits'?'kits':undefined);
        default:{
          const key=action==='preset'?'locker':'lounge';
          walk(false);showTools(true,key);break;
        }
      }
    }
    near.onclick=interact;
    function keyEvent(e){
      if(!walking || !['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE'].includes(e.code))return;
      e.stopImmediatePropagation();e.preventDefault();
      if(e.type==='keyup')keys.delete(e.code);
      else if(e.code==='KeyE'){if(!e.repeat)interact();}
      else keys.add(e.code);
    }
    window.addEventListener('keydown',keyEvent,true);
    window.addEventListener('keyup',keyEvent,true);
    window.addEventListener('blur',stop);
    function steer(e){
      if(e.pointerId!==stickId)return;
      const rect=stick.getBoundingClientRect();
      const dx=e.clientX-rect.left-rect.width/2,dz=e.clientY-rect.top-rect.height/2;
      const radius=rect.width*.31,scale=Math.max(radius,Math.hypot(dx,dz));
      axisX=dx/scale;axisZ=dz/scale;
      stick.firstElementChild.style.transform='translate('+axisX*radius+'px,'+axisZ*radius+'px)';
    }
    stick.onpointerdown=e=>{
      if(stickId!==null)return;
      stickId=e.pointerId;stick.setPointerCapture(stickId);steer(e);
    };
    stick.onpointermove=steer;
    stick.onpointercancel=stick.onlostpointercapture=stick.onpointerup=e=>{
      if(stickId===e.pointerId)stop();
    };
    canvas.addEventListener('wheel',e=>{
      if(!active || walking)return;
      e.preventDefault();zoom=clamp(zoom+e.deltaY*.003,-2.45,1.4);dirty();
    },{passive:false});
    function drag(dx,dy){
      if(walking){yaw-=dx*.005;pitch=clamp(pitch-dy*.005,-1.33,1.32);}
      else{azimuth-=dx*.008;eye=clamp(eye+dy*.017,.46,4.96);}
      dirty();
    }
    const daylight=new THREE.Color(0x9baeb9);
    const effects=PVO.makeBayEffects(scene,vehicle,canvas);
    function mounted(){
      if(canvas.parentElement.id==='workshop-model'){
        if(walking)walk(false);
        effects.reset();
      }
      effects.mount();
      dirty();
    }
    function prepare(){
      if(!room){room=PVO.buildHomeGarage();scene.add(room.root);}
      return room;
    }
    function enter(){
      if(active)return mounted();
      prepare();
      scene.background=daylight;
      backup={
        position:camera.position.clone(),rotation:camera.rotation.clone(),fov:camera.fov,
        zoom:camera.zoom,near:camera.near,angle:vehicle.rotation.y,
        lights:lights.map(l=>({color:l.color.clone(),intensity:l.intensity}))
      };
      t=words[PVO.profile.settings.language]||words.ru;
      PVO.profile.garageHome=PVO.homeState(PVO.profile);
      active=true;platform.visible=false;room.root.visible=true;
      PVO.departure.warmPanorama(scene,dirty);
      canvas.style.visibility='';camera.near=.05;camera.zoom=1;
      door=height=light=0;opening=raised=false;summary='';
      resetView();refreshRoom();walk(false);tick(0);
    }
    function leave(){
      if(!active)return;
      effects.reset();
      room.shadow.visible=true;
      scene.background=null;
      walk(false);active=false;room.root.visible=false;platform.visible=true;
      vehicle.visible=true;vehicle.position.y=0;vehicle.rotation.y=backup.angle;
      camera.position.copy(backup.position);camera.rotation.copy(backup.rotation);
      camera.fov=backup.fov;camera.near=backup.near;camera.zoom=backup.zoom;
      camera.updateProjectionMatrix();
      lights.forEach((l,i)=>{l.color.copy(backup.lights[i].color);l.intensity=backup.lights[i].intensity;});
      clearTimeout(timer);backup=null;
    }
    const counter=el('garage-counter');
    if(window.ResizeObserver)new ResizeObserver(()=>dirty()).observe(host);
    function tick(dt){
      const busy=host.hasAttribute('aria-busy');
      const label=counter.textContent;
      if(summary!==label || busy!==lastBusy || canvas.hidden){
        selected=PVO.shop.currentGarageVehicle();summary=label;lastBusy=busy;
        canvas.hidden=false;
        if(tools)drawUpgrades();
        dirty();
      }
      const large=selected?.id==='kraz6322'||selected?.id==='strela10';
      vehicle.visible=!busy && !!selected?.preview && vehicle.userData.previewVehicleId===selected.id;
      room.shadow.visible=vehicle.visible;
      vehicle.rotation.y=selected?.id==='kraz6322'?0:Math.PI;
      const d=opening?1:0,h=raised?1.55:0;
      if(door!==d){door=opening?Math.min(1,door+dt*.71):Math.max(0,door-dt*.71);illuminate();}
      if(height!==h){height+=clamp(h-height,-dt*.97,dt*.97);dirty();}
      if(walking){move(dt,large);nearby();}
      if(effects.moving)dirty();
      if(performance.now()>dirtyUntil)return;
      vehicle.position.y=room.pose(door,height,large);
      effects.advance(dt,selected?.id,vehicle.visible,vehicle.position.y,room.shadow,large);
      const aspect=Math.max(.45,camera.aspect);
      const fov=walking?69:clamp((large?63:55)/Math.min(1,aspect),53,82);
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
      if(walking){
        camera.position.set(x,1.64,z);
        camera.rotation.set(pitch,yaw,0,'YXZ');
      }else{
        let distance=clamp((large?8.2:6.9)/Math.min(1.1,aspect)+zoom,large?5.92:4.32,8.65);
        const sx=Math.sin(azimuth),cz=Math.cos(azimuth);
        const y=Math.min(5.1,eye+height*.39);
        if(y<2.32){
          while(distance>5.7 && !inside(sx*distance,cz*distance,large))distance-=.16;
        }
        camera.position.set(sx*distance,y,cz*distance);
        camera.lookAt(0,(large?1.42:1.1)+height*.86,0);
      }
    }
    function escape(){
      if(!active)return false;
      if(walking)walk(false);
      else if(tools)showTools(false);
      else return false;
      return true;
    }
    return {enter,leave,tick,drag,escape,prepare,effects,dirty,get active(){return active;},get walking(){return walking;},
      get moving(){return performance.now()<=dirtyUntil;}};
  };
})(window.PVO);
