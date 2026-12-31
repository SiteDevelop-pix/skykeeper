(function(PVO){
  'use strict';
  const {lerp}=THREE.MathUtils;
  const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  const round=n=>Math.round(n*1000)/1000;
  const valid=a=>Array.isArray(a)&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7);
  const fields=['x','y','z','vx','vy','vz','rotationX','rotationY','rotationZ'];
  const pack=d=>[d.id,...fields.map(k=>round(d[k])),d.hp,d.maxHp,d.modelType,d.mode,+d.dying,+d.burning,round(d.speed),round(d.phase),round(d.spinRate||0)];
  function unpack(row){
    const [id,x,y,z,vx,vy,vz,rotationX,rotationY,rotationZ,hp,maxHp,modelType,mode,dying,burning,speed,phase,spinRate]=row;
    return {id,x,y,z,vx,vy,vz,rotationX,rotationY,rotationZ,hp,maxHp,modelType,mode,dying:!!dying,burning:!!burning,speed,phase,spinRate};
  }
  function world(){
    const w=PVO.getMultiplayerGameState();
    w.drones=w.drones.map(pack);
    w.traffic=w.traffic.map(row=>row.map(round));
    w.seconds=round(w.seconds);
    return w;
  }
  function decode(w){
    if (!w || !valid([w.seconds,w.time,w.health,w.wave,w.kills,w.dronesToSpawn,w.missed]) ||
        !Array.isArray(w.traffic) || w.traffic.length!==17 || !w.traffic.every(r=>valid(r)&&r.length===6) ||
        !Array.isArray(w.drones) || w.drones.length>128 ||
        !w.drones.every(r=>Array.isArray(r)&&r.length===19&&valid(r.slice(0,12))&&valid(r.slice(14)))) return false;
    w.drones=w.drones.map(unpack);
    w.index=new Map(w.drones.map(d=>[d.id,d]));
    return true;
  }
  function drawWorld(a,b,t,dt){
    const drones=b.drones.map(d=>{
      const old=a.index.get(d.id);
      if(!old) return d;
      const f={...d};
      for (const k of fields) f[k]=(k.startsWith('rotation')?angle:lerp)(old[k],d[k],t);
      if(t>1){
        const ahead=Math.min(.15,(b.seconds-a.seconds)*(t-1));
        f.x=d.x+d.vx*ahead; f.y=d.y+d.vy*ahead; f.z=d.z+d.vz*ahead;
      }
      return f;
    });
    const cars=b.traffic.map((r,i)=>r.map((n,j)=>(j===2?angle:lerp)(a.traffic[i][j],n,t)));
    PVO.updateCityTraffic(dt,cars);
    PVO.applyMultiplayerGameState({...b,drones,seconds:lerp(a.seconds,b.seconds,t)});
  }

  // Screen-sized, depth-tested marker. Allocate once, only if a partner pauses.
  function pauseMarker(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(48,48,43,0,Math.PI*2);
    ctx.fillStyle='rgba(10,18,20,.88)';
    ctx.fill();
    ctx.strokeStyle='#f3c673';
    ctx.lineWidth=5;
    ctx.stroke();
    ctx.fillStyle='#fff';
    ctx.fillRect(29,27,13,42);
    ctx.fillRect(54,27,13,42);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:new THREE.CanvasTexture(canvas),sizeAttenuation:false,
      fog:false,toneMapped:false,depthWrite:false
    }));
    sprite.name='CoopPause';
    sprite.center.set(.5,0);
    sprite.frustumCulled=false;
    PVO.scene.add(sprite);
    return sprite;
  }
  // Interpolate on the sender's clock and cap prediction during packet loss.
  class PeerScene {
    constructor(peer,host,model){
      this.host=host;
      this.markerHeight=peer.vehicle==='kraz6322'||peer.vehicle==='strela10' ? 4.6 : 3.7;
      this.queue=[];
      this.model=model||PVO.createMultiplayerVehicleVisual(peer.vehicle,peer.weapon,peer.look);
      this.group=this.model.pickupModel.group;
      this.group.name='CoopVehicle';
      this.avatar=PVO.createCoopOperator();
      this.avatar.root.name='CoopPartner';
      this.group.visible=this.avatar.root.visible=false;
      PVO.scene.add(this.group,this.avatar.root);
      this.eye=new THREE.Vector3();
      this.flash=0;
      this.walkSpeed=0;
      this.last=-1;
      this.sent=-Infinity;
    }
    snapshot(now){
      const s=PVO.state, g=PVO.pickupGroup;
      const pose=[...g.position.toArray(),g.rotation.x,g.rotation.y,g.rotation.z,
        PVO.turretYaw.rotation.y,PVO.turretPitch.rotation.x,...s.walkPos.toArray(),s.yaw,
        s.drivingPickup?2:s.onTurret?1:0,s.vehicleSpeed,s.vehicleSteering,
        PVO.activePickupModel.getTailgateProgress?.()||0,
        +(s.reloading||PVO.zrkMission.reloadRemaining>0),+s.firing,s.ammo,+s.zoomed,s.shotCounter,s.crashes];
      return ['frame',Math.floor(now),pose.map(round),this.host?world():null];
    }
    push(stamp,pose,w){
      if (!Number.isFinite(stamp)||stamp<=this.last||!valid(pose)||pose.length!==22||(!this.host&&!decode(w))) return;
      const delay=performance.now()-stamp;
      this.offset=this.offset==null?delay:Math.min(delay,this.offset+.15);
      const jitter=Math.min(95,Math.max(0,delay-this.offset));
      this.buffer=Math.max(75+jitter,(this.buffer||85)-.45);
      if(!this.host)this.stats=w;
      this.last=stamp;
      this.shots=pose[20];this.crashes=pose[21];
      this.queue.push({stamp,pose,w});
      if (this.queue.length>10) this.queue.shift();
    }
    draw(now,dt){
      const q=this.queue;
      if (!q.length) return;
      const target=now-this.offset-this.buffer;
      if(this.cursor==null || Math.abs(target-this.cursor)>350)this.cursor=target;
      else this.cursor+=Math.min(Math.max(0,target-this.cursor),dt*1100);
      const cursor=this.cursor;
      while(q.length>2 && q[1].stamp<=cursor) q.shift();
      const a=q[0],b=q[1]||a;
      const span=b.stamp-a.stamp;
      const t=span?Math.max(0,Math.min(1+Math.min(3,125/span),(cursor-a.stamp)/span)):1;
      const p=b.pose.map((v,i)=> i===12 || i>=16 ? v :
        (i>=3&&i<=7 || i===11 ? angle:lerp)(a.pose[i],v,t));
      const {pickupModel:car,weapon}=this.model;
      this.group.visible=true;
      this.group.position.fromArray(p);
      this.group.rotation.set(p[3],p[4],p[5]);
      weapon.turretYaw.rotation.y=p[6];
      weapon.turretPitch.rotation.x=p[7];
      car.setTailgateOpen?.(p[15]>.5);
      car.update?.(dt);
      car.advanceTracks?.(dt*p[13]);
      car.setSteerAngle?.(p[14]*.5);
      for(const wheel of car.wheelGroups||[]){
        const s=wheel.userData.suspension;
        if (!s) continue;
        (s.spinGroup||wheel).rotation[s.spinAxis||'x']+=p[13]*dt/(s.radius||.43);
        if (s.front) wheel.rotation.y=s.restSteeringY+p[14]*.5;
      }
      this.flash=Math.max(0,this.flash-dt);
      for(const m of weapon.muzzleFlashMeshes||[]) m.visible=this.flash>0;
      if (weapon.muzzleLight) weapon.muzzleLight.intensity=this.flash>0?5:0;
      weapon.updateEffects?.(dt);
      const {root}=this.avatar;
      const walking=p[12]===0;
      if(walking){
        const dx=root.visible?p[8]-root.position.x:0, dz=root.visible?p[10]-root.position.z:0;
        const dist=Math.hypot(dx,dz);
        const speed=Math.min(10.5,dist/Math.max(.001,dt));
        this.walkSpeed+=(speed-this.walkSpeed)*(1-Math.exp(-dt*13));
        root.position.set(p[8],p[9]-1.75,p[10]);
        root.rotation.y=p[11];
        const sin=Math.sin(p[11]),cos=Math.cos(p[11]);
        const norm=Math.max(.0001,dist);
        const floor=PVO.getTerrainSurfaceHeight(p[8],p[10]);
        this.avatar.animate(dt,this.walkSpeed,(dx*cos-dz*sin)/norm,-(dx*sin+dz*cos)/norm,
          root.position.y-floor>.18,p[7]);
      } else this.walkSpeed=0;
      root.visible=walking;
      if (root.visible) this.eye.fromArray(p,8);
      else { this.eye.copy(this.group.position); this.eye.y+=1.85; }
      if(this.paused){
        const marker=this.marker ||= pauseMarker();
        marker.visible=true;
        marker.position.copy(this.eye);
        marker.position.y=walking ? this.eye.y+.46 : this.group.position.y+this.markerHeight;
        marker.scale.setScalar(60/(Math.max(1,innerHeight)*PVO.camera.projectionMatrix.elements[5]));
      }else if(this.marker)this.marker.visible=false;
      if (!this.host) drawWorld(a.w,b.w,t,dt);
    }
    shot(d){
      if(!d || !valid([d.x,d.y,d.z,d.dx,d.dy,d.dz]) || !['bullet','missile','s60-shell'].includes(d.kind))return;
      this.flash=.09;
      PVO.applySharedShot(d);
      if(d.kind==='missile') PVO.sound.playZRKLaunch();
      else if(d.kind==='s60-shell') PVO.sound.playS60Shot();
      else PVO.sound.playShot(0);
    }
    dispose(){
      if(this.marker){
        PVO.scene.remove(this.marker);
        this.marker.material.map.dispose();
        this.marker.material.dispose();
      }
      PVO.scene.remove(this.group,this.avatar.root);
      // The lobby and subsequent missions reuse the same operator geometry.
      this.queue.length=0;
    }
  }
  PVO.PeerScene=PeerScene;
  PVO.decodeCoopWorld=decode;
  PVO.coopWorld=world;
})(window.PVO);
