(function (PVO) {
  'use strict';

  // The lane graph owns the route. A struck vehicle keeps its place on the route
  // while its body slides and turns, then steers back to the lane.
  PVO.makeTrafficDynamics = function (route, vehicles, parked) {
    const clamp = THREE.MathUtils.clamp;
    let lateral = 0, spin = 0, jolt = 0;
    const masses = { armored:2.8, heavyTactical:3.4, tauron4x4:2.45, strela10:10, kraz6322:12 };
    for (const v of vehicles) {
      v.hitbox.traffic = true;
      v.vx=v.speed*Math.sin(v.car.rot);
      v.vz=v.speed*Math.cos(v.car.rot);
      v.slide = { x:0, z:0, yaw:0, vx:0, vz:0, spin:0, delay:0, cooldown:0, rock:0 };
      v.pathPose = {x:v.car.x, z:v.car.z, rot:v.car.rot};
    }
    // Parked cars are static instances. Use their actual axes and dimensions
    // for rebound and scraping, without adding them to the lane graph.
    const bodies=vehicles.concat(parked.map(hitbox=>{
      hitbox.parked=true;
      return {hitbox, vx:0, vz:0, slide:{cooldown:0}};
    }));

    function advance(v,dt) {
      const c=v.car, p=v.pathPose, h=v.slide;
      const oldX=c.x, oldZ=c.z, oldRot=c.rot;
      const lastY=c.y;
      Object.assign(c,p);
      h.cooldown=Math.max(0,h.cooldown-dt);
      h.delay=Math.max(0,h.delay-dt);
      // Give a stationary player room instead of pushing the car continuously.
      let blocked=false;
      if (PVO.state?.missionStarted && PVO.pickupGroup) {
        const dx=PVO.pickupGroup.position.x-oldX, dz=PVO.pickupGroup.position.z-oldZ;
        const ahead=dx*Math.sin(oldRot)+dz*Math.cos(oldRot);
        const cross=dx*Math.cos(oldRot)-dz*Math.sin(oldRot);
        blocked=ahead>0 && ahead<5.3 && Math.abs(cross)<1.85 && Math.abs(PVO.state.vehicleSpeed)<1.2;
      }
      const peer=PVO.multiplayer?.peerVehicle;
      if (peer) {
        const dx=peer.x-oldX,dz=peer.z-oldZ;
        const ahead=dx*Math.sin(oldRot)+dz*Math.cos(oldRot);
        if (ahead>0 && ahead<5.3 && Math.abs(dx*Math.cos(oldRot)-dz*Math.sin(oldRot))<1.85) blocked=true;
      }
      if (blocked || h.delay>0) v.speed=0;
      const travel=blocked || h.delay>0 ? 0 : route.advance(v,vehicles,dt);
      p.x=c.x; p.z=c.z; p.rot=c.rot;
      const recovery=h.delay>0 || blocked ? 0 : 1-Math.exp(-1.25*dt);
      h.x=(h.x+h.vx*dt)*(1-recovery);
      h.z=(h.z+h.vz*dt)*(1-recovery);
      h.yaw=clamp((h.yaw+h.spin*dt)*(1-recovery),-1.55,1.55);
      h.vx*=Math.exp(-2.9*dt); h.vz*=Math.exp(-2.9*dt);
      h.spin*=Math.exp(-3.6*dt);
      h.rock*=Math.exp(-6*dt);
      const drift=Math.hypot(h.x,h.z);
      if (drift>4.6) { h.x*=4.6/drift; h.z*=4.6/drift; }
      c.x+=h.x; c.z+=h.z; c.rot+=h.yaw;
      c.y=PVO.getTerrainSurfaceHeight(c.x,c.z)+.014;
      // Keep the offset body out of solid scenery. Traffic is excluded from this query.
      if (drift>.025 && Math.hypot(oldX-c.x,oldZ-c.z)>.0001) {
        const start={x:oldX,y:lastY+.72,z:oldZ}, end={x:c.x,y:c.y+.72,z:c.z};
        if (PVO.getPickupBuildingImpactPoint(start,end,c.rot,2.12*c.sz,.93*c.sx,.72)) {
          c.x=oldX; c.z=oldZ; c.y=lastY;
          h.x=oldX-p.x; h.z=oldZ-p.z;
          h.vx*=-.2; h.vz*=-.2;
        }
      }
      v.vx=(c.x-oldX)/dt; v.vz=(c.z-oldZ)/dt;
      return travel + ((c.x-oldX)*Math.sin(c.rot)+(c.z-oldZ)*Math.cos(c.rot)-travel)*.65;
    }

    // SAT on the two pairs of body axes, including broadside and corner impacts.
    function contact(dx,dz,ax,az,al,aw,bx,bz,bl,bw) {
      let depth=Infinity, nx=0, nz=0;
      for(const [x,z] of [[ax,az],[az,-ax],[bx,bz],[bz,-bx]]) {
        const separation=dx*x+dz*z;
        const overlap=al*Math.abs(ax*x+az*z)+aw*Math.abs(az*x-ax*z)
          +bl*Math.abs(bx*x+bz*z)+bw*Math.abs(bz*x-bx*z)-Math.abs(separation);
        if (overlap<=0) return null;
        if (overlap<depth) {
          depth=overlap;
          const sign=separation<0?-1:1;
          nx=x*sign; nz=z*sign;
        }
      }
      return {nx,nz,depth};
    }

    function drive(next,heading,depth,width,dt,onCrash) {
      const state=PVO.state;
      const fx=-Math.sin(heading), fz=-Math.cos(heading), rx=-fz, rz=fx;
      const playerMass=masses[PVO.activeVehicleId] || 1.95;
      lateral*=Math.exp(-3.8*dt);
      next.x+=rx*lateral*dt; next.z+=rz*lateral*dt;
      let vx=fx*state.vehicleSpeed+rx*lateral, vz=fz*state.vehicleSpeed+rz*lateral;
      for (const v of bodies) {
        const c=v.hitbox, h=v.slide;
        if(c.parked && h.cooldown) h.cooldown=Math.max(0,h.cooldown-dt);
        const dx=next.x-c.x,dz=next.z-c.z;
        if(Math.abs(dx)>depth+4 || Math.abs(dz)>depth+4 || Math.abs(next.y-c.baseY)>2.4) continue;
        const bx=c.sin, bz=c.cos;
        const hit=contact(dx,dz,fx,fz,depth,width,bx,bz,c.halfDepth,c.halfWidth);
        if(!hit) continue;
        const {nx,nz}=hit;
        const carMass=v.car?.wagon ? 1.7 : 1.36;
        const share=c.parked?1:carMass/(playerMass+carMass);
        const penetration=Math.min(1.6,hit.depth+.012);
        next.x+=nx*penetration*share; next.z+=nz*penetration*share;
        if(!c.parked) {
          h.x-=nx*penetration*(1-share); h.z-=nz*penetration*(1-share);
        }
        const closing=(v.vx-vx)*nx+(v.vz-vz)*nz;
        if(!(closing>.05)) continue;
        const impulse=(1+Math.min(.31,closing*.024))*closing;
        const scrape=clamp((v.vx-vx)*nz-(v.vz-vz)*nx,-impulse,impulse)*.16;
        const ix=nx*impulse+nz*scrape, iz=nz*impulse-nx*scrape;
        vx+=ix*share; vz+=iz*share;
        state.vehicleSpeed=clamp(vx*fx+vz*fz,-12,26);
        lateral=clamp(vx*rx+vz*rz,-9,9);
        const px=clamp(-dx*fx-dz*fz,-depth,depth), side=clamp(-dx*rx-dz*rz,-width,width);
        const lever=(fz*nx-fx*nz)*px+(rz*nx-rx*nz)*side;
        spin=clamp(spin+lever*impulse*share*.09,-1.7,1.7);
        if(!c.parked) {
          const arm=clamp((dx*bz-dz*bx)*.6,-1.5,1.5);
          h.spin=clamp(h.spin+(dz*nx-dx*nz)*impulse*.053+arm*.16,-3.4,3.4);
          h.vx=clamp(v.vx-ix*(1-share),-16,16);
          h.vz=clamp(v.vz-iz*(1-share),-16,16);
          h.delay=Math.max(h.delay,clamp(.12+closing*.075,.15,1.7));
          v.speed=0;
          if (PVO.multiplayer?.connected && !PVO.multiplayer.isAuthority && !h.cooldown)
            PVO.multiplayer.publishEvent('contact',[vehicles.indexOf(v),h.vx,h.vz,h.spin,h.delay]);
        }
        if (closing>1.6 && !h.cooldown) {
          h.cooldown=.52;
          const force=clamp(closing/19,.1,1);
          h.rock=force;
          jolt=Math.max(jolt,force);
          onCrash(new THREE.Vector3(next.x+fx*px+rx*side,c.baseY+.78,next.z+fz*px+rz*side),force,nx,nz);
        }
      }
      spin*=Math.exp(-4*dt);
      return spin*dt;
    }
    return {
      advance, drive,
      peerImpact([index,vx,vz,turn,delay],peer) {
        const v=vehicles[index];
        if (!v || !peer || Math.hypot(v.car.x-peer.x,v.car.z-peer.z)>12 || v.slide.cooldown>0) return;
        Object.assign(v.slide,{vx:clamp(vx,-16,16),vz:clamp(vz,-16,16),spin:clamp(turn,-3.4,3.4),
          delay:clamp(delay,0,1.7),cooldown:.52,rock:.7});
        v.speed=0;
      },
      shake(dt) {
        jolt*=Math.exp(-6*dt);
        return jolt;
      },
      reset() { spin=lateral=jolt=0; }
    };
  };
})(window.PVO);
