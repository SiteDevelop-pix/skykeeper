(function(PVO){
  'use strict';
  const PI=Math.PI, mix=(a,b,t)=>a+(b-a)*t, sat=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>sat(t)**2*(3-2*sat(t));
  const wave=t=>Math.sin(PI*t);
  const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));

  // The running gear and turret use the same metre coordinates as the body.
  // X is across the vehicle, -Z is forward, Y=0 is the tyre contact patch.
  const patrol={
    front:-2.62,end:2.37,axles:[-1.72,1.42],width:.931,arch:.514,
    cowl:-1.595,post:-1.09,cab:.108,roofEnd:-.027,roof:1.993,
    waist:1.362,rail:1.392,deck:.823,lip:1.19,top:1.407,glass:.739,
    shoulder:.061,bulge:.046
  };
  const expedition={
    front:-2.856,end:2.525,axles:[-1.96,1.50],width:.995,arch:.556,
    cowl:-1.77,post:-1.195,cab:.425,roofEnd:.292,roof:2.077,
    waist:1.427,rail:1.471,deck:.855,lip:1.325,top:1.497,glass:.799,
    shoulder:.087,bulge:.068
  };
  const config=id=>id==='armored'?patrol:id==='heavyTactical'?expedition:null;
  function faceZ(p,x){
    const f=Math.abs(x)/p.width;
    return p.front+.048*f*f+.162*f**6;
  }
  function hood(p,x,z){
    const f=Math.abs(x)/(p.width-.12),t=sat((z-p.front)/(p.cowl-p.front));
    const swage=Math.exp(-(((f-.664)*10)**2));
    return p.top-(p.top-p.lip)*(1-t)**2-.034*f*f+
      wave(t)*(.026*swage+.022*(1-smooth((f-.42)*6)));
  }
  PVO.fleetHoodHeight=(id,x,z)=>config(id)?hood(config(id),x,z):null;

  // Consolidate rigid parts in their parent's frame. Wheel steering and suspension
  // stay on separate pivots. No runtime traversal of the car is needed to draw it.
  function combine(parent,skip){
    const groups=new Map(),v=new THREE.Vector3(),n=new THREE.Matrix3();
    function collect(obj,base){
      if(skip.has(obj)||obj.isInstancedMesh||!obj.visible)return;
      obj.updateMatrix();
      const mat=new THREE.Matrix4().multiplyMatrices(base,obj.matrix);
      if(obj.isMesh && !Array.isArray(obj.material)){
        const g=obj.geometry,a=g.attributes;
        if(!a.position||!a.normal)return;
        if(!groups.has(obj.material))groups.set(obj.material,[]);
        groups.get(obj.material).push({obj,g,mat});
      }
      for(const child of obj.children)collect(child,mat);
    }
    const identity=new THREE.Matrix4();
    for(const child of parent.children)collect(child,identity);
    for(const [material,parts] of groups){
      if(parts.length<2)continue;
      let count=0,length=0,shadow=false;
      for(const {obj,g} of parts){
        count+=g.attributes.position.count;length+=g.index?.count??g.attributes.position.count;
        shadow=shadow||obj.castShadow;
      }
      const xyz=new Float32Array(count*3),normals=new Float32Array(count*3);
      const uv=new Float32Array(count*2),indices=count>65535?new Uint32Array(length):new Uint16Array(length);
      let off=0,k=0;
      for(const {g,mat,obj} of parts){
        n.getNormalMatrix(mat);
        const a=g.attributes;
        for(let i=0;i<a.position.count;i++){
          v.fromBufferAttribute(a.position,i).applyMatrix4(mat).toArray(xyz,(off+i)*3);
          v.fromBufferAttribute(a.normal,i).applyNormalMatrix(n).toArray(normals,(off+i)*3);
          if(a.uv){uv[(off+i)*2]=a.uv.getX(i);uv[(off+i)*2+1]=a.uv.getY(i);}
        }
        const size=g.index?.count??a.position.count,reverse=mat.determinant()<0;
        for(let i=0;i<size;i+=3){
          indices[k++]=off+(g.index?g.index.getX(i):i);
          const b=i+(reverse?2:1),c=i+(reverse?1:2);
          indices[k++]=off+(g.index?g.index.getX(b):b);
          indices[k++]=off+(g.index?g.index.getX(c):c);
        }
        off+=a.position.count;
        obj.parent.remove(obj);
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(xyz,3));
      geo.setAttribute('normal',new THREE.BufferAttribute(normals,3));
      geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      geo.setIndex(new THREE.BufferAttribute(indices,1));
      const mesh=new THREE.Mesh(geo,material);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);
    }
  }

  PVO.combineRigidParts=combine;
  PVO.fleetBody=function(root,heavy,m,wheels){
    const T=THREE,p=heavy?expedition:patrol;
    const {paint,black,glass,liner,mirror}=m;
    const {front,end,axles,width:w,arch,cowl,post,cab,roofEnd,roof,waist,rail,deck}=p;
    const metal=(color,roughness=.58,metalness=.22)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const trim=metal(0x222a2e),rubber=metal(0x101417,.91,0),steel=metal(0x828e91,.37,.63);
    const alloy=metal(0x495257,.42,.53),red=metal(0xb13220,.52,.32);
    const canvas=metal(heavy?0x73603c:0x484e35,.9,0);
    const diode=color=>new T.MeshBasicMaterial({color});
    const white=diode(0xe7f7ff),amber=diode(0xff9c32),stop=diode(0xe62e1d);
    const lens=metal(0x72201c,.23,.23);
    glass.color.setHex(heavy?0x294350:0x253d3e);glass.opacity=heavy ? .68:.76;
    glass.transparent=true;glass.side=T.DoubleSide;glass.roughness=.19;
    const put=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
      const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);
      mesh.castShadow=mat!==glass&&!mat.isMeshBasicMaterial;mesh.receiveShadow=true;root.add(mesh);return mesh;
    };
    const box=(mat,x,y,z,a,b,c,...rot)=>put(new T.BoxGeometry(a,b,c),mat,x,y,z,...rot);
    function path(mat,r,points,round=false){
      const vec=points.map(pt=>new T.Vector3(...pt));
      if(vec.length===2){
        const delta=vec[1].clone().sub(vec[0]),mid=vec[0].clone().lerp(vec[1],.5);
        const mesh=put(new T.CylinderGeometry(r,r,delta.length(),8),mat,mid.x,mid.y,mid.z);
        mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return;
      }
      const curve=new T.CatmullRomCurve3(vec,false,'centripetal');
      put(new T.TubeGeometry(curve,round?vec.length*3:vec.length-1,r,7,false),mat);
    }
    // Stamped panels and curved lenses. The rows share vertices across a curve,
    // but have their own normals where two panels meet at a hard crease.
    function sheet(mat,rows,flip=false){
      const xyz=[],uv=[],indices=[],cols=rows[0].length;
      rows.forEach((row,i)=>row.forEach((q,j)=>{
        xyz.push(...q);uv.push(j/(cols-1),i/(rows.length-1));
        if(i&&j){
          const d=i*cols+j,a=d-cols-1,b=a+1,c=d-1;
          if(flip)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
        }
      }));
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);g.computeVertexNormals();
      mat.side=T.DoubleSide;put(g,mat);
    }
    function grid(mat,n,k,fn,flip=false){sheet(mat,samples(k,v=>samples(n,u=>fn(u,v))),flip);}
    // A chamfered outline extruded along the local depth of a panel.
    function panel(mat,poly,map,depth=.015){
      const center=poly.reduce((a,b)=>[a[0]+b[0]/poly.length,a[1]+b[1]/poly.length],[0,0]);
      const loop=poly.concat([poly[0]]);
      const row=(scale,h)=>loop.map(([x,y])=>map(mix(center[0],x,scale),mix(center[1],y,scale),h));
      const edge=row(1,0),bevel=row(.966,depth);
      sheet(mat,[edge,bevel]);
      // Fan over a convex contour; all face vertices share the same visible side.
      const points=[map(...center,depth),...bevel],idx=[];
      for(let j=1;j<points.length-1;j++)idx.push(0,j,j+1);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
      g.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap(q=>[q[0]+q[2],q[1]]),2));
      g.setIndex(idx);g.computeVertexNormals();put(g,mat);
    }
    function outline(x,y,hw,hh,d){
      return [[x-hw+d,y-hh],[x+hw-d,y-hh],[x+hw,y-hh+d],[x+hw,y+hh-d],
        [x+hw-d,y+hh],[x-hw+d,y+hh],[x-hw,y+hh-d],[x-hw,y-hh+d]];
    }
    const fender=z=>Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]));
    function span(z){
      return w+p.shoulder*Math.exp(-((fender(z)/.54)**2))-
        .115*smooth((front+.49-z)/.43)-.052*smooth((z-end+.27)/.27);
    }
    const bedStart=cab+.057;
    const noseSide=faceZ(p,w*.89);
    function top(z){
      if(z<cowl)return hood(p,w-.12,z);
      if(z<bedStart)return waist+.035*smooth((z-cowl)/(bedStart-cowl));
      return rail-.021+.012*smooth((z-bedStart)/(end-bedStart));
    }
    const lower=z=>.59+Math.sqrt(Math.max(0,arch*arch-fender(z)**2))*.91;
    function flank(z,y){
      const v=sat((y-lower(z))/(top(z)-lower(z)));
      return span(z)-.054*(1-smooth(v*4))+.013*wave(v)+.016*smooth((v-.66)*10)-.084*smooth((v-.85)/.15);
    }
    // Each side follows both wheel openings down to the sill. Include the exact
    // arch samples to join the outer wing, lip and dark inner wheelhouse.
    const stations=new Set(samples(52,t=>mix(noseSide,end,t)));
    for(const z of axles)for(const v of samples(28,u=>z+arch*Math.cos(u*PI)))stations.add(v);
    const zs=[...stations,cowl,cab,bedStart].sort((a,b)=>a-b);
    for(const s of [-1,1]){
      sheet(paint,zs.map(z=>[0,.08,.23,.47,.65,.74,.82,.89,.95,1].map(t=>{
        const y=mix(lower(z),top(z),t);
        return [s*flank(z,y),y,z];
      })),s<0);
      for(const ax of axles){
        const sweep=(u,offset,lift)=>{
          const z=ax+(arch+offset)*Math.cos(u*PI);
          return [s*(span(z)+lift),.59+(.91*arch+offset)*wave(u),z];
        };
        grid(rubber,28,1,(u,v)=>sweep(u,0,-.43*v));
        sheet(heavy?trim:paint,samples(28,u=>[[0,-.08],[0,.046],[.018,.068],[.068,.054],[.113,0],[.122,-.028]].map(([r,h])=>sweep(u,r,h))));
        path(rubber,.014,samples(18,u=>sweep(u,.013,.065)));
        if(heavy)for(let j=1;j<8;j++){
          const [x,y,z]=sweep(j/8,.053,.061);
          put(new T.CylinderGeometry(.014,.014,.017,6),steel,x,y,z,0,0,PI/2);
        }
        if(ax>0)box(liner,s*.721,.981,ax,.295,.292,arch*1.86);
      }
      const lateral=(z,y,h)=>[s*(flank(z,y)+h),y,z];
      const seam=(z,y0,y1)=>path(rubber,.008,samples(9,t=>lateral(z,mix(y0,y1,t),.006)));
      const doorFront=axles[0]+arch+.101;
      seam(doorFront,.662,waist-.038);seam(cab-.049,.645,waist+.022);
      if(heavy)seam(-.428,.642,waist);
      seam(cab+.038,.59,top(cab+.038)-.008);
      for(const z of heavy?[-.592,.223]:[-.109]){
        const y=waist-.156;
        panel(rubber,outline(z,y,.121,.041,.023),lateral,.02);
        box(alloy,s*(flank(z,y)+.034),y+.008,z,.033,.033,.176);
      }
      if(heavy){
        const pad=(z,y,h)=>[s*(w+.032+h),y,z];
        panel(trim,[[-1.23,.746],[.34,.746],[.34,.79],[-1.13,.841]],pad,.012);
        box(black,s*1.031,.571,-.294,.194,.067,1.899);
        for(let i=0;i<14;i++)box(alloy,s*1.065,.61,-1.121+i*.127,.124,.013,.048);
      }else{
        // Fitted, bevelled ballistic door skin with a pressed recess and flush rivets.
        const plate=(z,y,h)=>[s*(w+.048+h+.024*(y-.82)),y,z];
        panel(trim,[[-1.086,.741],[-.016,.707],[.015,1.082],[-.181,1.148],[-.974,1.119]],plate,.039);
        panel(black,[[-.955,.809],[-.126,.802],[-.104,.976],[-.226,1.039],[-.897,1.016]],(z,y,h)=>plate(z,y,h+.04),.008);
        for(const z of [-.98,-.683,-.391,-.061])for(const y of [.773,1.072]){
          const pt=plate(z,y,.048);
          put(new T.CylinderGeometry(.013,.013,.014,6),steel,...pt,0,0,PI/2);
        }
      }
    }

    // Windscreen, roof and quarter glass share the four boundary curves.
    function sideWindow(s,t,v,h=0){
      const floorZ=mix(cowl,cab,t),z=mix(floorZ,mix(post,roofEnd,t),v);
      const sill=top(floorZ);
      const x=mix(flank(floorZ,sill),p.glass,v)+.025*wave(v)+.017*wave(t)*v;
      return [s*(x+h),mix(sill,roof+.022*wave(t),v),z];
    }
    function screen(back,u,v,h=0){
      const k=u*2-1,[x,y,z]=sideWindow(1,back?1:0,v);
      const bow=1-k*k;
      return [x*k,y+bow*mix(back?0:.039,.047,v),
        z+(back?1:-1)*(bow*(back ? .036:.104)+h+.027*wave(v)*bow)];
    }
    for(const back of [false,true]){
      const at=(u,v,h=0)=>screen(back,u,v,h);
      const trimW=back ? .095:heavy ? .038:.056;
      const low=back ? .19:heavy ? .057:.093,high=back ? .851:.931;
      grid(glass,16,7,(u,v)=>at(mix(trimW,1-trimW,u),mix(low,high,v)),!back);
      for(const [l,r,b,t] of [[0,1,0,low],[0,1,high,1],[0,trimW,low,high],[1-trimW,1,low,high]]){
        grid(paint,12,3,(u,v)=>at(mix(l,r,u),mix(b,t,v),.002),!back);
      }
      for(const u of [trimW,1-trimW])path(rubber,.014,samples(6,v=>at(u,mix(low,high,v),.006)));
      for(const v of [low,high])path(rubber,.014,samples(12,u=>at(mix(trimW,1-trimW,u),v,.006)));
      if(back){
        for(const u of [.36,.64])path(trim,.017,[at(u,low,.009),at(u,high,.009)]);
        box(lens,0,roof-.026,roofEnd+.066,.431,.051,.04);
        box(stop,0,roof-.026,roofEnd+.089,.369,.022,.014);
      }else{
        for(const u of [.116,.523]){
          path(black,.011,[at(u,.038,.027),at(u+.177,.126,.032)]);
          path(rubber,.014,samples(6,t=>at(u+.015+t*.332,.142-t*.029,.027)));
        }
      }
    }
    grid(paint,18,11,(u,v)=>{
      const k=2*u-1,[x,y,z]=sideWindow(1,v,1);
      return [k*x,y+(1-k*k)*(.047+.031*wave(v)),z+mix(-.104,.036,v)*(1-k*k)];
    },true);
    for(const s of [-1,1]){
      const wnd=(u,v,h=0)=>sideWindow(s,u,v,h);
      const sill=heavy ? .053:.118,upper=heavy ? .907:.85;
      const panes=heavy?[[.058,.574],[.618,.922]]:[[.079,.858]];
      const frames=heavy?[[0,.058],[.574,.618],[.922,1]]:[[0,.079],[.858,1]];
      for(const [l,r] of panes){
        grid(glass,9,5,(u,v)=>wnd(mix(l,r,u),mix(sill,upper,v)),s>0);
        for(const t of [l,r])path(rubber,.017,samples(6,v=>wnd(t,mix(sill,upper,v),.011)));
        for(const v of [sill,upper])path(trim,.021,samples(12,u=>wnd(mix(l,r,u),v,.014)));
      }
      for(const [l,r] of frames)
        grid(l>.4&&r<.8?trim:paint,3,6,(u,v)=>wnd(mix(l,r,u),mix(sill,upper,v),.007),s>0);
      for(const [b,t] of [[0,sill],[upper,1]])
        grid(paint,14,3,(u,v)=>wnd(u,mix(b,t,v),.006),s>0);
      for(const u of [0,1])path(paint,.034,samples(8,v=>wnd(u,v)));
      path(paint,.033,samples(11,u=>wnd(u,1)));
      path(trim,.017,samples(11,u=>wnd(u,0,.014)));
      if(!heavy){
        path(black,.029,samples(9,u=>wnd(.051+.872*u,.89,.033)));
        for(const t of [.116,.81])for(const v of [.064,.931])
          put(new T.CylinderGeometry(.014,.014,.027,6),alloy,...wnd(t,v,.024),0,0,PI/2);
      }
      // Convex, two-piece mirror with a rear-facing silver insert and indicator.
      const mz=cowl+.397,my=waist+.166,mx=s*(w+.151);
      path(trim,.039,[wnd(.168,.057),[mx,my-.063,mz]]);
      const shell=put(new T.SphereGeometry(1,14,8),trim,mx,my,mz);
      shell.scale.set(.148,.091,.092);
      const insert=put(new T.SphereGeometry(1,12,7),mirror,mx,my,mz+.056);
      insert.scale.set(.119,.073,.039);
      path(amber,.011,[[mx-s*.018,my,mz-.09],[mx+s*.079,my,mz-.077],[mx+s*.139,my,mz-.028]],true);
    }

    // The hood shares the exact surface used by the painted badges and nets.
    function bonnet(u,t){
      const k=2*u-1,edge=mix(noseSide,cowl,t);
      const x=k*flank(edge,top(edge));
      const z=mix(faceZ(p,x),cowl-.104*(1-k*k),t);
      const y=hood(p,x,z);
      const seam=top(edge)-hood(p,flank(edge,top(edge)),edge);
      return [x,y+seam*k**8,z];
    }
    grid(paint,32,15,bonnet,true);
    // Cowl gasket follows the windshield even at the outer corners.
    sheet(trim,[samples(32,u=>bonnet(u,1)),samples(32,u=>screen(false,u,0))]);
    for(const s of [-1,1]){
      path(trim,.007,samples(14,t=>{
        const [x,y,z]=bonnet(.5+s*(.381+.063*t),t);
        return [x,y+.004,z];
      }));
    }
    const nx=flank(noseSide,top(noseSide));
    const frontPoint=(x,y,h=0)=>[x,y,faceZ(p,x)-h];
    grid(paint,32,6,(u,v)=>{
      const [x,y,z]=bonnet(u,0);return [x,mix(.57,y,v),z];
    },true);
    // Return the outer skin round the nose instead of leaving open fender ends.
    for(const s of [-1,1]){
      grid(paint,5,9,(u,v)=>{
        const y=mix(.59,top(noseSide),v);
        return [s*mix(nx,flank(noseSide,y),smooth(u)),y,mix(faceZ(p,nx),noseSide,u)];
      },s>0);
    }
    box(black,0,.837,(front+cowl)/2,1.26,.47,cowl-front);
    const face=(x,y,z=0)=>frontPoint(x,y,.022+z);
    const band=(mat,points,r,offset=.087)=>path(mat,r,points.map(([x,y])=>face(x,y,offset)),true);
    // Distinct front clips: framed twin projectors on the patrol truck,
    // large trapezoidal intake and vertical running lights on the long cab.
    if(heavy){
      const mouth=[[-.502,1.241],[-.44,.843],[-.344,.772],[.344,.772],[.44,.843],[.502,1.241],[.424,1.303],[-.424,1.303]];
      panel(alloy,mouth,face,.046);
      panel(rubber,mouth.map(([x,y])=>[x*.926,1.03+(y-1.03)*.866]),(x,y,h)=>face(x,y,h+.041),.021);
      for(let i=-6;i<=6;i++){
        const x=i*.062;
        path(trim,.012,[face(x,.825+.045*Math.abs(i/6),.068),face(x,1.238,.068)]);
      }
      for(let i=0;i<3;i++){
        const y=.922+i*.117,d=.403+i*.019;
        band(trim,[[-d,y],[0,y-.016],[d,y]],.032);
        band(alloy,[[-d,y+.014],[0,y-.002],[d,y+.014]],.009,.117);
      }
      for(const x of [-.175,0,.175])box(amber,x,1.267,front-.109,.071,.024,.028);
    }else{
      panel(trim,[[-.416,.811],[-.305,.742],[.305,.742],[.416,.811],[.468,1.119],[.374,1.153],[-.374,1.153],[-.468,1.119]],face,.055);
      for(let i=-4;i<=4;i++){
        const x=i*.083;
        panel(rubber,outline(x,.945,.031,.144,.018),(a,b,h)=>face(a,b,h+.054),.008);
      }
      band(alloy,[[-.419,1.108],[0,1.089],[.419,1.108]],.019);
    }
    // Two small amber repeaters on the outer fenders.
    for(const s of [-1,1]){
      const z=axles[0]+.19,y=top(z)-.094;
      box(amber,s*(flank(z,y)+.007),y,z,.016,.032,.123);
    }
    panel(black,outline(0,1.01,.102,.06,.038),(x,y,h)=>face(x,y,h+.108),.017);
    for(const s of [-1,1]){
      path(steel,.012,[[s*.064,1.033,front-.166],[0,.989,front-.166]]);
      const light=(u,v,h=0)=>{
        const x=mix(heavy ? .488:.439,nx-.016,u);
        const mid=(heavy?1.057:1.011)+.074*u;
        const half=heavy ? .158-.017*u:.107-.033*u;
        return frontPoint(s*x,mid+half*(2*v-1),h+.032);
      };
      grid(trim,10,3,(u,v)=>light(u,v,.029));
      grid(alloy,10,2,(u,v)=>light(u,.1+.786*v,.034));
      grid(black,10,2,(u,v)=>light(.054+.89*u,.147+.68*v,.039));
      for(const t of [.252,.627]){
        const [x,y,z]=light(t,.48,.056);
        const r=heavy ? .071:.058;
        put(new T.CylinderGeometry(r,r,.034,16),steel,x,y,z,PI/2);
        put(new T.CylinderGeometry(r*.82,r*.82,.039,16),mirror,x,y,z-.004,PI/2);
        put(new T.CylinderGeometry(r*.59,r*.59,.041,16),white,x,y,z-.009,PI/2);
      }
      path(white,.014,samples(8,t=>light(.048+t*.862,.881,.057)));
      path(amber,.018,[light(.952,.148,.051),light(.952,.741,.051)]);
      if(heavy){
        path(white,.018,[light(.082,.839,.06),light(.052,.188,.062),light(.191,.095,.062),light(.47,.106,.062)],true);
      }else{
        for(const v of [.185,.759])path(trim,.011,samples(7,u=>light(u,v,.104)));
      }
    }
    // Wraparound steel bumper, inset fog lamps, two recovery eyes and skid plate.
    const bumper=(x,y,h)=>[x,y,front-.164+.207*(Math.abs(x)/w)**4-h];
    // Upper and lower returns join the bumper to the chassis.
    grid(trim,28,5,(u,v)=>{
      const x=w*(2*u-1),f=Math.abs(x)/w;
      return bumper(x,mix(.456+.128*f**4,.732+.074*smooth((f-.44)*6),v),.017*wave(v));
    },true);
    for(const v of [0,1])grid(trim,28,2,(u,t)=>{
      const x=w*(2*u-1),f=Math.abs(x)/w;
      return bumper(x,v ? .732+.074*smooth((f-.44)*6):.456+.128*f**4,-.34*t);
    });
    for(const s of [-1,1]){
      box(trim,s*(w-.049),.683,front+.196,.104,.206,.311);
      const fog=(x,y,h)=>bumper(x,y,h+.024);
      panel(rubber,outline(s*w*.752,.668,.139,.085,.043),fog,.021);
      path(white,.018,[fog(s*w*.68,.663,.034),fog(s*w*.823,.663,.034)]);
      put(new T.TorusGeometry(.053,.015,7,14),red,s*.442,.523,front-.205,0,0,0);
      box(alloy,s*.442,.589,front-.18,.082,.069,.109);
    }
    panel(alloy,[[-.502,.514],[-.353,.351],[.353,.351],[.502,.514]],(x,y,h)=>[x,y,front-.194+(.514-y)*1.56-h],.018);
    if(!heavy){
      for(const s of [-1,1]){
        path(trim,.037,[[s*.51,.562,front-.226],[s*.478,.861,front-.264],[s*.427,1.119,front-.175]],true);
        path(black,.026,[[s*.482,.848,front-.2],[s*.791,.844,front-.127],[s*.932,.805,front+.079]],true);
      }
      path(trim,.043,[[-.427,1.119,front-.175],[0,1.148,front-.192],[.427,1.119,front-.175]],true);
      box(black,0,.655,front-.213,.724,.194,.141);
      box(steel,0,.668,front-.292,.379,.082,.023);
      box(rubber,0,.668,front-.309,.29,.028,.011);
      put(new T.TorusGeometry(.034,.01,6,12),red,.095,.622,front-.326);
    }

    // Closed cab back and ribbed cargo box. Keep the turntable at (0,.87,.92) clear.
    box(black,0,.712,(cab+cowl)/2,1.212,.073,cab-cowl);
    const floorStart=axles[0]+arch;
    box(liner,0,.731,(cab+floorStart)/2,2*w-.154,.081,cab-floorStart);
    for(const s of [-1,1]){
      const endZ=heavy?cab-.05:cab-.021;
      grid(trim,12,3,(u,v)=>{
        const z=mix(floorStart,endZ,u),y=mix(.72,top(z)-.023,v);
        return [s*(flank(z,y)-.07),y,z];
      });
      box(black,s*(w-.102),1.038,-.723,.066,.072,.49);
    }
    grid(paint,18,4,(u,v)=>{
      const [x,y,z]=screen(true,u,0);
      return [x,mix(.709,y,v),z];
    });
    box(liner,0,deck-.044,(end+cab)/2,2*w-.21,.088,end-cab);
    for(let i=-7;i<=7;i++)box(trim,.097*i,deck+.006,(end+cab)/2,.041,.016,end-cab-.114);
    box(black,0,(.867+deck)/2,.92,.49,.872-deck,.489);
    for(const s of [-1,1]){
      // Inner wall, top cap and folded edge continue around the rear corner.
      sheet(paint,zs.filter(z=>z>=bedStart).map(z=>{
        const y=top(z),x=flank(z,y);
        return [[s*x,y,z],[s*(w-.144),y,z],[s*(w-.149),deck,z]];
      }));
      box(trim,s*(w-.104),rail,(end+bedStart)/2,.128,.051,end-bedStart);
      for(const z of [bedStart+.166,end-.257])
        put(new T.TorusGeometry(.044,.01,6,12),alloy,s*(w-.165),rail-.085,z,0,PI/2);
      const bedSeam=(z,bottom)=>path(rubber,.009,samples(6,t=>{
        const y=mix(bottom,top(z),t);
        return [s*(flank(z,y)+.008),y,z];
      }));
      bedSeam(end-.203,.786);
      // Rear lamps sweep onto the bedsides. Each red lens has an inset light bar.
      const tx=w-.152;
      box(trim,s*tx,rail-.305,end-.037,.202,.528,.154);
      panel(lens,outline(s*tx,rail-.301,.085,.244,.038),(x,y,h)=>[x,y,end+.039+h],.023);
      for(const v of [0,.233]){
        const yy=rail-.195-v;
        path(stop,.016,[[s*(tx-.052),yy+.064,end+.074],[s*(tx+.044),yy+.064,end+.074],
          [s*(tx+.046),yy-.068,end+.074],[s*(tx-.048),yy-.068,end+.074]],true);
      }
      box(white,s*tx,rail-.308,end+.067,.136,.03,.012);
      box(lens,s*(w-.023),rail-.286,end-.094,.045,.319,.169);
      box(amber,s*(w-.052),rail-.103,end+.053,.042,.066,.02);
    }
    // Fold both bedsides into the lamp pockets, including the lower corners.
    for(const s of [-1,1]){
      grid(paint,4,8,(u,v)=>{
        const y=mix(.596,top(end),v);
        return [s*mix(w-.241,flank(end,y),u),y,end-.018*wave(u)];
      },s<0);
      grid(liner,12,3,(u,v)=>{
        const z=mix(bedStart,end,u);
        return [s*mix(.572,flank(z,lower(z)),v),lower(z)-.006,z];
      });
      const tieX=s*(w-.184);
      path(black,.025,[[tieX,rail-.073,bedStart+.124],[tieX,rail-.073,bedStart+.223]]);
    }
    const tw=w-.256;
    const aft=(x,y,h)=>[x,y,end+.013+h-.041*(x/tw)**4];
    box(trim,0,(rail+deck)/2,end-.06,tw*2+.02,rail-deck+.087,.086);
    grid(paint,18,9,(u,v)=>{
      const x=tw*(u*2-1),y=mix(deck-.033,rail-.019,v);
      return aft(x,y,-.022*wave(v)+.023*smooth((v-.705)*14));
    });
    box(trim,0,rail-.009,end-.02,tw*2,.052,.129);
    panel(trim,outline(0,rail-.138,.176,.047,.025),(x,y,h)=>aft(x,y,.026+h),.024);
    box(alloy,0,rail-.13,end+.068,.206,.019,.013);
    box(trim,0,.666,end-.013,2*w-.053,.226,.26);
    for(const s of [-1,1]){
      box(alloy,s*.593,.718,end+.118,.521,.089,.074);
      box(lens,s*.64,.636,end+.131,.21,.046,.029);
      for(let i=0;i<7;i++)box(rubber,s*(.396+i*.065),.771,end+.089,.033,.013,.105);
    }
    box(black,0,.501,end+.049,.172,.128,.186);
    box(rubber,0,.501,end+.145,.098,.081,.012);
    // Text on separate UV islands stays readable with every camouflage.
    function stencil(label,x,y,z,wid,ht,base,ink){
      const c=document.createElement('canvas');c.width=384;c.height=80;
      const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,384,80);
      ctx.fillStyle=ink;ctx.font='900 58px Arial';ctx.textAlign='center';
      ctx.fillText(label,192,61,352);
      const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;
      put(new T.PlaneGeometry(wid,ht),new T.MeshStandardMaterial({map,roughness:.7}),x,y,z);
    }
    stencil(heavy?'SK   04   HD':'SK   02   AR',0,.666,end+.124,.388,.081,'#dedbc9','#222b2d');
    stencil(heavy?'T R A I L   4 × 4':'P A T R O L',0,rail-.342,end+.008,.661,.105,'#202728','#bcbcac');
    function chest(x,z,wide,deep,h){
      const y=deck+h/2+.017;
      box(canvas,x,y,z,wide,h,deep);
      box(trim,x,y+h*.43,z,wide+.025,.042,deep+.018);
      for(const s of [-1,1]){
        box(black,x+s*wide*.291,y,z,.037,h+.041,deep+.03);
        box(steel,x+s*wide*.291,y+.017,z+deep/2+.02,.044,.052,.014);
      }
    }
    if(heavy){
      // Long-bed utility rack, two latching cases and an offset snorkel.
      for(const s of [-1,1]){
        path(trim,.047,[[s*.784,deck,.558],[s*.784,1.89,.558],[s*.723,2.003,.558]],true);
        path(trim,.044,[[s*.809,rail,.991],[s*.796,1.666,.803],[s*.752,1.968,.558]],true);
        box(trim,s*.624,roof+.106,-.423,.044,.06,1.37);
        for(const z of [-.994,.114])box(black,s*.624,roof+.053,z,.075,.114,.114);
        for(const z of [1.31,1.635])box(alloy,s*.72,1.136,z,.112,.015,.032);
      }
      path(trim,.048,[[-.723,2.003,.558],[.723,2.003,.558]]);
      for(const z of [-.98,-.382,.145])box(black,0,roof+.127,z,1.368,.043,.048);
      box(trim,0,roof+.158,-1.031,1.347,.103,.126);
      for(let i=-7;i<=7;i++){
        box(i%4===0?amber:white,.084*i,roof+.161,-1.102,.068,.048,.018);
      }
      path(trim,.054,[[1.014,1.279,-1.813],[1.057,1.502,-1.77],[.982,1.666,-1.596],
        [.891,1.972,-1.289],[.875,2.143,-1.231]],true);
      box(black,.875,2.162,-1.257,.149,.127,.187);
      for(let j=-1;j<=1;j++)box(alloy,.875,2.161+j*.03,-1.355,.117,.012,.015);
      chest(-.398,2.161,.632,.425,.327);chest(.424,2.155,.57,.45,.226);
    }else{
      // Short cab with wide side protection, a rear glass guard and secured bed roll.
      path(trim,.041,[[-.764,deck,.244],[-.764,1.884,.244],[-.711,1.966,.244]],true);
      path(trim,.041,[[.764,deck,.244],[.764,1.884,.244],[.711,1.966,.244]],true);
      path(trim,.041,[[-.711,1.966,.244],[.711,1.966,.244]]);
      for(let i=0;i<4;i++)box(black,0,1.468+i*.119,.247,1.512,.022,.032);
      chest(-.431,2.003,.572,.408,.247);
      put(new T.CylinderGeometry(.144,.144,.598,14),canvas,.435,deck+.169,2.012,0,0,PI/2);
      for(const x of [.26,.61])put(new T.CylinderGeometry(.149,.149,.042,14),rubber,x,deck+.169,2.012,0,0,PI/2);
    }

    // Per-wheel batches retain the steering pivot. A chevron tread follows the
    // tyre radius and does not depend on the canvas resolution in the preview.
    for(const wheel of wheels){
      const {radius,left}=wheel.userData.suspension;
      // Mirror the rim once, leaving all four steering pivots with parallel axles.
      if(left && Math.abs(wheel.rotation.y-PI)<.001){
        const flip=new T.Matrix4().makeRotationY(PI);
        for(const child of wheel.children)child.applyMatrix4(flip);
        wheel.rotation.y=0;
        wheel.userData.suspension.restSteeringY=0;
      }
      const count=heavy?28:30;
      const tread=new T.BoxGeometry(heavy ? .139:.111,.016,.048);
      for(let j=0;j<count;j++)for(const s of [-1,1]){
        const a=(j+(s+1)*.14)*2*PI/count;
        const lug=new T.Mesh(tread,rubber);
        lug.rotation.set(a,s*.267,0,'XYZ');
        lug.position.set(s*(heavy ? .069:.056),(radius-.003)*Math.cos(a),(radius-.003)*Math.sin(a));
        wheel.add(lug);
      }
      combine(wheel,new Set());
    }
    combine(root,new Set(wheels));
  };
})(window.PVO);
