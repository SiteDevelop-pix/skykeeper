window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function mergeColoredGeos(parts) {
    let totalVerts = 0;
    const normalized = parts.map((part) => {
      const source = part.geo;
      const geometry = source.index ? source.toNonIndexed() : source.clone();
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      const count = geometry.attributes.position.count;
      totalVerts += count;
      return {
        source,
        geometry,
        count,
        color: part.color !== undefined && part.color !== null ? new THREE.Color(part.color) : null,
        colorFn: part.colorFn || null
      };
    });

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    const tmpColor = new THREE.Color();
    let offset = 0;

    normalized.forEach(({ source, geometry, count, color, colorFn }) => {
      const posAttr = geometry.attributes.position;
      positions.set(posAttr.array, offset * 3);
      normals.set(geometry.attributes.normal.array, offset * 3);

      for (let vertex = 0; vertex < count; vertex++) {
        const index = (offset + vertex) * 3;
        if (colorFn) {
          colorFn(posAttr.getX(vertex), posAttr.getY(vertex), posAttr.getZ(vertex), tmpColor);
          colors[index] = tmpColor.r;
          colors[index + 1] = tmpColor.g;
          colors[index + 2] = tmpColor.b;
        } else if (color) {
          colors[index] = color.r;
          colors[index + 1] = color.g;
          colors[index + 2] = color.b;
        } else {
          colors[index] = 1;
          colors[index + 1] = 1;
          colors[index + 2] = 1;
        }
      }
      offset += count;
      geometry.dispose();
      source.dispose();
    });

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return merged;
  }

  function makeBox(w, h, d, x, y, z, rx, ry, rz) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    if (x || y || z) geo.translate(x || 0, y || 0, z || 0);
    return geo;
  }

  function makeCyl(rt, rb, h, segs, x, y, z, rx, ry, rz) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, segs || 10);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    if (x || y || z) geo.translate(x || 0, y || 0, z || 0);
    return geo;
  }

  function makeStrut(p1, p2, rTop, rBot, segs) {
    const a = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const b = new THREE.Vector3(p2[0], p2[1], p2[2]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(rTop, rBot !== undefined ? rBot : rTop, len, segs || 6);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(quat));
    const mid = a.add(b).multiplyScalar(0.5);
    geo.translate(mid.x, mid.y, mid.z);
    return geo;
  }

  // Симметричный лофт по полусечениям от +X к X=0 (порядок рядов от +Z к -Z => flipWinding=true даёт внешнюю нормаль +Y/+Z/-Z)
  // Local +Z is forward. Each ring follows the sill, shoulder and roof.
  function shell(sections) {
    const points=[];
    const rings=sections.map(([z,w,b,t,inset])=>[
      [-w*.88,b,z],[-w,b+.045,z],[-w,t-.065,z],[-w+inset,t,z],
      [w-inset,t,z],[w,t-.065,z],[w,b+.045,z],[w*.88,b,z]
    ]);
    for(let j=1;j<rings.length;j++){
      const a=rings[j-1],b=rings[j];
      for(let i=0;i<8;i++){
        const k=(i+1)%8;
        points.push(...a[i],...b[i],...a[k],...a[k],...b[i],...b[k]);
      }
    }
    const a=rings[0],b=rings[rings.length-1];
    for(let i=1;i<7;i++) points.push(...a[0],...a[i],...a[i+1],...b[0],...b[i+1],...b[i]);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.computeVertexNormals();
    return geo;
  }

  function vehicle(kind) {
    const van=kind==='van', wagon=kind==='wagon';
    const L=van?2.6:2.14, W=van?1.01:.9, R=van?.375:.326;
    const axle=van?1.63:1.34, belt=van?1.18:.916;
    const roof=van?2.31:wagon?1.57:1.46;
    const rear=van?-2.54:wagon?-1.96:-1.63;
    const back=van?-2.48:wagon?-1.73:-.96;
    const top=van?.99:wagon?.54:.46, front=van?1.98:1.18;
    const body=[], cabin=[], wheels=[], trim=[];
    const black=0x040607, rubber=0x07090b, silver=0x65727c;
    const box=(parts,color,...args)=>parts.push({geo:makeBox(...args),color});
    const edge=(a,b,r,color)=>trim.push({geo:makeStrut(a,b,r,r,6),color});
    box(trim,black,W*2-.47,.43,L*2-.26,0,.47,0);
    const sections=[[-L,W-.105,.245,belt-.085,.05],[-L+.15,W-.025,.182,belt,.08]];
    for(const z of [-axle,axle]){
      const arch=R+.047;
      sections.push([z-arch-.025,W,.18,belt,.08]);
      for(let k=0;k<=10;k++){
        const angle=Math.PI*k/10;
        sections.push([z-arch*Math.cos(angle),W,R+arch*Math.sin(angle),belt,.08]);
      }
      sections.push([z+arch+.025,W,.18,belt,.08]);
    }
    sections.push([L-.19,W-.025,.185,belt-.055,.085],[L,W-.105,.24,belt-.14,.055]);
    body.push({geo:shell(sections)});
    const cap=W-(van?.095:.19), sill=W-.07;
    // Sloping front and rear glass with a separate painted roof.
    const glass=new THREE.BufferGeometry(), pts=[];
    const base=[[-sill,belt-.035,rear],[sill,belt-.035,rear],[sill,belt-.035,front],[-sill,belt-.035,front]];
    const crown=[[-cap,roof-.07,back],[cap,roof-.07,back],[cap,roof-.07,top],[-cap,roof-.07,top]];
    for(let i=0;i<4;i++){
      const k=(i+1)%4;
      pts.push(...base[i],...crown[i],...base[k],...base[k],...crown[i],...crown[k]);
      edge(base[i],crown[i],van?.064:.045,black);
    }
    glass.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    glass.computeVertexNormals();
    cabin.push({geo:glass,color:van?0x102131:0xffffff});
    body.push({geo:shell([
      [back-.07,cap-.008,roof-.091,roof-.014,.05],
      [back+.17,cap+.028,roof-.086,roof+.014,.07],
      [(back+top)/2,cap+.036,roof-.082,roof+.036,.08],
      [top-.18,cap+.028,roof-.086,roof+.014,.07],
      [top+.06,cap-.008,roof-.091,roof-.014,.05]
    ])});
    if(wagon||van) box(trim,0xcf1207,.42,.043,.035,0,roof-.102,back-.028);
    box(trim,black,1.08,.096,.06,0,.261,L-.01);
    box(trim,0x161919,.17,.065,.12,-.53,.238,-L+.015);
    for(const side of [-1,1]){
      if(van) {
        box(trim,black,.021,.105,4.27,side*(W+.003),.637,-.1);
        box(trim,0xb00805,.124,.69,.072,side*(W-.181),1.36,-L+.016);
      }
      const pillar=(z,r)=>edge([side*sill,belt,z],[side*cap,roof-.065,z],r,black);
      pillar(van?.68:-.28,.054);
      if(wagon||van) pillar(van?-.93:-1.16,.046);
      if(van) pillar(-.12,.042);
      if(wagon||van) box(trim,black,.05,.052,top-back-.24,side*(cap-.08),roof+.026,(back+top)/2);
      box(trim,silver,.028,.025,front-rear,side*sill,belt,(rear+front)/2);
      box(trim,black,.04,.11,2*(axle-R-.075),side*(W-.01),.235,0);
      box(trim,black,.15,.09,.16,side*(W+.054),belt+.066,front-.26);
      box(body,0xffffff,.17,.057,.18,side*(W+.056),belt+.102,front-.26);
      for(const z of [van?.72:-.25,van?-.23:-1.07]){
        box(trim,black,.012,.035,.167,side*(W+.005),belt-.14,z);
        box(trim,silver,.015,.018,.136,side*(W+.009),belt-.134,z);
      }
      box(trim,black,.009,belt-.37,.013,side*(W+.002),(belt+.23)/2,van?.59:-.34);
      for(const z of [-axle,axle]){
        const x=side*(W-.095), face=side*(W+.027);
        // Only the tire needs a solid cylinder. The rim lies against its face.
        wheels.push({geo:makeCyl(R,R,.222,14,x,R,z,0,0,Math.PI/2),color:rubber});
        const disc=(r,offset,color)=>wheels.push({
          geo:new THREE.CircleGeometry(r,14).rotateY(side*Math.PI/2).translate(face+side*offset,R,z),color
        });
        disc(R*.64,0,silver);
        disc(R*.52,.005,black);
        for(let k=0;k<5;k++){
          const a=k*Math.PI*.4;
          const spoke=new THREE.PlaneGeometry(.04,R*.52).rotateY(side*Math.PI/2).rotateX(a);
          spoke.translate(face+side*.011,R+Math.cos(a)*R*.29,z+Math.sin(a)*R*.29);
          wheels.push({geo:spoke,color:silver});
        }
        disc(R*.16,.017,0x303a42);
      }
      for(const end of [-1,1]){
        const y=belt-(end>0?.252:.196);
        box(trim,black,.43,.172,.075,side*(W-.31),y,end*L);
        box(trim,end>0?0xdceaff:0xb30804,.37,.109,.084,side*(W-.31),y,end*L);
        box(trim,end>0?0xffa52b:0xff3621,.048,.099,.09,side*(W-.157),y,end*L);
        box(trim,end>0?0xffdba8:0xa00503,.055,.093,.205,side*(W-.056),y,end*(L-.114),0,side*end*.43);
      }
    }
    box(trim,black,2*W-.98,.22,.055,0,belt-.29,L);
    for(let i=0;i<3;i++) box(trim,silver,2*W-1.03,.014,.06,0,belt-.35+i*.062,L);
    for(const end of [-1,1]){
      box(trim,black,2*W-.28,.12,.085,0,.323,end*(L-.016));
      box(trim,0xb9bdb6,.45,.112,.051,0,.456,end*(L+.022));
    }
    return {body:mergeColoredGeos(body),cabin:mergeColoredGeos(cabin),
      wheels:mergeColoredGeos(wheels),trim:mergeColoredGeos(trim)};
  }


  PVO.createCityVehicleModels = function () {
    return {
      carPalette: [
        0xdce2e8, 0x9aa4b0, 0x49525c, 0x272c34, 0x294c78,
        0x8c2b30, 0x2e5742, 0xc7b9a2, 0xd9a83b, 0x587694, 0xb03a34
      ],
      vanPalette: [0xe8edf2, 0x3b6790, 0x3a6e54, 0xd8a846, 0xb84c3a],
      car: vehicle('sedan'), wagon: vehicle('wagon'), van: vehicle('van')
    };
  };
})(window.PVO);