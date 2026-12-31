// Display-only geometry. No gameplay scene, input or profile code runs in this worker.
'use strict';
self.window=self;
self.PVO={isTouchDevice:true};
const factories={
  armored:['pickup-model2','createPickupModel2'],
  heavyTactical:['pickup-model4','createPickupModel4'],
  landtrek:['pickup-model3','createPickupModel3'],
  newYearPickup:['pickup-model-newyear','createPickupModelNewYear'],
  contentCreator:['pickup-content-creator','createPickupContentCreator'],
  kraz6322:['kraz-6322-model','createKraz6322Model'],
  tauron4x4:['tauron-4x4-model','createTauron4x4Model'],
  strela10:['strela10-model','createStrela10Model']
};
const guns={
  machinegun:['machinegun-model','createMachineGunModel'],
  machinegun2:['machinegun2-model','createMachineGun2Model'],
  browning:['browning-model','createBrowningM2Model'],
  zrk2m:['zrk-launcher-model','createZRKLauncherModel'],
  s60:['s60-model','createS60Model']
};
function load(pair){
  const [file,name]=pair;
  if(!PVO[name]) importScripts(file+'.js?v=20261230-fleet16');
  return PVO[name];
}
function init(){
  importScripts('https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js');
  importScripts('body-uv.js?v=20261230-body11','fleet-body.js?v=20261230-finish17');
  self.document={createElement:()=>new OffscreenCanvas(1,1)};
  // Lower radial resolution only in the worker's copy of Three.js.
  for(const [name,limits] of Object.entries({
    CylinderGeometry:[[3,16]],SphereGeometry:[[1,14],[2,10]],
    TorusGeometry:[[2,8],[3,24]],LatheGeometry:[[1,24]]
  })){
    const Base=THREE[name];
    THREE[name]=class extends Base {
      constructor(...args){
        for(const [i,max] of limits) if(args[i]>max) args[i]=max;
        super(...args);
      }
    };
  }
}
function place(parent,g,m,x,y,z,rx=0,ry=0,rz=0){
  const mesh=new THREE.Mesh(g,m);
  mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);
  parent.add(mesh);return mesh;
}
const addBox=(p,w,h,d,...rest)=>place(p,new THREE.BoxGeometry(w,h,d),...rest);
const addCyl=(p,a,b,h,n,...rest)=>place(p,new THREE.CylinderGeometry(a,b,h,n),...rest);
function build(id,weapon){
  const options={preview:true,baseHeight:id==='strela10' ? .05 : 0,textures:{},pickupTextures:{},addBox,addCyl};
  const body=load(factories[id])(options);
  if(id==='strela10') body.group.scale.setScalar(.78);
  else {
    const s60=weapon==='s60' && id==='kraz6322';
    const make=load(weapon==='s60' && !s60?guns.machinegun:guns[weapon]||guns.machinegun);
    const gun=make({...options,pickupGroup:body.group,materials:body.materials,
      parentGroup:body.weaponMountPoint,variant:'compact'});
    if(!s60) body.attachMachineGun(gun);
  }
  PVO.mapBodyPaint(body.group,body.materials);
  return body;
}

function pack(body){
  const root=body.group, gate=root.userData.tailgatePivot;
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert();
  const gateInv=gate && gate.matrixWorld.clone().invert();
  const batches=new Map(),maps=[],materials=[],transfer=[];
  const matIds=new Map(),texIds=new Map();
  function tex(t){
    if(!t?.image?.width) return -1;
    if(texIds.has(t)) return texIds.get(t);
    const s=Math.min(1,192/Math.max(t.image.width,t.image.height));
    const w=Math.max(1,Math.round(t.image.width*s)),h=Math.max(1,Math.round(t.image.height*s));
    const ctx=new OffscreenCanvas(w,h).getContext('2d');
    if(t.flipY){ctx.translate(0,h);ctx.scale(1,-1);}
    ctx.drawImage(t.image,0,0,w,h);
    const bytes=ctx.getImageData(0,0,w,h).data.buffer;
    transfer.push(bytes);
    const i=maps.push({w,h,bytes,encoding:t.encoding,wrapS:t.wrapS,wrapT:t.wrapT,
      repeat:t.repeat.toArray(),offset:t.offset.toArray(),center:t.center.toArray(),rotation:t.rotation})-1;
    texIds.set(t,i);
    return i;
  }
  function material(m){
    if(matIds.has(m)) return matIds.get(m);
    const i=materials.push({paint:m===body.materials.camoMat,color:m.color?.getHex()??0xffffff,
      side:m.side,opacity:m.opacity,transparent:m.transparent,alphaTest:m.alphaTest,
      map:tex(m.map),emissive:m.emissive?.getHex()||0,emissiveIntensity:m.emissiveIntensity??1,
      roughness:m.roughness??.8,metalness:m.metalness??0,basic:!!m.isMeshBasicMaterial})-1;
    matIds.set(m,i);return i;
  }
  root.traverseVisible(obj=>{
    if(!obj.isMesh || !obj.geometry.attributes.position) return;
    const g=obj.geometry;
    let pivot=false;
    if(gate) for(let p=obj;p;p=p.parent) if(p===gate){pivot=true;break;}
    const local=new THREE.Matrix4().multiplyMatrices(pivot?gateInv:inverse,obj.matrixWorld);
    const parts=Array.isArray(obj.material)?g.groups:[{start:0,count:g.index?.count??g.attributes.position.count}];
    if(!g.boundingSphere) g.computeBoundingSphere();
    for(const part of parts){
      const m=Array.isArray(obj.material)?obj.material[part.materialIndex]:obj.material;
      if(!m?.visible || m.opacity<.04 || !m.colorWrite || (m.transparent && !m.depthWrite && m.map && !obj.userData.isPickupTailgateIcon)) continue;
      const count=obj.isInstancedMesh?obj.count:1;
      for(let n=0;n<count;n++){
        const matrix=local.clone();
        if(obj.isInstancedMesh){
          const im=new THREE.Matrix4();obj.getMatrixAt(n,im);matrix.multiply(im);
        }
        if(g.boundingSphere.radius*matrix.getMaxScaleOnAxis()<.019) continue;
        const mid=material(m),key=mid+':'+pivot;
        if(!batches.has(key)) batches.set(key,{mid,pivot,parts:[],vertices:0,indices:0});
        const b=batches.get(key);
        b.parts.push({g,matrix,part});
        b.vertices+=g.attributes.position.count;
        b.indices+=part.count;
      }
    }
  });
  const meshes=[];
  for(const b of batches.values()){
    const pos=new Float32Array(b.vertices*3),normal=new Float32Array(pos.length),uv=new Float32Array(b.vertices*2);
    const index=b.vertices<65536?new Uint16Array(b.indices):new Uint32Array(b.indices);
    const point=new THREE.Vector3(),nm=new THREE.Matrix3();
    let v=0,k=0;
    for(const {g,matrix,part} of b.parts){
      const a=g.attributes;
      nm.getNormalMatrix(matrix);
      for(let j=0;j<a.position.count;j++){
        point.fromBufferAttribute(a.position,j).applyMatrix4(matrix).toArray(pos,(v+j)*3);
        if(a.normal) point.fromBufferAttribute(a.normal,j).applyNormalMatrix(nm).toArray(normal,(v+j)*3);
        if(a.uv){uv[(v+j)*2]=a.uv.getX(j);uv[(v+j)*2+1]=a.uv.getY(j);}
      }
      const flip=matrix.determinant()<0;
      for(let j=0;j<part.count;j++){
        const f=part.start+(flip?j+2-2*(j%3):j);
        index[k++]=v+(g.index?g.index.getX(f):f);
      }
      v+=a.position.count;
    }
    meshes.push({pos,normal,uv,index,mid:b.mid,pivot:b.pivot});
    transfer.push(pos.buffer,normal.buffer,uv.buffer,index.buffer);
  }
  if(!meshes.length) throw Error('Empty model');
  return {data:{meshes,materials,maps,root:root.matrix.toArray(),
    gate:gate?inverse.clone().multiply(gate.matrixWorld).toArray():null},transfer};
}
self.onmessage=({data:{id,weapon}})=>{
  try {
    if(!self.THREE) init();
    const {data,transfer}=pack(build(id,weapon));
    self.postMessage({id,weapon,data},transfer);
  }catch(e){self.postMessage({id,weapon,error:String(e)});}
};
