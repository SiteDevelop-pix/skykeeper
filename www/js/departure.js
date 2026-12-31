(function(PVO){
  'use strict';
  const worldCamera=new THREE.PerspectiveCamera(),shot=new THREE.PerspectiveCamera(56,1,.06,1400);
  const flip=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
  const film=new THREE.Scene(),mount=new THREE.Group();
  const key=new THREE.DirectionalLight(0xffeed8,1.6);
  key.position.set(-4,7,6);film.add(mount,key,new THREE.HemisphereLight(0xfff6e3,0x979998,1.4));
  const hint=document.createElement('div');hint.id='departure-hint';hint.hidden=true;
  document.body.appendChild(hint);
  let room,home,elapsed,resolve,started,waiting,pending=null;
  const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
  // The local bay looks down +Z. The road leaves the spawn pad towards -Z.
  function outside(view){
    const c=worldCamera,r=PVO.renderer,car=PVO.pickupGroup;
    c.aspect=view.aspect;c.fov=view.fov;c.near=view.near;c.far=PVO.camera.far;c.zoom=view.zoom;
    c.updateProjectionMatrix();
    c.position.copy(view.position).applyQuaternion(flip);c.position.y+=PVO.baseHeight+.13;
    c.quaternion.copy(flip).multiply(view.quaternion);
    const visible=car?.visible,update=r.shadowMap.autoUpdate;
    if(car)car.visible=false;
    r.shadowMap.autoUpdate=false;
    try{r.render(PVO.scene,c);}
    finally{if(car)car.visible=visible;r.shadowMap.autoUpdate=update;}
  }
  // Build a skybox from the real spawn. The world renderer and the showroom use
  // different WebGL contexts, so transfer each face once via a small canvas.
  const directions=[[-1,0,0],[1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  const order=[4,0,1,2,5,3],faces=[];
  const probe=new THREE.PerspectiveCamera(90,1,.18,1600);
  let panorama=null,queued=false,count=0;
  function warmPanorama(scene,refresh){
    if(panorama){scene.background=panorama;return;}
    if(queued)return;
    queued=true;
    const defer=fn=>window.requestIdleCallback
      ? window.requestIdleCallback(fn,{timeout:260})
      : setTimeout(fn,70);
    function capture(){
      if(!PVO.bay.active){queued=false;return;}
      // Let steering, dragging and the lift take priority over background work.
      if(PVO.bay.moving){setTimeout(capture,120);return;}
      const r=PVO.renderer,source=PVO.canvas;
      const size=Math.min(PVO.isTouchDevice?256:512,source.width,source.height);
      if(!size){defer(capture);return;}
      const index=order[count],dir=directions[index];
      probe.position.set(0,2.12,0);
      probe.up.set(0,dir[1]?0:1,-dir[1]);
      probe.lookAt(dir[0],2.12+dir[1],dir[2]);
      const face=document.createElement('canvas');
      face.width=face.height=PVO.isTouchDevice?256:512;
      const viewport=r.getViewport(new THREE.Vector4()),scissor=r.getScissor(new THREE.Vector4());
      const clipped=r.getScissorTest(),edge=size/r.getPixelRatio();
      try{
        r.setViewport(0,0,edge,edge);r.setScissor(0,0,edge,edge);r.setScissorTest(true);
        outside(probe);
        face.getContext('2d').drawImage(source,0,source.height-size,size,size,0,0,face.width,face.height);
        faces[index]=face;
      }finally{
        r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(clipped);
      }
      if(++count<6){defer(capture);return;}
      panorama=new THREE.CubeTexture(faces);
      panorama.encoding=THREE.sRGBEncoding;
      panorama.needsUpdate=true;
      scene.background=panorama;
      queued=false;refresh();
    }
    defer(capture);
  }
  function begin(){
    if(pending || PVO.recordingMode || PVO.multiplayer?.connected)return;
    room=PVO.bay.prepare();home=room.root.parent;
    film.add(room.root);room.root.visible=true;
    const upgrades=PVO.profile.garageHome?.upgrades||[];
    for(const k of ['locker','studio','lounge'])room[k].visible=upgrades.includes(k);
    room.cups.forEach((cup,i)=>cup.visible=PVO.profile.totalKills>=[10,50,150][i]);
    room.lift.visible=false;
    const name=document.getElementById('profile-account-name').textContent.trim();
    room.writeName(name&&!name.includes('@')?name.slice(0,24):'Sky Keeper',1+upgrades.length);
    room.slab.material.color.setHex(0xeee7d8);
    room.fixture.color.setHex(0xffeedb);
    pending=new Promise(done=>resolve=done);
    started=false;elapsed=waiting=0;
  }
  function finish(){
    if(!pending)return;
    home.add(room.root);room.root.visible=false;room.shadow.position.z=0;
    PVO.sound.updateVehicleEngine(false,0);
    document.body.classList.remove('in-departure');hint.hidden=true;
    document.body.style.removeProperty('--departure-fade');
    pending=null;resolve();
  }
  function frame(dt){
    try{return drawFrame(dt);}
    catch(error){
      console.warn('Departure interrupted',error);
      finish();return false;
    }
  }
  function drawFrame(dt){
    const state=PVO.state;
    if(!state.playing){
      waiting+=dt;
      if(started||waiting>2||!state.missionStarted)finish();
      return false;
    }
    if(!started){
      started=true;
      document.body.classList.add('in-departure');
      hint.hidden=false;hint.textContent=({ru:'ПРОПУСТИТЬ',ua:'ПРОПУСТИТИ',en:'SKIP'}[PVO.profile.settings.language]||'SKIP')+
        (PVO.isTouchDevice?'  ·  ◇':'  ·  SPACE');
    }
    elapsed+=dt;
    if(elapsed>=4.75){finish();return false;}
    const u=Math.max(0,(elapsed-.93)/3.6);
    const travel=19.7*u*u,pan=smooth(elapsed/3.75);
    const model=PVO.activePickupModel,car=model.group,renderer=PVO.renderer;
    const large=['kraz6322','strela10'].includes(PVO.activeVehicleId);
    room.pose(smooth(elapsed/1.58),0,large);
    const roadY=smooth((travel-11)/3)*(PVO.getTerrainSurfaceHeight(0,-travel)-PVO.baseHeight-.13);
    room.shadow.position.z=travel;room.shadow.position.y+=roadY;
    shot.aspect=window.innerWidth/window.innerHeight;shot.fov=shot.aspect<1?80:56;shot.updateProjectionMatrix();
    shot.position.set(5.1-pan*4.3,1.52+pan*1.68,travel-(large?8.4:6.85)+1.32*(1-pan));
    shot.lookAt(0,large?1.48:1.17,travel+.42);
    PVO.windUniform.value+=dt;PVO.skyUniforms.uTime.value+=dt;
    PVO.updateCityTraffic?.(dt);
    PVO.sound.updateVehicleEngine(true,11*u);
    document.body.style.setProperty('--departure-fade',String(Math.max(1-smooth(elapsed/.32),smooth((elapsed-4.37)/.38))));
    outside(shot);
    // Draw the actual equipped vehicle for this frame only, without changing its spawn.
    const parent=car.parent,pos=car.position.clone(),rot=car.quaternion.clone(),visible=car.visible;
    const restore=[],auto=renderer.autoClear,shadow=renderer.shadowMap.enabled;
    try{
      mount.add(car);car.visible=true;
      car.position.set(0,roadY+.014*Math.sin(travel*2.1),travel);
      car.rotation.set(0,Math.PI-(model.driveHeadingOffset||0),0);
      for(const wheel of model.wheelGroups||[]){
        const s=wheel.userData.suspension;if(!s)continue;
        const spin=s.spinGroup||wheel,axis=s.spinAxis||'x';
        restore.push([spin,axis,spin.rotation[axis]]);
        spin.rotation[axis]-=travel/(s.radius||.43);
      }
      renderer.autoClear=false;renderer.shadowMap.enabled=false;renderer.clearDepth();
      renderer.render(film,shot);
    }finally{
      renderer.autoClear=auto;renderer.shadowMap.enabled=shadow;
      for(const [spin,axis,value] of restore)spin.rotation[axis]=value;
      parent.add(car);car.position.copy(pos);car.quaternion.copy(rot);car.visible=visible;car.updateMatrixWorld(true);
    }
    return true;
  }
  function input(e){
    if(!pending||!started||e.code==='Escape')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.type==='pointerdown'||e.code==='Space'||e.code==='Enter')elapsed=4.75;
  }
  for(const name of ['keydown','pointerdown','mousedown','mousemove','wheel'])
    window.addEventListener(name,input,{capture:true,passive:false});
  PVO.departure={begin,frame,warmPanorama,get pending(){return pending;}};
})(window.PVO);
