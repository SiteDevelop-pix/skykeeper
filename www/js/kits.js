(function (PVO) {
  'use strict';

  // Attachment coordinates in local metres, with the nose pointing along +Z.
  // yaw, hood distance/height/half width/slope, bed half width/height/centre/length/drop.
  const longCab = [Math.PI/2, 1.86, 1.223, .76, .13, .935, 1.29, -1.65, 1.38, .37];
  const frames = {
    standard: [Math.PI, 1.74, 1.10, .73, .03, .86, 1.18, -1.56, 1.52, .34],
    armored: [Math.PI, 2.054, 1.379, .761, .19, .975, 1.416, -1.268, 2.07, .402],
    heavyTactical: [Math.PI, 2.29, 1.469, .814, .15, 1.052, 1.497, -1.507, 1.869, .396],
    landtrek: longCab, newYearPickup: longCab, contentCreator: longCab,
    tauron4x4: [0, 1.82, 1.215, .74, .11, .94, 1.27, -1.7, 1.44, .34],
    strela10: [0, 2.52, 1.23, .94, .23, 1.45, 1.6, -1.15, 2.02, .52],
    kraz6322: [0, 3.5, 1.98, .6, .08, 1.29, 2.41, -2.01, 4.08, .71]
  };
  const palettes = {
    fern: [0x22351d,0x3a5828,0x638039,0x79994a,0xacc567],
    pine: [0x102f26,0x1b493a,0x337055,0x54846a,0x789d71],
    scrub: [0x5b4722,0x846233,0xae8446,0xc8a864,0xe4cd8d],
    mesh: [0x223128,0x535437,0x898657,0x566846,0x706746],
    grove: [0x22352b,0x355136,0x556632,0x76844b,0x948364],
    sand: [0x503825,0x816343,0xb29460,0xd6b978,0x98835e],
    frost: [0x485666,0x7e99a5,0xafc5d5,0xececee,0xdce4ea],
    roll: [0x302d23,0x65694d,0x798065,0x959171,0x493c29]
  };
  const cache = new Map();
  const installed = new WeakMap();
  const material = new THREE.MeshStandardMaterial({
    vertexColors:true, side:THREE.DoubleSide, roughness:.96, metalness:0
  });
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  function build(frame, type, id) {
    const surface=(x,z)=>PVO.fleetHoodHeight?.(id,-x,-z);
    const [,nose,height,half,slope,side,rail,center,length,drop] = frame;
    let seed = 312 + Math.floor(nose*120);
    const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
    const pos = [], rgb = [];
    const gear=PVO.collections.kits.get(type);
    const kind=gear?.style || type;
    const colors = (gear ? (kind==='flowers' ? [0x213723,0x315535,0x527c43,0x78954f,0x98ba70,gear.base,0xffdf74]
      : [0x21272b,gear.base,gear.mid,gear.accent,0xe1dfbb,0x636e74,0xfff6d6])
      : palettes[type]).map(hex => new THREE.Color(hex));
    function tri(a,b,c,index) {
      const color = colors[index];
      for (const p of [a,b,c]) {
        pos.push(p.x,p.y,p.z);
        rgb.push(color.r,color.g,color.b);
      }
    }
    function quad(a,b,c,d,index) {
      tri(a,b,c,index);
      tri(c,d,a,index);
    }
    function twig(a,b,r,index) {
      const tangent = b.clone().sub(a);
      const axis = Math.abs(tangent.y) > Math.abs(tangent.x) ? V(1,0,0) : V(0,1,0);
      const w = tangent.cross(axis).setLength(r);
      quad(a.clone().sub(w), a.clone().add(w), b.clone().add(w), b.clone().sub(w), index);
    }
    function foliage() {
      const grass = type === 'scrub', pine = type === 'pine';
      for (let j=0;j<9;j++) {
        const x = (j-4)*half*.21;
        const z = nose + Math.sin(j*4)*.115;
        const base = V(x,surface(x,z)??(height-(z-nose)*slope-.048*Math.abs(x/half)),z);
        for (let i=0;i<(grass?23:9);i++) {
          const angle = rand()*Math.PI*2;
          const dir = V(Math.sin(angle),0,Math.cos(angle));
          const across = V(dir.z,0,-dir.x);
          const stem = dir.clone().multiplyScalar(.13+rand()*.19);
          stem.y = .105 + rand() * (grass ? .26 : .22);
          const tip = base.clone().add(stem);
          if (grass) {
            const w = across.clone().multiplyScalar(.018);
            const mid = base.clone().addScaledVector(stem,.64);
            mid.y+=.045;
            quad(base, mid.clone().sub(w), tip, mid.clone().add(w), 1+Math.floor(rand()*4));
            continue;
          }
          twig(base,tip,.009,0);
          if (kind==='flowers' && i%2===0) {
            const r=.043+.012*rand();
            for (let petal=0;petal<7;petal++) {
              const a=petal*2*Math.PI/7;
              const p=tip.clone().add(V(Math.cos(a)*r,.011,Math.sin(a)*r));
              const w=V(-Math.sin(a)*.027,.006,Math.cos(a)*.027);
              quad(tip,p.clone().add(w),p.clone().add(V(Math.cos(a)*.036,.027,Math.sin(a)*.036)),p.clone().sub(w),5);
            }
            tri(tip.clone().add(V(-.02,.025,0)),tip.clone().add(V(.02,.025,.01)),tip.clone().add(V(0,.022,-.024)),6);
          }
          for (let k=0;k<(pine?6:4);k++) {
            const f=.16+k*(pine?.133:.21);
            for (const sign of [-1,1]) {
              const root=base.clone().addScaledVector(stem,f);
              const out=root.clone().addScaledVector(across,sign*(.12-.055*f));
              out.addScaledVector(dir,pine?.15:.075);
              out.y+=rand()*.07;
              const mid=root.clone().lerp(out,.53);
              const rib=mid.clone();
              rib.y+=.021;
              const width=dir.clone().multiplyScalar(pine?.036:.052);
              const shade=1+Math.floor(rand()*3);
              quad(root,mid.clone().add(width),out,rib,shade);
              quad(root,rib,out,mid.clone().sub(width),Math.min(4,shade+1));
            }
          }
        }
      }
    }

    // A continuous sagging support grid with overlapping irregular textile strips.
    function net(point, cols, rows) {
      const grid=Array.from({length:rows+1},(_,j) =>
        Array.from({length:cols+1},(_,i) => point(i/cols,j/rows)));
      for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
        const a=grid[j][i], b=grid[j][i+1], c=grid[j+1][i+1], d=grid[j+1][i];
        const mid=a.clone().lerp(c,.5);
        const inset=p=>p.clone().lerp(mid,.10);
        quad(a,b,inset(b),inset(a),0);
        quad(a,inset(a),inset(d),d,0);
        if (rand()<.14) continue;
        const tone = 1+Math.floor(rand()*4);
        const p=a.clone().lerp(d,.13+rand()*.22);
        const q=b.clone().lerp(c,.03+rand()*.26);
        const edge=d.clone().lerp(c,rand()*.42);
        const corner=c.clone().lerp(b,.08+rand()*.27);
        quad(p,q,corner,edge,tone);
        if (rand()<.38) tri(p,edge,d,Math.max(0,tone-1));
      }
      for (const row of [grid[0],grid[rows]]) {
        for (let i=0;i<cols;i++) twig(row[i],row[i+1],.012,0);
      }
    }

    function bedroll(s) {
      const radius = .128;
      const point = (a,t,r) => V(s*(side-.028+r*Math.cos(a)),rail+.082+r*Math.sin(a),center+t*length*.42);
      for (let n=0;n<16;n++) {
        const a=n*Math.PI/8,b=a+Math.PI/8;
        for (const end of [-1,1]) {
          tri(point(0,end,0),point(a,end,radius),point(b,end,radius),1);
          quad(point(a,end,.069),point(b,end,.069),point(b,end*1.003,.077),point(a,end*1.003,.077),0);
        }
        quad(point(a,-1,radius),point(b,-1,radius),point(b,1,radius),point(a,1,radius),n===7?1:2);
        for (const t of [-.66,.66]) {
          quad(point(a,t-.05,.135),point(b,t-.05,.135),point(b,t+.05,.135),point(a,t+.05,.135),4);
        }
      }
    }
    function box(x,y,z,w,h,d,c) {
      const p=[];
      for(let i=0;i<8;i++) p.push(V(x+((i & 1) ? .5 : -.5)*w,y+((i & 2) ? .5 : -.5)*h,z+((i & 4) ? .5 : -.5)*d));
      for(const [a,b,e,f] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]) quad(p[a],p[b],p[e],p[f],c);
    }
    if (kind==='bags') {
      const count=length>2.6 ? 5 : 3, size=length*.88/count;
      for(const s of [-1,1]) for(let k=0;k<count;k++) {
        const z=center+(k-(count-1)/2)*size;
        const x=s*(side+.085),y=rail-drop*.34;
        box(x,y,z,.205,drop*.88,size*.91,1);
        box(x,y+drop*.33,z,.237,drop*.25,size*.93,2);
        for(const j of [-1,1]) {
          const along=z+j*size*.28;
          box(x,y,along,.25,drop*.96,.041,0);
          box(x+s*.135,y+.027,along,.027,.075,.062,4);
        }
        box(x+s*.112,y-drop*.12,z,.035,.08,size*.26,3);
      }
    } else if (kind==='lights') {
      const n=2+Math.floor(gear.index/2);
      box(0,height+.06,nose,half*1.55,.072,.094,0);
      for(const x of [-half*.55,half*.55]) box(x,height+.015,nose,.115,.115,.125,5);
      for(let k=0;k<n;k++) {
        const x=(k-(n-1)*.5)*half*.4, y=height+.195;
        function edge(a,r,z){return V(x+Math.cos(a)*r,y+Math.sin(a)*r,nose+z);}
        for(let j=0;j<16;j++) {
          const a=j*Math.PI/8,b=a+Math.PI/8;
          quad(edge(a,.117,-.064),edge(b,.117,-.064),edge(b,.117,.065),edge(a,.117,.065),0);
          quad(edge(a,.117,.065),edge(b,.117,.065),edge(b,.096,.069),edge(a,.096,.069),5);
          tri(edge(a,.096,.069),edge(b,.096,.069),V(x,y,nose+.085),1);
          tri(edge(a,.052,.079),edge(b,.052,.079),V(x,y,nose+.09),6);
          tri(edge(a,.117,-.064),edge(b,.117,-.064),V(x,y,nose-.098),0);
        }
      }
    } else if (type==='mesh') {
      net((u,v)=>{
        const x=(u-.5)*2*half;
        const z=nose+(v-.5)*.8;
        const y=surface(x,z);
        return V(x,(y==null?height+.071-slope*(z-nose)-.06*(x/half)**2:y+.028)+.015*Math.sin(32*u+v*6),z);
      },18,9);
    } else if (type==='roll') {
      bedroll(-1); bedroll(1);
    } else if (kind==='fringe' || ['grove','sand','frost'].includes(type)) {
      for (const s of [-1,1]) {
        net((u,v)=>{
          const fold=.026*Math.sin(u*49+v*3)+.012*Math.cos(u*25);
          const lip=Math.max(0,1-v*6);
          return V(s*(side+.065+fold-.19*lip+.047*Math.sin(Math.PI*v)),
            rail+.038-drop*Math.max(0,v-.12)-.073*Math.abs(Math.sin(3*Math.PI*u)),
            center+(u-.5)*length);
        },Math.round(length*12),6);
        if (kind==='fringe') for(let k=0;k<length*18;k++) {
          const z=center-length/2+k/18;
          const x=s*(side+.09), y=rail-drop*.71;
          quad(V(x,y,z),V(x,y,z+.058),V(x+s*.031,y-.15-rand()*.13,z+.04),V(x+s*.028,y-.13,z-.024),k%3?1:3);
        }
      }
    } else foliage();
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geometry.computeVertexNormals();
    return geometry;
  }

  function apply(group, id, look) {
    if (!group || !frames[id]) return;
    const key = [id,look.front,look.sides].join(':');
    const previous = installed.get(group);
    if (previous && previous.key===key && previous.object.parent===group) return;
    if (previous) group.remove(previous.object);
    installed.delete(group);
    if (look.front==='none' && look.sides==='none') return;
    const object = new THREE.Group();
    object.name = 'Vehicle accessories';
    object.userData.isOutfit = true;
    object.rotation.y = frames[id][0];
    for (const type of [look.front,look.sides]) {
      if (!palettes[type] && !PVO.collections.kits.has(type)) continue;
      const modelKey = id+':'+type;
      if (!cache.has(modelKey)) cache.set(modelKey,build(frames[id],type,id));
      const mesh = new THREE.Mesh(cache.get(modelKey),material);
      mesh.receiveShadow=true;
      mesh.raycast=()=>{};
      object.add(mesh);
    }
    // Cosmetic geometry must not affect vehicle collision or weapon picking.
    group.add(object);
    installed.set(group,{key,object});
  }
  // Many original meshes have mirrored or segmented UVs. A separate fitted
  // hood print keeps lettering legible on both imported and procedural bodies.
  const badges=new WeakMap();
  function livery(group,id,paint) {
    const prev=badges.get(group);
    if(prev?.item===paint?.id) return;
    if(prev) {
      group.remove(prev.root);
      prev.mesh.material.map.dispose();
      prev.mesh.material.dispose();
      prev.mesh.geometry.dispose();
      badges.delete(group);
    }
    if(!paint?.setId || !frames[id]) return;
    const [yaw,nose,height,half,slope]=frames[id];
    const canvas=document.createElement('canvas');
    PVO.collections.draw(canvas,paint,512);
    const texture=new THREE.CanvasTexture(canvas);
    texture.encoding=THREE.sRGBEncoding;
    texture.repeat.set(1,.49);
    texture.offset.set(0,.236);
    texture.anisotropy=4;
    const root=new THREE.Group();
    root.rotation.y=yaw;
    root.userData.isOutfit=true;
    const geo=new THREE.PlaneGeometry(half*1.4,half*.66,12,6);
    geo.rotateX(-Math.PI/2);
    const p=geo.attributes.position;
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j)/half, z=p.getZ(j);
      const surface=PVO.fleetHoodHeight?.(id,-p.getX(j),-nose-z);
      const dome=id==='strela10' ? .093 : .044;
      p.setY(j,surface==null?dome-.047*x*x-z*slope:surface-height+.007);
    }
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
      map:texture,roughness:.52,metalness:.17,polygonOffset:true,polygonOffsetFactor:-2
    }));
    mesh.position.set(0,height,nose);
    mesh.raycast=()=>{};
    root.add(mesh);
    group.add(root);
    badges.set(group,{item:paint.id,root,mesh});
  }
  PVO.kits={apply,palettes,livery};
})(window.PVO);
