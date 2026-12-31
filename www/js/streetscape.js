(function(PVO){
  'use strict';
  PVO.buildStreetscape=function(scene,streets,boxes,ground,low,parking){
    const width=2.6;
    let seed=731;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const tile=document.createElement('canvas');
    tile.width=tile.height=256;
    const ctx=tile.getContext('2d');
    ctx.fillStyle='#515963';ctx.fillRect(0,0,256,256);
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const t=143+Math.floor(rand()*18);
      ctx.fillStyle='rgb('+t+','+(t+4)+','+(t+5)+')';
      ctx.fillRect(i*64+1,21+j*39,62,37);
      ctx.fillStyle='#ffffff45';ctx.fillRect(i*64+1,21+j*39,62,1);
    }
    for(let i=0;i<3;i++){
      ctx.fillStyle='#d5d3c9';ctx.fillRect(i*85+1,0,83,17);
      ctx.fillStyle='#f5f1dc';ctx.fillRect(i*85+1,0,83,3);
    }
    for(let i=0;i<8000;i++){
      ctx.fillStyle=rand()<.5?'#ffffff20':'#11131a20';
      ctx.fillRect(rand()*256,rand()*256,2,2);
    }
    const map=new THREE.CanvasTexture(tile);
    map.wrapS=THREE.RepeatWrapping; map.anisotropy=low?2:4;
    map.encoding=THREE.sRGBEncoding;
    const paving=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});
    const solid=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
    const walk=[],uv=[],idx=[],groups=new Map(),occupied=[];
    const box=new THREE.BoxGeometry().toNonIndexed();
    const crown=new THREE.IcosahedronGeometry(1,0);
    const pole=new THREE.CylinderGeometry(.65,1,1,5,1,true).toNonIndexed();
    const shadow=new THREE.CircleGeometry(1,8).rotateX(-Math.PI/2).toNonIndexed();
    const color=new THREE.Color();
    let group;
    function select(x,z){
      const id=(x<-70?0:x<90?1:2)+(z<-285?3:0);
      if(!groups.has(id)) groups.set(id,{pos:[],rgb:[]});
      group=groups.get(id);
    }
    // Bake a directional shade into each static vertex once. No per-lamp lights.
    function shape(g,x,y,z,w,h,d,hex,angle=0){
      const p=g.attributes.position,n=g.attributes.normal;
      const c=Math.cos(angle),s=Math.sin(angle);
      color.setHex(hex).convertSRGBToLinear();
      for(let i=0;i<p.count;i++){
        const ripple=g===crown?1+.13*Math.sin(11*p.getX(i)+6*p.getY(i)-4*p.getZ(i)):1;
        const a=p.getX(i)*w*ripple,b=p.getZ(i)*d*ripple;
        group.pos.push(x+c*a+s*b,y+p.getY(i)*h*ripple,z-s*a+c*b);
        const light=(g===crown?.71+.26*p.getY(i):.59)+.34*n.getY(i)+.14*(c*n.getX(i)+s*n.getZ(i));
        group.rgb.push(color.r*light,color.g*light,color.b*light);
      }
    }
    function clear(x,z,r){
      if(parking(x,z,r)||Math.abs(x-114)<10&&z>-192&&z<-168) return false;
      for(const b of boxes) if(x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r) return false;
      for(const b of occupied) if((b.x-x)**2+(b.z-z)**2<(r+b.r)**2) return false;
      occupied.push({x,z,r});return true;
    }
    function plant(x,z,scale,tree){
      select(x,z);
      const y=ground(x,z)+.02;
      const tint=[0x486851,0x38594b,0x536d47,0x68794d,0x46665c][Math.floor(rand()*5)];
      if(tree){
        shape(pole,x,y+1.6*scale,z,.2*scale,3.5*scale,.2*scale,0x604938);
        shape(crown,x,y+4.3*scale,z,2.12*scale,2.65*scale,1.95*scale,tint,rand()*3);
        shape(crown,x+scale*.75,y+3.7*scale,z-.55*scale,1.4*scale,1.65*scale,1.5*scale,0x577656,rand()*3);
        shape(crown,x-.66*scale,y+4.95*scale,z+.22*scale,1.44*scale,1.96*scale,1.53*scale,0x779069,rand()*3);
      }else shape(crown,x,y+.38*scale,z,1.15*scale,.79*scale,.96*scale,tint,rand()*3);
      shape(shadow,x,y+.025,z,1.31*scale,1,1.08*scale,0x586852);
    }
    function lamp(x,z,angle){
      select(x,z);
      const y=ground(x,z)+.19,s=Math.sin(angle),c=Math.cos(angle);
      shape(pole,x,y+3,z,.112,6,.112,0x465059);
      shape(box,x,y+.36,z,.26,.76,.26,0x303d43);
      shape(box,x+s*.72,y+5.94,z+c*.72,.11,.13,1.6,0x465059,angle);
      shape(box,x+s*1.52,y+5.9,z+c*1.52,.53,.18,1.03,0x29343c,angle);
      shape(box,x+s*1.52,y+5.79,z+c*1.52,.46,.07,.93,0xffedbc,angle);
    }
    const backBoard=box.clone().rotateX(-.15);
    function bench(x,z,angle,surface){
      select(x,z);
      const s=Math.sin(angle),c=Math.cos(angle);
      const feet=[-.78,.78].flatMap(i=>[-.18,.18].map(j=>({i,j,y:surface(x+c*i+s*j,z-s*i+c*j)})));
      const base=Math.max(...feet.map(f=>f.y));
      const iron=0x344247,wood=[0xad693c,0xc2824c,0xb57141,0xcb8a50];
      function part(i,y,j,w,h,d,col,geo=box){
        shape(geo,x+c*i+s*j,base+y,z-s*i+c*j,w,h,d,col,angle);
      }
      // A level seat with independent feet embedded in the actual pavement.
      for(const {i,j,y} of feet){
        const bottom=y-base;
        part(i,(bottom+.35)/2,j,.062,.41-bottom,.072,iron);
        part(i,bottom,j,.135,.056,.13,0x252d30);
      }
      for(const i of [-.78,.78]){
        part(i,.37,0,.076,.065,.55,iron);
        part(i,.64,-.286,.058,.51,.05,iron,backBoard);
        part(i,.53,.18,.047,.32,.048,iron);
        part(i,.68,-.041,.079,.044,.54,iron);
        part(i,.708,-.041,.088,.026,.54,wood[0]);
      }
      part(0,.3,-.18,1.56,.052,.052,iron);
      for(let k=0;k<4;k++)part(0,.43,(k-1.5)*.133,2.02,.056,.12,wood[k]);
      for(let k=0;k<3;k++){
        const y=.59+k*.131,j=-.235-(y-.66)*.151;
        part(0,y,j,2.02,.115,.052,wood[2-k],backBoard);
        if(!low)for(const i of [-.78,.78])part(i,y,j+.027,.021,.021,.008,0x574432);
      }
    }
    for(const road of streets){
      const horizontal=road.axis==='x';
      const cross=streets.filter(b=>b.axis!==road.axis && road.fixed>=b.from && road.fixed<=b.to &&
        b.fixed>=road.from && b.fixed<=road.to);
      for(const side of [-1,1]){
        const point=(t,r)=>horizontal?[t,road.fixed+side*(road.hw+r)]:[road.fixed+side*(road.hw+r),t];
        const angle=horizontal?(side>0?Math.PI:0):-side*Math.PI/2;
        const lo=road.from,hi=road.to;
        let runs=[[lo,hi]];
        for(const b of cross){
          if(horizontal && (road.fixed===b.from&&side<0 || road.fixed===b.to&&side>0)) continue;
          const gap=b.hw+(horizontal?0:width);
          runs=runs.flatMap(([a,e])=>[[a,Math.min(e,b.fixed-gap)],[Math.max(a,b.fixed+gap),e]].filter(([l,r])=>r-l>.01));
        }
        for(const [a,e] of runs){
          const count=Math.ceil((e-a)/4),start=walk.length;
          // Match the two triangles of each top face, including the curb slope.
          function surface(x,z){
            const t=Math.max(0,Math.min(count,((horizontal?x:z)-a)*count/(e-a)));
            const i=Math.min(count-1,Math.floor(t)),u=t-i;
            const v=(side*((horizontal?z:x)-road.fixed)-road.hw)/width;
            const k=start+i*12+4;
            const A=walk[k],B=walk[k+3],C=walk[k+12],D=walk[k+15];
            return u+v<=1 ? A+(C-A)*u+(B-A)*v : D+(B-D)*(1-u)+(C-D)*(1-v);
          }
          for(let i=0;i<=count;i++){
            const t=a+(e-a)*i/count;
            const k=walk.length/3;
            const [x,z]=point(t,0),[u,v]=point(t,width);
            const y=ground(x,z),h=ground(u,v);
            walk.push(x,y-.08,z,x,y+.2,z,u,h+.19,v,u,h-.08,v);
            uv.push(t/3,.06,t/3,1,t/3,0,t/3,.06);
            if(i)for(let j=k;j<k+3;j++)idx.push(j-4,j-3,j,j,j-3,j+1);
          }
          if(e-a<14) continue;
          const n=Math.max(1,Math.round((e-a)/(low?49:36)));
          for(let i=0;i<n;i++){
            const t=a+(i+(side>0?.37:.63))*(e-a)/n;
            const [x,z]=point(t,.49);
            if(clear(x,z,.65))lamp(x,z,angle);
            if(rand()<.42){
              const [u,v]=point(t+3,2.13);
              if(t+4.1<e && clear(u,v,1.18))bench(u,v,angle,surface);
            }
          }
          const steps=Math.max(1,Math.floor((e-a)/(low?15:11)));
          for(let i=0;i<steps;i++){
            const t=a+(i+.42+rand()*.16)*(e-a)/steps;
            const [x,z]=point(t,4.48+rand()*.8);
            if(clear(x,z,2.18))plant(x,z,.76+rand()*.45,true);
            for(let j=0;j<(low?2:3);j++){
              const [u,v]=point(t+3.3+j*1.55,3.84+rand()*.38);
              if(t+3.3+j*1.55<e-2 && clear(u,v,.72))plant(u,v,.72+rand()*.47,false);
            }
          }
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(walk,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);
    scene.add(new THREE.Mesh(geo,paving));
    for(const g of groups.values()){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(g.pos,3));
      geometry.setAttribute('color',new THREE.Uint8BufferAttribute(g.rgb.map(v=>Math.min(255,Math.round(v*255))),3,true));
      const mesh=new THREE.Mesh(geometry,solid);
      if(low){
        geometry.computeBoundingSphere();
        const center=geometry.boundingSphere.center.clone();
        geometry.translate(-center.x,-center.y,-center.z);
        const lod=new THREE.LOD();
        lod.position.copy(center);
        lod.addLevel(mesh,0);
        lod.addLevel(new THREE.Group(),265);
        scene.add(lod);
      }else scene.add(mesh);
    }
  };
})(window.PVO);

