// Shared facade atlas and district-level detail for the city.
(function(PVO){
  'use strict';
  const colors=['#b36a4b','#96523d','#91a497','#dac9a7',
    '#cdc7b9','#abb8c3','#938279','#e1dccb',
    '#446479','#6b8994','#3a5467','#8c9390',
    '#8a948e','#424d51','#61554e','#778288'];

  function atlas(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1024;
    const ctx=canvas.getContext('2d');
    let state=8127;
    const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    function rect(color,x,y,w,h){
      ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
    }
    function gradient(y,h,a,b){
      const g=ctx.createLinearGradient(0,y,0,y+h);
      g.addColorStop(0,a);g.addColorStop(1,b);
      return g;
    }
    colors.forEach((base,id)=>{
      ctx.save();
      ctx.translate(id%4*256,Math.floor(id/4)*256);
      ctx.beginPath();ctx.rect(0,0,256,256);ctx.clip();
      rect(base,0,0,256,256);
      if(id<2){
        for(let row=0;row<26;row++) for(let col=-1;col<10;col++){
          const x=col*30+(row%2)*15;
          rect('rgba(42,23,15,'+noise()*.25+')',x,row*10,29,9);
          rect('#f7debb40',x,row*10+9,30,1);
        }
      }else if(id===2 || id===3 || id===15){
        for(let i=0;i<256;i+=14){
          if(id===15) rect('#18252b50',i,0,3,256);
          else rect(gradient(i,14,'#101d2355','#ffffff14'),0,i,256,14);
        }
      }else{
        rect('#14252c55',1,0,3,256);
        rect('#ffffff55',4,0,2,256);
        rect('#18212c66',0,251,256,3);
      }
      for(let i=0;i<2600;i++) rect(noise()>.5?'#ffffff15':'#18151315',noise()*256,noise()*256,2,2);
      rect(gradient(0,42,'#131b23a0','#131b2300'),0,0,256,42);
      const wide=id>=8, tall=id>=12;
      const l=wide?14:46, t=wide?22:40, w=256-l*2, h=(tall?250:wide?218:191)-t;
      rect(gradient(t+h,21,'#141b2299','#141b2200'),l-5,t+h,w+10,21);
      rect('#273039',l-4,t-4,w+8,h+8);
      rect(wide?'#36454d':'#e1ddcf',l,t,w,h);
      const frame=wide?5:9;
      rect(gradient(t,h,id===9?'#8ab8b3':id===10?'#9795a6':'#7294ab','#1a2b39'),l+frame,t+frame,w-frame*2,h-frame*2);
      for(let i=0;i<16;i++){
        const x=l+frame+noise()*(w-2*frame-16);
        const y=t+h*(.36+noise()*.37);
        rect('#17243038',x,y,10+noise()*6,t+h-frame-y);
      }
      if(id===1||id===5||id===7){
        rect('#d4b88a95',l+frame,t+frame,w/2-frame,h-2*frame);
        for(let i=0;i<7;i++) rect('#49362140',l+frame,t+frame+i*9,w/2-frame,2);
      }
      if(id===13||id===14){
        rect(id===13?'#a45333':'#26716d',l+5,t+5,w-10,38);
        for(let i=0;i<7;i++) rect('#f3dbb1',l+26+i*25,t+16,16,15);
        for(let i=0;i<3;i++){
          const yy=t+100+i*31;
          for(let k=0;k<12;k++) rect(['#a96f47','#c29359','#677d75'][k%3],l+10+k*17,yy-11,12,11);
          rect('#273436',l+6,yy,w-12,5);
        }
      }
      if(id===15){
        for(let y=t+6;y<t+h-12;y+=12) rect(gradient(y,12,'#35454d','#7b888a'),l+6,y,w-12,11);
      }else{
        const bar=wide?'#202c32':'#d3d4cc';
        rect(bar,l,t+h*.31,w,5);
        rect(bar,125,t,6,h);
        if(tall){
          rect('#cdcbc1',115,148,3,34);rect('#cdcbc1',138,148,3,34);
          rect('#212d34',l,t+h-16,w,16);
        }
      }
      rect(gradient(t,30,'#0810179c','#08101700'),l,t,w,30);
      if(!tall) rect('#dddcd2',l-6,t+h,w+12,6);
      ctx.restore();
    });
    const tex=new THREE.CanvasTexture(canvas);
    tex.encoding=THREE.sRGBEncoding;
    tex.anisotropy=PVO.isTouchDevice?2:4;
    return tex;
  }

  // Each cell has a cheap planar version and a matching recessed version.
  // The same UV coordinates keep glass and reveals aligned at the LOD switch.
  function panel(detailed){
    const p=[],uv=[],idx=[],rgb=[];
    function ring(r,depth,light){
      for(const [x,y] of [[-r,-r],[r,-r],[r,r],[-r,r]]){
        p.push(x,y,depth);uv.push(x+.5,y+.5);rgb.push(light,light,light);
      }
    }
    function join(a,b){
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        idx.push(a+i,a+j,b+j,a+i,b+j,b+i);
      }
    }
    ring(.5,0,1);
    if(detailed){
      ring(.3,0,1);join(0,4);
      ring(.3,0,.68);ring(.3,-1,.4);join(8,12);
      ring(.3,-1,1);idx.push(16,17,18,16,18,19);
    }else idx.push(0,1,2,0,2,3);
    const g=new THREE.BufferGeometry();
    for(const [name,data,n] of [['position',p,3],['uv',uv,2],['color',rgb,3]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
    g.setIndex(idx);g.computeVertexNormals();
    return g;
  }

  PVO.createFacadeKit=function(scene){
    const compact=PVO.isTouchDevice||PVO.profile?.settings?.quality==='low';
    const blocks=new Map();
    const mat=new THREE.MeshLambertMaterial({map:atlas(),vertexColors:true});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float moduleId;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          float wide=step(7.5,moduleId);
          float door=step(11.5,moduleId);
          if(abs(position.x)<.4){
            transformed.x=sign(position.x)*mix(.32,.445,wide);
            transformed.y=position.y>0. ? mix(.344,.414,wide) : mix(mix(-.246,-.352,wide),-.477,door);
          }
          vec2 tile=vec2(mod(moduleId,4.),3.-floor(moduleId*.25));
          vUv=(tile+.5+transformed.xy*.985)*.25;`);
    };
    const tmp=new THREE.Object3D();
    function add(x,z,ground,w,h,d,rot,type,roof){
      const key=Math.floor(x/135)+','+Math.floor(-z/135);
      if(!blocks.has(key)) blocks.set(key,{x:(Math.floor(x/135)+.5)*135,z:(Math.floor(z/135)+.5)*135,panels:[],trim:[]});
      const block=blocks.get(key);
      const tower=type.startsWith('tower'),shop=type.startsWith('shop')||type==='supermarket';
      const villa=type.startsWith('cottage'),shed=type==='industrialMetal';
      const glass=tower||type==='modernApt';
      const seed=Math.abs(Math.round(13*x+7*z));
      const style=({cottageBrick:0,cottageWood:2,panelBlock:4,brickApt:1,modernApt:9,
        shopFront:7,shopCafe:3,supermarket:11,civicStone:7,industrialMetal:11,towerA:8,towerB:9,towerC:10})[type];
      const floors=Math.max(1,Math.round(h/(shed?5:shop?4.35:3.35)));
      const floorH=h/floors;
      const trim=block.trim;
      function box(a,b,c,sx,sy,sz,angle,col){
        trim.push([a-block.x,b,c-block.z,sx,sy,sz,angle,col]);
      }
      const accent=[0x384d55,0x753b28,0x294a43,0x54545b][seed%4];
      for(let face=0;face<4;face++){
        const angle=rot+face*Math.PI/2,co=Math.cos(angle),si=Math.sin(angle);
        const width=(face%2?d:w),out=(face%2?w:d)*.5+.21;
        const cols=Math.max(2,Math.round(width/(shed?5:glass?3.85:3.4)));
        const cell=width/cols,entry=Math.floor(cols/2);
        function detail(u,y,v,bw,bh,bd,color){
          box(x+co*u+si*(out+v),ground+y,z-si*u+co*(out+v),bw,bh,bd,angle,color);
        }
        for(let col=0;col<cols;col++){
          const u=(col+.5)*cell-width*.5;
          const entrance=face%2===0 && col===entry;
          const bay=!shop&&!villa&&!shed&&type!=='civicStone' && (col===1 || col===cols-2) && cols>=4;
          const depth=bay?.48:0;
          const offset=out+depth;
          for(let level=0;level<floors;level++){
            let id=style;
            if(level===0){
              if(shed) id=15;
              else if(entrance) id=12;
              else if(shop) id=type==='shopCafe'?13:14;
              else if(glass) id=8;
            }else if(bay && !tower) id=5;
            const tone=(tower?.6:.76)+((seed+level*17+col*13+face*3)%11)*(tower?.04:.023);
            block.panels.push([x-block.x+co*u+si*offset,ground+(level+.5)*floorH,z-block.z-si*u+co*offset,
              cell+.001,floorH+.001,glass?.135:.19,angle,id,tone]);
            if(level>0 && bay && !tower && face%2===0){
              const y=level*floorH;
              detail(u,y+.08,depth+.55,cell+.12,.18,1.19,0x858e90);
              detail(u,y+.57,depth+1.06,cell,.77,.09,accent);
              detail(u,y+1.01,depth+1.06,cell+.05,.085,.12,0x252e32);
              for(const side of [-1,1]) detail(u+side*(cell*.5-.06),y+.56,depth+.57,.1,.84,1.04,0x52616a);
            }
          }
          if(bay){
            for(const sign of [-1,1]) detail(u+sign*(cell*.5-.05),h/2,.22,.14,h,.62,accent);
            detail(u,h,.22,cell,.22,.7,0x899499);
          }
          if(entrance&&!shed){
            const y=floorH*.86;
            const canopy=shop?1.1:1.36;
            detail(u,.11,.53,cell+.46,.22,1.35,0x515d62);
            detail(u,.22,.33,cell+.18,.15,.86,0x828789);
            if(!shop) detail(u,y,canopy*.45,cell+.44,.19,canopy,accent);
            for(const sign of [-1,1]) detail(u+sign*(cell*.5-.04),y/2,.95,.14,y,.14,0x303a40);
          }
          if((shop||shed||tower)&&col>0)
            detail(u-cell/2,h*.5,.06,.16,h,.2,tower?0x2b424d:0x707675);
        }
        detail(width*.5,h*.5,-.06,.48,h,.57,villa?0x463834:0x6a7171);
        detail(0,h-.07,0,width+.68,.25,.55,0x41494c);
        if(!villa) detail(0,.25,.03,width+.36,.52,.32,0x343e43);
        if(tower||shop||type==='civicStone'){
          for(let row=1;row<floors;row+=tower?3:1)
            detail(0,row*floorH,-.02,width+.6,.21,.43,accent);
        }
        if(roof==='flat') detail(0,h+(h>25?1.83:1.03),-.1,width+.25,.36,.26,0x627079);
      }
      if(tower){
        const top=ground+h+1.8;
        const tier=2.5+seed%5;
        box(x,top+tier/2,z,w*.66,tier,d*.68,rot,accent);
        box(x,top+tier,z,w*.7,.38,d*.72,rot,0xa2a9a8);
        box(x,top+tier+2.3,z,.17,4.6,.17,rot,0x303c43);
      }
    }


    function finish(){
      const trimMat=new THREE.MeshLambertMaterial();
      const color=new THREE.Color();
      function batch(geometry,material,items,isPanel=false,source=null){
        const mesh=new THREE.InstancedMesh(geometry,material,items.length);
        if(source){
          mesh.instanceMatrix=source.instanceMatrix;
          mesh.instanceColor=source.instanceColor;
        }else items.forEach((b,i)=>{
          tmp.position.set(b[0],b[1],b[2]);
          tmp.rotation.set(0,b[6],0);
          tmp.scale.set(b[3],b[4],b[5]);
          tmp.updateMatrix();
          mesh.setMatrixAt(i,tmp.matrix);
          mesh.setColorAt(i,isPanel?color.setRGB(b[8],b[8],b[8]):color.setHex(b[7]).convertSRGBToLinear());
        });
        // r128 tests the geometry sphere, so enclose all instances in local space.
        const center=new THREE.Vector3(0,22,0);
        let radius=0;
        for(const b of items) radius=Math.max(radius,Math.hypot(b[0],b[1]-22,b[2])+Math.hypot(b[3],b[4],b[5]));
        geometry.boundingSphere=new THREE.Sphere(center,radius);
        mesh.frustumCulled=true;
        return mesh;
      }
      for(const {x,z,panels,trim} of blocks.values()){
        const lod=new THREE.LOD(),near=new THREE.Group(),far=new THREE.Group();
        lod.position.set(x,0,z);
        const ids=new THREE.InstancedBufferAttribute(Float32Array.from(panels,b=>b[7]),1);
        const cells=batch(panel(true).setAttribute('moduleId',ids),mat,panels,true);
        near.add(cells,batch(new THREE.BoxGeometry(),trimMat,trim));
        far.add(batch(panel(false).setAttribute('moduleId',ids),mat,panels,true,cells),
          batch(new THREE.BoxGeometry(),trimMat,trim.filter(b=>b[4]>2||b[3]>5)));
        lod.addLevel(near,0);
        lod.addLevel(far,compact?138:187);
        scene.add(lod);
      }
    }
    return {add,finish};
  };
})(window.PVO);



