(function(PVO){
  'use strict';
  const $=key=>document.getElementById('mp-'+key);
  const panel=document.getElementById('multiplayer-panel'),button=document.getElementById('btn-multiplayer');
  const state=PVO.state,bay=PVO.coopBay,outfit=PVO.coopOutfit;
  const levels={easy:'Лёгкая',medium:'Средняя',hard:'Сложная',dangerous:'Опасная'};
  const times=new Map([['0.36','Утро'],['0.5','День'],['0.75','Закат'],['0','Ночь']]);
  let link,peer,me,scene,host=true,ready=false,revision=0,starting=false,active=false,paused=false,previousTime;
  let launchTimer,toastTimer,otherIdle=0,idle=0,activity=0,remoteReport,watch,expiry;
  let level='medium',time='0.36',listed=true,secret='',page='home',connectedRoom=false,editing=false;
  const kills=new Set();
  const now=()=>Date.now();
  const local=()=>({
    name:(window.firebase?.auth?.()?.currentUser?.displayName||(host?'Ведущий':'Напарник')).slice(0,24),
    vehicle:PVO.profile.selectedVehicle,weapon:PVO.getSelectedWeaponId(),look:PVO.getLook()
  });
  function status(msg='',error=false,duration=0){
    clearTimeout(toastTimer);
    $('status').textContent=msg;$('status').classList.toggle('error',error);
    if(duration)toastTimer=setTimeout(()=>status(),duration);
  }
  function touched(e){
    if(!link||!e.isTrusted||e.repeat)return;
    idle=now();
    if(peer&&idle-activity>3000){activity=idle;link.send(['activity']);}
  }
  for(const type of ['pointermove','pointerdown','keydown','wheel','touchmove'])
    window.addEventListener(type,touched,{capture:true,passive:true});
  setInterval(()=>{
    if(!link)return;
    if(now()-idle>=300000 || (peer&&now()-otherIdle>305000)){
      if(host&&peer&&now()-idle<300000)return lostPartner('Напарник неактивен.');
      link.send(['idle']);failure('Смена закрыта после 5 минут бездействия.');
    }
  },1000);
  function unwatch(){
    watch?.();watch=null;clearTimeout(expiry);
  }
  function empty(text,hint){
    const row=document.createElement('div'),b=document.createElement('b');
    row.className='mp-empty';b.textContent=text;
    row.append(b,hint||'');bay.icon(row,'world');$('list').replaceChildren(row);
  }
  function rooms(){
    unwatch();
    if(panel.hidden||page!=='directory'||link)return;
    const user=window.firebase?.auth?.()?.currentUser;
    if(!user)return empty('Войди в игру, чтобы увидеть комнаты');
    empty('Ищем напарников…');
    watch=firebase.firestore().collection('coopDirectory').orderBy('created','desc').limit(20).onSnapshot(snap=>{
      const render=()=>{
        clearTimeout(expiry);
        if(page!=='directory'||link||panel.hidden)return;
        $('list').replaceChildren();
        let until=Infinity;
        snap.forEach(doc=>{
          const r=doc.data(),remaining=r.created?.toMillis()+590000-now();
          if(!(remaining>0)||r.owner===user.uid)return;
          until=Math.min(until,remaining);
          const btn=document.createElement('button'),name=document.createElement('strong'),seat=document.createElement('small');
          name.textContent=r.name||'Ведущий';seat.textContent='1 / 2';
          bay.icon(btn,r.locked?'lock':'people');btn.append(name,seat,bay.icon(document.createElement('i'),'right'));
          btn.setAttribute('aria-label',name.textContent+(r.locked?' · нужен пароль':' · войти'));
          btn.onclick=()=>{if(!link){if(r.locked)joinSheet(doc.id,true);else open(doc.id);}};
          $('list').append(btn);
        });
        if(!$('list').childElementCount)empty('Пока нет открытых комнат','Создай свою в ангаре или войди по приглашению.');
        if(Number.isFinite(until))expiry=setTimeout(render,until+50);
      };
      render();
    },()=>empty('Список недоступен','Обнови список или войди по коду.'));
  }
  function view(next){
    page=panel.dataset.page=next;
    const inRoom=page==='room',kit=page==='kit';
    $('tabs').hidden=inRoom||kit;
    $('kit-tabs').hidden=$('kit').hidden=!kit;
    $('room-head').hidden=$('actions').hidden=$('room').hidden=!inRoom;
    $('entry').hidden=page!=='home';$('directory').hidden=page!=='directory';
    $('foot').hidden=kit||page==='directory';
    $('home').setAttribute('aria-pressed',String(page==='home'));
    $('public').setAttribute('aria-pressed',String(page==='directory'));
    $('close').title=inRoom?'Покинуть комнату':kit?'К отряду':'В меню';
    unwatch();
    if(page==='directory')rooms();
    bay.sync(me,peer,host,next);
    if(inRoom)paint();
  }
  function closeSheet(){
    $('sheet').hidden=true;
    $('entry').inert=$('header').inert=$('directory').inert=$('foot').inert=false;
    status();
  }
  function sheet(join){
    $('sheet').hidden=false;$('join').hidden=!join;$('config').hidden=join;
    $('entry').inert=$('header').inert=$('directory').inert=$('foot').inert=true;
    $('sheet-title').textContent=join?'Войти в комнату':'Настройки смены';
    status();
  }
  function joinSheet(code='',locked=false){
    if(link)return;
    sheet(true);
    $('code').readOnly=locked;$('code').value=code;$('pass').value='';
    $('pass').required=locked;$('pass').placeholder=locked?'Введи пароль комнаты':'Если установлен';
    $(locked?'pass':'code').focus({preventScroll:true});
  }
  function pills(id,entries,value,icons){
    const area=$(id);area.replaceChildren();area.dataset.choice=value;
    for(const [i,[key,title]] of entries.entries()){
      const b=document.createElement('button');b.type='button';b.textContent=title;b.dataset.key=key;
      b.setAttribute('aria-pressed',String(key===value));
      if(icons)bay.icon(b,icons[i]);
      b.onclick=()=>{
        area.dataset.choice=key;
        for(const child of area.children)child.setAttribute('aria-pressed',String(child===b));
      };
      area.append(b);
    }
  }
  function config(){
    if(!host||!connectedRoom||starting)return;
    sheet(false);
    pills('level',Object.entries(levels),level);
    pills('time',Array.from(times),time,['up','sun','down','moon']);
    $('access').hidden=!!peer||!!link.pc;
    $('listed').checked=listed;$('password').value=secret;
    $('save').disabled=false;
    $('level').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  $('config').onsubmit=async e=>{
    e.preventDefault();
    if(!link||!host||editing||starting)return;
    const old=link,show=$('listed').checked,password=$('password').value;
    editing=true;$('save').disabled=true;
    try{
      if(!peer&&!old.pc&&(show!==listed||secret!==password)){
        if(!old.created)throw Error('pending');
        await old.privacy(show,password);
        if(link!==old)return;
        listed=show;secret=password;
      }
      const l=$('level').dataset.choice,t=$('time').dataset.choice;
      if(l!==level||t!==time){level=l;time=t;settings();}
      closeSheet();paint();
      if(!peer)status((listed?'В общих комнатах':'Только по коду')+(secret?' · пароль установлен':' · без пароля'),false,2400);
    }catch{status('Не удалось сохранить доступ. Попробуй ещё раз.',true);}
    finally{editing=false;$('save').disabled=false;}
  };
  function show(){
    if(state.missionStarted||!panel.hidden)return;
    PVO.ui.showMenuScreen('coop');
    level=PVO.profile.settings.difficulty in levels?PVO.profile.settings.difficulty:'medium';
    host=true;time='0.36';me=local();outfit.sync(true);
    panel.hidden=false;closeSheet();view('home');
    $('create').focus({preventScroll:true});
  }
  function close(){
    if(panel.hidden)return false;
    if(warming)return true;
    if(!$('loading').hidden){leave();return true;}
    if(!$('sheet').hidden){
      if(editing)return true;
      if(link&&!connectedRoom)leave();
      closeSheet();return true;
    }
    status();
    if(page==='kit'){view(connectedRoom?'room':'home');return true;}
    if(link){leave();return true;}
    if(page==='directory'){view('home');return true;}
    unwatch();bay.hide();panel.hidden=true;
    PVO.ui.showMenuScreen('main');
    return true;
  }
  function readCode(input){
    let value=(input||'').trim();
    try {value=new URL(value).searchParams.get('room')||'';} catch {}
    value=value.toUpperCase().replace(/[\s-]/g,'');
    return /^[A-HJ-NP-Z2-9]{7}$/.test(value)?value:'';
  }
  outfit.bind(()=>{
    if(!link)return;
    ready=false;
    if(host)settings();else link.send(['ready',false,revision]);
    paint();
  });
  function gear(){
    if(starting||link&&!connectedRoom)return;
    if(!host&&ready){ready=false;link.send(['ready',false,revision]);}
    status();view('kit');outfit.render();
  }
  function paint(){
    if(!connectedRoom)return;
    const first=host?me:peer,second=host?peer:me;
    for(const [p,id,slot,i] of [[first,'host','first',0],[second,'guest','second',1]]){
      const veh=PVO.VEHICLES.find(v=>v.id===p?.vehicle);
      $(id).textContent=p?p.name+(p===me?' · вы':''):'Свободное место';
      $(slot).textContent=veh?PVO.shop.vehicleName(veh):'Ждём напарника';
      $('tags').children[i].classList.toggle('vacant',!p);
      $('tags').children[i].classList.toggle('ready',i===1&&ready);
    }
    $('invite').hidden=!!peer;
    $('access').hidden=!host||!!peer||!!link.pc;
    $('gear').disabled=starting;
    $('options').disabled=!host||starting;
    $('title').textContent=levels[level]+' · '+times.get(time);
    const btn=$('ready'),waiting=!peer;
    btn.disabled=starting||(!waiting&&(host&&!ready||!outfit.available));
    btn.textContent=starting?'Подготовка…':waiting?'Пригласить':host?'Начать смену':ready?'Отменить готовность':'Готов';
    bay.icon(btn,waiting?'link':host?'play':ready?'close':'check');
    $('wait').textContent=starting?'Загружаем мир…':waiting?
      (link.pc?'Соединяемся…':(listed?'В общих комнатах':'По приглашению')+(secret?' · пароль':'')):
      !outfit.available?'Нет боезапаса':host?(ready?'Напарник готов':'Ждём готовности'):(ready?'Ожидаем запуска':'');
  }
  function busy(value){
    for(const node of [$('create'),$('by-code'),$('join').querySelector('button'),$('home'),$('public'),$('public-code'),$('refresh'),$('gear')])
      node.disabled=value;
  }
  function leave(reason){
    const old=link,hadRoom=connectedRoom;
    warming=false;
    $('abort').hidden=false;
    if(old&&!reason)old.send(['bye']);
    link=null;old?.close();
    clearTimeout(launchTimer);scene?.dispose();
    scene=peer=null;
    if(active)PVO.dayNight.setTime(previousTime);
    active=ready=starting=paused=connectedRoom=false;
    $('loading').hidden=true;
    secret=$('password').value='';listed=true;host=true;
    busy(false);
    if(!panel.hidden){
      me=local();outfit.sync();
      if(!reason||hadRoom)closeSheet();
      if(hadRoom)view('home');
      else if(page==='directory')rooms();
    }
    status(reason||'',!!reason,reason?4500:0);
  }
  function lostPartner(reason){
    if(host && warming){
      // Keep the local load running even if the guest drops before sending a spawn.
      link.guestLeft=true;
      link.close();
      launch();
      return;
    }
    if(host && active && !warming && state.missionStarted){
      const time=PVO.dayNight.getTime();
      leave(reason);
      PVO.dayNight.setTime(time);
      PVO.ui.showBanner('Напарник вышел. Смена продолжается');
      return;
    }
    if(host&&connectedRoom&&!starting){
      const access={listed,secret};
      leave(reason);open('',access);return;
    }
    failure(!host && active ? 'Ведущий покинул комнату. Смена завершена.' : reason);
  }
  $('abort').onclick=()=>leave();
  function failure(reason){
    const playing=active;
    leave(reason);
    if(playing && state.missionStarted){
      panel.hidden=true;bay.hide();
      PVO.endMission('connection');
      const why=document.getElementById('shift-results-reason');
      why.textContent=reason;why.hidden=false;
    }
  }
  function open(invite,access){
    if(link||state.missionStarted)return;
    unwatch();idle=otherIdle=now();remoteReport=null;
    $('loading').querySelector('strong').textContent='Загрузка комнаты…';
    $('loading').hidden=false;
    listed=access?.listed??true;secret=access?.secret||'';
    host=!invite;revision=0;ready=starting=false;kills.clear();
    me=local();outfit.sync();
    status(host?'Создаём комнату…':'Ищем комнату…');
    busy(true);
    const current=link=new PVO.CoopLink({
      room(code){
        if(current!==link)return;
        connectedRoom=true;
        closeSheet();busy(false);$('pass').value=$('code').value='';
        $('copy').textContent=code;bay.icon($('copy'),'copy');
        view('room');
      },
      pairing(){paint();},
      connected(){link.send(['hello',me]);if(host)settings();},
      error:reason=>{
        if(link!==current)return;
        if(peer)lostPartner(reason);else failure(reason);
      },message
    });
    link.open(invite,host?secret:$('pass').value,me.name,host&&listed).catch(()=>{if(link===current)failure('Ошибка подключения к Firebase.');});
  }
  function settings(){
    if(!host||starting||!link)return;
    ready=false;
    link.send(['settings',++revision,level,time]);paint();
  }

  let warming=false;
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  async function prepare(){
    if(starting||!link)return;
    starting=warming=true;
    const current=link, model=bay.model(peer);
    const label=$('loading').querySelector('strong');
    $('abort').hidden=true;
    $('loading').hidden=false;
    label.textContent='Загрузка техники…';
    bay.hide();
    launchTimer=setTimeout(()=>failure('Истекло время подготовки миссии.'),60000);
    try{
      await frame();await frame();
      if(current!==link)return;
      await Promise.all([PVO.preloadGeran2?.(),PVO.preloadGeran4?.()]);
      if(current!==link)return;
      scene=new PVO.PeerScene(peer,host,model);
      label.textContent='Загрузка карты…';
      await frame();await frame();
      if(current!==link)return;
      active=true;previousTime=PVO.dayNight.getTime();
      PVO.dayNight.setTime(Number(time));
      if(!PVO.startMission(level,outfit.ammo))throw Error('mission');
      // Render both vehicles and the actual mission camera behind the black screen.
      current.initial=scene.snapshot(performance.now());
      link.send(['spawn',current.initial[2]]);
      const begin=performance.now();
      let frames=0;
      do{
        await frame();
        if(current!==link)return;
        if(current.spawn){
          scene.group.position.fromArray(current.spawn);
          scene.group.rotation.set(...current.spawn.slice(3,6));
          scene.group.visible=true;
        }
        PVO.renderer.render(PVO.scene,PVO.camera);
        frames++;
        if(frames===3)label.textContent='Подготовка смены…';
      }while(frames<6||performance.now()-begin<1100||(!current.spawn&&!current.guestLeft));
      label.textContent='Ожидание напарника…';
      current.localReady=true;
      if(host)launch();else link.send(['loaded']);
    }catch(err){if(current===link)failure('Не удалось загрузить миссию. Проверь боезапас и технику.');}
  }
  function launch(){
    if(!warming||!link?.localReady||(host&&!link.guestLoaded&&!link.guestLeft))return;
    clearTimeout(launchTimer);
    warming=false;
    $('loading').hidden=true;
    $('abort').hidden=false;
    panel.hidden=true;
    PVO.ui.showMenuScreen('main');
    if(PVO.isTouchDevice)PVO.ui.enterGameplay();
    else{
      state.playing=true;
      state.lockAcquiredAt=performance.now();
      PVO.ui.overlay.style.display='none';
      PVO.ui.hud.style.display='block';
      if(navigator.userActivation?.isActive) PVO.canvas.requestPointerLock()?.catch(()=>{});
    }
    if(host){
      if(link.guestLeft)lostPartner('Напарник вышел из комнаты.');
      else link.send(['launch']);
    }
  }
  function message(type,data,a,b){
    if(!link)return;
    if(type==='activity'){otherIdle=now();return;}
    if(type==='idle'||type==='bye')return lostPartner('Напарник вышел из комнаты.');
    if(!starting&&((type==='hello'&&!peer)||(type==='dress'&&peer)) && typeof data?.name==='string' && PVO.VEHICLES.some(v=>v.id===data.vehicle)){
      peer={name:data.name.slice(0,24),vehicle:data.vehicle,weapon:data.weapon,look:data.look||{}};
      otherIdle=now();ready=false;bay.sync(me,peer,host,page);paint();return;
    }
    if(!peer)return;
    if(type==='spawn'&&starting&&Array.isArray(data)&&data.length>=6&&data.every(Number.isFinite)){link.spawn=data;return;}
    if(type==='loaded'&&host&&warming){link.guestLoaded=true;launch();return;}
    if(type==='launch'&&!host&&warming){launch();return;}
    if(!active){
      if(type==='settings'&&!host&&!starting && ['easy','medium','hard','dangerous'].includes(a) && ['0.36','0.5','0.75','0'].includes(b)){
        revision=data;ready=false;level=a;time=b;paint();
      }
      if(type==='ready'&&host&&!starting&&a===revision){ready=data===true;paint();}
      if(type==='prepare'&&!host&&ready&&!starting&&data===revision&&outfit.available)prepare();
      return;
    }
    if(type==='frame')return scene.push(data,a,b);
    if(type==='pause'){scene.paused=!!data;return;}
    if(type==='finish'&&host){lostPartner('Напарник вышел из комнаты.');return;}
    if(type==='end'){
      if(host)return;
      remoteReport=b;
      if(PVO.decodeCoopWorld(a))PVO.applyMultiplayerGameState(a);
      link.callbacks.error=()=>{}; // A failed acknowledgement must not overwrite the report.
      link.send(['ended']);
      leave('Смена завершена');
      if(data==='death') PVO.sharedDeath();else PVO.endMission(data);
      if(data==='shared-ended'){
        const why=document.getElementById('shift-results-reason');
        why.textContent='Ведущий завершил смену.';why.hidden=false;
      }
      return;
    }
    if(type==='shot')return scene.shot(data);
    if(host){
      if(type==='contact' && Array.isArray(data)&&data.length===5&&data.every(Number.isFinite))
        PVO.trafficDynamics.peerImpact(data,scene.group.position);
      return;
    }
    if(type==='guest-impact' && Number.isSafeInteger(data?.missed) && data.missed>0)
      return PVO.guestImpact(data.missed,data.vehicleHit===true);
    if(type==='guest-car')return PVO.damagePickup();
    if(type==='hit'){PVO.ui.triggerHitmarker(false);PVO.sound.playHit(false);}
    if(type==='kill' && Number.isSafeInteger(data?.droneId)&&!kills.has(data.droneId) &&
       PVO.getRecordingDrones().some(d=>d.id===data.droneId) ){
      kills.add(data.droneId); PVO.sharedKill(data);
    }
    if(type==='explosion'&&data&&[data.x,data.y,data.z].every(Number.isFinite))PVO.playSharedExplosion(data);
    if((type==='ground'||type==='building')&&Array.isArray(data)&&data.length===3&&data.every(Number.isFinite))
      PVO.sharedImpact(type,data);
  }
  function tick(dt){
    if(!active || !scene || warming)return;
    const now=performance.now();
    if(paused===state.playing){paused=!state.playing;link.send(['pause',paused]);}
    if(now-scene.sent>=1000/30-1){
      scene.sent=now;
      link.send(scene.snapshot(now),true);
    }
    scene?.draw(now,dt);
  }
  function ending(reason){
    if(!active){const report=remoteReport;remoteReport=null;return report;}
    const old=link;
    if(!host){
      old.callbacks={message(){},error(){old.close();}};
      old.send(['finish',reason||'left']);
      link=null;leave();setTimeout(()=>old.close(),900);
      return null;
    }
    const world=PVO.coopWorld();
    const report={team:me.name+'  +  '+peer.name,ammo:state.shotCounter+(scene.shots||0),crashes:state.crashes+(scene.crashes||0),
      earnings:state.shiftEarnings,seconds:state.shiftSeconds,kills:state.kills,missed:state.missed,
      waves:Math.max(0,state.wave-(world.drones.length||state.dronesToSpawn?1:0))};
    // Late pose frames are not acknowledgements of the reliable final report.
    old.callbacks={message(type){if(type==='ended')old.close();},error(){old.close();}};
    old.send(['end',reason||'shared-ended',world,report]);
    link=null;
    leave();
    setTimeout(()=>old.close(),1200);return report;
  }

  async function copy(value){
    try{await navigator.clipboard.writeText(value);status('Скопировано',false,1700);}
    catch{window.prompt('Скопируй приглашение',value);}
  }
  function inviteLink(){
    if(!link)return;
    const native=window.Capacitor?.isNativePlatform?.()||location.protocol==='file:';
    const url=new URL(native?'https://sitedevelop-pix.github.io/skykeeper/':location.href);
    url.search='';url.hash='';url.searchParams.set('room',link.code);copy(url.href);
  }
  button.onclick=show;
  $('close').onclick=$('cancel').onclick=$('done').onclick=close;
  $('sheet').onclick=e=>{if(e.target===$('sheet'))close();};
  $('gear').onclick=gear;
  $('home').onclick=()=>{status();view('home');};
  $('public').onclick=()=>{status();view('directory');};
  $('refresh').onclick=rooms;
  $('by-code').onclick=$('public-code').onclick=()=>joinSheet();
  $('options').onclick=config;
  $('create').onclick=()=>open('');
  $('join').onsubmit=e=>{
    e.preventDefault();
    const code=readCode($('code').value);
    if(code)open(code);else status('Введи код из семи символов или ссылку.',true,3400);
  };
  $('copy').onclick=()=>copy(link.code);
  $('link').onclick=inviteLink;
  $('ready').onclick=()=>{
    if(!peer)return inviteLink();
    PVO.sound.init();
    if(host){if(ready&&!starting){link.send(['prepare',revision]);prepare();}}
    else{ready=!ready;link.send(['ready',ready,revision]);paint();}
  };
  window.addEventListener('pagehide',()=>{if(link)leave();});
  PVO.multiplayer={
    tick,ending,escape:close,leave,takeFreshModel:()=>bay.take(),
    get connected(){return active;}, get isAuthority(){return !active||host;},
    get waiting(){return warming;},
    get peerVehicle(){return scene?.group.visible?scene.group.position:null;},
    get peerPosition(){return scene?.group.visible?scene.eye:null;},
    reportShot(data){if(active)link.send(['shot',data]);},
    publishEvent(type,data){if(active && (host||type==='contact'))link.send([type,data]);}
  };
  const invite=readCode(new URL(location.href).searchParams.get('room'));
  if(invite){
    show();joinSheet(invite);
    const url=new URL(location.href);url.searchParams.delete('room');history.replaceState(null,'',url);
  }
})(window.PVO);
