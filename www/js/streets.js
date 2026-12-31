(function(PVO){
  'use strict';
  // Build a directed graph from the same center lines as the asphalt.
  PVO.streetNetwork=function(streets){
    const nodes=[],edges=[],lane=1.28,reach=4.65;
    for(const h of streets.filter(s=>s.axis==='x')){
      for(const v of streets.filter(s=>s.axis==='z')){
        if(v.fixed<h.from||v.fixed>h.to||h.fixed<v.from||h.fixed>v.to) continue;
        nodes.push({x:v.fixed,z:h.fixed,h,v,out:[],owner:null});
      }
    }
    function connect(a,b){
      const length=Math.hypot(b.x-a.x,b.z-a.z);
      const edge={a,b,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length,length:length-2*reach};
      a.out.push(edge);
      edges.push(edge);
    }
    for(const s of streets){
      const line=nodes.filter(n=>n.h===s||n.v===s).sort((a,b)=>a[s.axis]-b[s.axis]);
      for(let i=1;i<line.length;i++){
        connect(line[i-1],line[i]);
        connect(line[i],line[i-1]);
      }
    }
    // Precompute tangent quarter circles. Straight paths use the same stop lines.
    for(const e of edges){
      e.exits=e.b.out.filter(f=>f.b!==e.a).map(f=>{
        const sign=e.dx*f.dz-e.dz*f.dx;
        const radius=reach-sign*lane;
        return {f,sign,radius,length:sign?radius*Math.PI/2:reach*2};
      });
    }
    function plan(v){
      const options=v.edge.exits;
      v.path=options[Math.floor(Math.random()*options.length)];
    }
    function place(v){
      const {car,edge:e,path:p}=v;
      let along=reach+v.s,side=lane,angle=0;
      if(v.inside && p.sign){
        angle=p.sign*(v.s-e.length)/p.radius;
        along=reach+e.length+p.radius*Math.abs(Math.sin(angle));
        side+=p.sign*p.radius*(1-Math.cos(angle));
      }
      car.x=e.a.x+along*e.dx-side*e.dz;
      car.z=e.a.z+along*e.dz+side*e.dx;
      car.rot=Math.atan2(e.dx,e.dz)-angle;
      car.y=PVO.getTerrainSurfaceHeight(car.x,car.z)+.014;
    }
    function spawn(car,i,count,rng){
      const edge=edges[Math.floor((i+.5)*edges.length/count)];
      const v={car,edge,s:edge.length*(.3+.36*rng()),speed:7,desiredSpeed:9+4*rng(),
        cornerSpeed:4.2+rng(),inside:false,leaving:null};
      plan(v);place(v);
      return v;
    }
    function advance(v,vehicles,dt){
      const e=v.edge,p=v.path,node=e.b;
      const remaining=e.length-v.s;
      const corner=p.sign?v.cornerSpeed+(p.sign<0?1:0):v.desiredSpeed;
      let target=corner;
      if(!v.inside){
        if(remaining<19 && !node.owner && !vehicles.some(b=>b.edge===e && b.s>v.s)) node.owner=v;
        const blocked=node.owner && node.owner!==v;
        target=Math.min(v.desiredSpeed,Math.sqrt(9*Math.max(0,remaining-(blocked?1.5:0))+(blocked?0:corner*corner)));
        for(const other of vehicles){
          if(other.edge!==e || other===v) continue;
          const gap=other.s-v.s;
          if(gap>0 && gap<25) target=Math.min(target,Math.max(0,(gap-5.5)*.85));
        }
      }
      v.speed+=Math.max(-6*dt,Math.min(2.8*dt,target-v.speed));
      let travel=v.speed*dt;
      if(!v.inside && node.owner!==v) travel=Math.min(travel,Math.max(0,remaining-1.5));
      if(!travel) return 0;
      v.s+=travel;
      if(v.leaving && v.s>2.6){
        v.leaving.owner=null;
        v.leaving=null;
      }
      if(v.s>=e.length){
        v.inside=true;
        if(v.s>=e.length+p.length){
          v.leaving=node;
          v.edge=p.f;
          v.s-=e.length+p.length;
          v.inside=false;
          plan(v);
        }
      }
      place(v);
      return travel;
    }
    return {nodes,spawn,advance};
  };
})(window.PVO);


