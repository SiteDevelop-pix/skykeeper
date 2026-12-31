(function(P,T){
  'use strict';
  const el=k=>document.getElementById('mp-'+k);
  const paths={
    back:'M21 12H3m8-8-8 8 8 8',right:'m9 5 7 7-7 7',close:'M5 5l14 14M5 19 19 5',
    refresh:'M21 3v7h-7M3 21v-7h7M4 9a8.5 8.5 0 0 1 16-1l1 2M3 14l1 2a8.5 8.5 0 0 0 16-1',
    enter:'M3 12h12m-5-5 5 5-5 5M14 3h6v18h-6',plus:'M12 4v16M4 12h16',
    copy:'M8 8h12v13H8zM4 16H3V3h12v1',link:'M9 15l6-6M7 11l-2 2a4.3 4.3 0 0 0 6 6l3-3M17 13l2-2a4.3 4.3 0 0 0-6-6l-3 3',
    check:'M3 12l6 6L21 5',sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
    car:'M2 17v-6l3-5h10l3 5h3v6h-2m-4 0H9m-4 0H2M3 11h15M9 6v5M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0m10 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',people:'M2 20a7 7 0 0 1 14 0m-3-13a4 4 0 1 1-8 0 4 4 0 1 1 8 0m3-3q6 3 0 7m1 3q4 1 4 6',
    key:'M9 12a6 6 0 1 1 3 3L5 22H2v-4l2-2h3v-2l2-2Zm6-4h.01',hangar:'M2 21V8l10-5 10 5v13h-4V10H6v11H2Zm4-7h12M6 18h12',
    world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-6 0a4 10 0 1 1-8 0 4 10 0 1 1 8 0ZM2 12h20',
    paint:'M3 4h13v6H3zM16 7h4v6h-9v3m-2 0h4v6H9z',
    ammo:'M3 20V9l2-5 2 5v11H3zm7 0V9l2-6 2 6v11h-4zm7 0V9l2-5 2 5v11h-4zM3 16h4m3 0h4m3 0h4',
    rotate:'M3 10c4-8 19-6 19 2 0 6-9 8-15 5M3 5v6h6m-6 4 3 3-3 3',
    play:'M6 4l14 8-14 8z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    moon:'M21 15A10 10 0 0 1 9 3a9.5 9.5 0 1 0 12 12Z',
    up:'M2 17h20M6 17a6 6 0 0 1 12 0M12 8V2m-3 3 3-3 3 3M3 8l2 2m16-2-2 2M6 21h12',
    down:'M2 17h20M6 17a6 6 0 0 1 12 0M12 8V2m-3 3 3 3 3-3M3 8l2 2m16-2-2 2M6 21h12'
  };
  function icon(node,id){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[id]);svg.append(path);node.prepend(svg);
    if(node.getAttribute('aria-label'))node.title=node.getAttribute('aria-label');
    return svg;
  }
  document.querySelectorAll('#multiplayer-panel [data-ico]').forEach(node=>icon(node,node.dataset.ico));

  const view=P.coopView,stage=el('stage'),scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.08,90);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const lamp=new T.DirectionalLight(0xffecd4,1.58);lamp.position.set(5,7,-5);
  const rim=new T.DirectionalLight(0xffcd88,2.33);rim.position.set(-3,4,7);
  const fill=new T.DirectionalLight(0x9bc9ef,.63);fill.position.set(-7,3,-1);
  scene.background=new T.Color(0x202b2a);
  scene.fog=new T.Fog(0x162225,8.5,29);
  scene.add(lamp,rim,fill,new T.HemisphereLight(0xc6def3,0x695c4e,.78));
  let rendered=0;
  let bay,showing=false,mode='home',remote,remoteKey,fresh,epoch=0,last=0,frameStart=0;
  let pair=0,targetPair=0,yaw=0,drag=null,isHost=true,local,guest,kit=0;
  const points=[new T.Vector3(),new T.Vector3()];
  const rigs=[0,1].map(index=>{
    const anchor=new T.Group(),platform=new T.Group();
    anchor.add(platform);scene.add(anchor);
    return {anchor,platform,index,scale:1,offset:0,arrival:0};
  });
  function lightPool(size,x,y,z,color,opacity){
    const img=document.createElement('canvas');img.width=img.height=96;
    const ctx=img.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#fff');g.addColorStop(.36,'#ffffff55');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
    const m=new T.SpriteMaterial({map:new T.CanvasTexture(img),color,opacity,blending:T.AdditiveBlending,depthWrite:false});
    const sprite=new T.Sprite(m);sprite.position.set(x,y,z);sprite.scale.set(size,size*.5,1);scene.add(sprite);
  }
  function build(){
    bay=P.buildHomeGarage();scene.add(bay.root);
    bay.lift.visible=bay.shadow.visible=false;
    bay.pose(.08,0,false);bay.writeName('SKY KEEPER',2);
    bay.slab.material.color.setHex(0x989e98);
    bay.root.traverse(obj=>{
      if(obj.isInstancedMesh && obj.material.isMeshLambertMaterial)obj.material.color.setHex(0x65706a);
    });
    lightPool(14,0,.32,10.8,0xffc777,.34);
    lightPool(9,6.5,4,4.5,0xa9d7ed,.135);
    lightPool(9,-6.5,4,4.5,0xa9d7ed,.135);
    for(const rig of rigs){
      rig.shadow=bay.shadow.clone();rig.shadow.visible=true;
      rig.anchor.add(rig.shadow);
      rig.actor=P.createCoopOperator();
      rig.actor.root.name='Crew '+(rig.index+1);
      rig.contact=bay.shadow.clone();rig.contact.visible=true;
      rig.contact.scale.set(.235,.123,1);
      scene.add(rig.actor.root,rig.contact);
    }
  }
  function park(rig,model,id,peer){
    const {platform}=rig;
    if(platform.children[0]!==model){
      platform.clear();platform.add(model);rig.arrival=performance.now();
    }
    rig.id=id;rig.scale=id==='kraz6322'?.64:id==='strela10'?(peer?.72:.92):id==='heavyTactical'?.88:1;
    // Cancel the authored heading exactly once, without turning the mission vehicle.
    const heading=['tauron4x4','strela10','kraz6322'].includes(id) ? Math.PI :
      ['landtrek','newYearPickup','contentCreator'].includes(id) ? -Math.PI/2 : 0;
    rig.offset=-(model.rotation.y+heading);
    platform.position.y=peer?-model.position.y*rig.scale:0;
    platform.scale.setScalar(rig.scale);
    rig.shadow.scale.set(1.03,1,1);
    model.visible=true;
  }
  function later(fn){
    const token=epoch;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(token===epoch&&showing)fn();
    }));
  }
  function refresh(){
    rendered=epoch;
    const mySlot=rigs[isHost?0:1],other=rigs[isHost?1:0];
    if(!guest){other.platform.clear();remote=remoteKey=null;}
    const id=local.vehicle;
    const model=view.preview(id,local.weapon);
    park(mySlot,model,id,false);
    if(guest){
      const key=JSON.stringify([guest.vehicle,guest.weapon,guest.look]);
      if(key!==remoteKey){
        if(remote && remote.id===guest.vehicle && remote.weaponId===guest.weapon){
          remote.pickupModel.peerLook=guest.look;
          P.camouflages.applyPeer(remote.pickupModel,guest.look);
          P.kits.apply(remote.pickupModel.group,guest.vehicle,guest.look);
        }else{
          remote=P.createMultiplayerVehicleVisual(guest.vehicle,guest.weapon,guest.look);
          remote.id=guest.vehicle;remote.weaponId=guest.weapon;
        }
        remoteKey=key;
      }
      park(other,remote.pickupModel.group,guest.vehicle,true);
    }
    if(mode==='room')later(()=>{fresh=P.prepareCoopVehicle();});
  }
  function sync(me,peer,host,page){
    epoch++;local=me;guest=peer;isHost=host;
    if(!showing){
      showing=true;frameStart=performance.now();last=0;
      P.mountMenuShowcase(stage);view.canvas.style.visibility='visible';view.canvas.hidden=false;
    }
    mode=page;targetPair=page==='room'?1:0;drag=null;
    if(mode!=='kit')yaw=0;
    if(!peer){remote=remoteKey=null;rigs[isHost?1:0].platform.clear();}
    if(!bay)later(()=>{build();refresh();});else later(refresh);
  }
  function hide(){
    if(!showing)return;
    epoch++;showing=false;
    rigs.forEach(r=>r.platform.clear());
    remote=remoteKey=guest=null;pair=targetPair=kit=yaw=0;drag=null;
    P.mountMenuShowcase(document.querySelector('.menu-showcase'));
    view.canvas.style.visibility='';view.resize();
  }
  stage.addEventListener('pointerdown',e=>{
    if(mode!=='kit'||drag)return;
    drag={x:e.clientX,yaw,id:e.pointerId};stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId)yaw=drag.yaw-(e.clientX-drag.x)*.011;
  });
  for(const key of ['pointerup','pointercancel','lostpointercapture'])
    stage.addEventListener(key,e=>{if(e.pointerId===drag?.id)drag=null;});
  function render(now){
    if(!bay||now-last<(drag?16:mode==='directory'||mode==='join'?180:P.lightGraphics?40:32))return;
    const dt=Math.min(.08,(now-last)/1000);last=now;view.resize();
    const snap=reduce.matches || frameStart===0;
    const a=snap?1:1-Math.exp(-dt*9.5);
    pair+=(targetPair-pair)*a;
    kit+=((mode==='kit'?1:0)-kit)*a;
    const canvas=view.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const aspect=w/h,portrait=aspect<.95,travel=snap?0:.6*Math.exp(-(now-frameStart)/310);
    const dist=8.35+pair*1.28+travel;
    const span=T.MathUtils.lerp(Math.max(10.3,aspect*5.25),Math.max(12.9,aspect*5.85),pair);
    camera.aspect=aspect;
    camera.fov=2*Math.atan(span/(dist*aspect))*180/Math.PI;
    camera.position.set(0,2.03+kit*.64+pair*.26,-dist);
    camera.lookAt(0,1.3+kit*.02-.02*pair,0);
    camera.updateProjectionMatrix();
    if(portrait){
      const shift=mode==='kit'?.25:mode==='home'?.129:.035;
      camera.setViewOffset(w,h,0,h*shift,w,h);
    }else if(camera.view?.enabled)camera.clearViewOffset();
    camera.updateMatrixWorld();
    const header=el('header');
    const tagMin=mode==='room'?header.offsetTop+header.offsetHeight+10:0;
    for(const rig of rigs){
      const mine=rig.index===(isHost?0:1),sign=rig.index===0?1:-1;
      const visible=!!rig.platform.children.length && (mine || pair>.08);
      rig.anchor.visible=visible;
      const actor=rig.actor.root;
      actor.visible=rig.contact.visible=visible&&kit<.97;
      if(!visible)continue;
      const soloX=portrait?0:-(span*(.186-.014*kit));
      const age=snap?1:1-Math.exp(-Math.max(0,now-rig.arrival)/150);
      const x=T.MathUtils.lerp(soloX,sign*span*.246,pair);
      const lift=mine?0:1-pair;
      rig.anchor.position.set(x+sign*(1-age)*.58,-lift*3,.12+lift*3);
      rig.anchor.rotation.y=T.MathUtils.lerp(-.77,sign*.69,pair)+rig.offset+(mine?yaw:0);
      if(actor.visible){
        const ax=T.MathUtils.lerp(portrait?.91:-span*.048,sign*span*.085,pair);
        const az=-3.29-pair*.41;
        actor.position.set(ax,-lift*3-kit*2.4,az);
        actor.rotation.y=T.MathUtils.lerp(-.18,sign*.29,pair);
        rig.contact.position.set(ax,.012,az);
        rig.actor.animate(reduce.matches?0:dt);
      }
      if(mode==='room'){
        const pin=points[rig.index].set(x,3.02,.12).project(camera);
        const tag=el('tags').children[rig.index];
        const top=Math.max(tagMin,(1-pin.y)*.5*h-tag.offsetHeight-9);
        tag.style.transform='translate3d('+Math.round((1+pin.x)*.5*w)+'px,'+Math.round(top)+'px,0) translateX(-50%)';
      }
    }
    view.renderer.render(scene,camera);
    if(mode==='room'&&rendered===epoch&&(guest||isHost))el('loading').hidden=true;
  }
  P.coopBay={get visible(){return showing;},sync,render,hide,icon,
    model(peer){return remoteKey===JSON.stringify([peer.vehicle,peer.weapon,peer.look])?remote:null;},
    take(){const key=fresh;fresh=null;return key===P.profile.selectedVehicle+':'+P.getSelectedWeaponId();}};
})(window.PVO,THREE);
