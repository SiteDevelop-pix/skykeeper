(function (PVO) {
  'use strict';

  // Generate paint coordinates in vehicle metres, before the garage batches are
  // merged. UVs then move with each part, including the launcher and tailgate.
  const tileMetres=2.4;
  const prepared=new WeakSet();
  PVO.mapBodyPaint=function(root,materials) {
    if(!root || !materials || prepared.has(root)) return;
    const paint=new Set([materials.camoMat,materials.olive,materials.oliveDark,materials.oliveLight].filter(Boolean));
    if(!paint.size) return;
    prepared.add(root);
    for(const material of paint) {
      const map=material.map;
      if(!map) continue;
      // Leave labelled textures and shared source maps on other materials alone.
      if(map.wrapS!==THREE.RepeatWrapping || map.wrapT!==THREE.RepeatWrapping ||
         Math.abs(map.repeat.x)!==Math.abs(map.repeat.y)) {
        const tile=map.clone();
        tile.wrapS=tile.wrapT=THREE.RepeatWrapping;
        tile.repeat.setScalar(Math.max(1,Math.abs(map.repeat.x)));
        tile.needsUpdate=true;
        material.map=tile;
      }
    }
    root.updateWorldMatrix(true,true);
    const inverse=root.matrixWorld.clone().invert();
    const matrix=new THREE.Matrix4();
    const a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3();
    const ab=new THREE.Vector3(), ac=new THREE.Vector3(), n=new THREE.Vector3();
    function project(uv,i,p,axis,sign) {
      // Vertical faces use height as V. The two sides face opposite directions
      // so lettering reads left to right on both sides of a vehicle.
      const u=axis===0?-sign*p.z:axis===2?sign*p.x:p.x;
      const v=axis===1?-sign*p.z:p.y;
      uv.setXY(i,.5+u/tileMetres,.5+v/tileMetres);
    }
    root.traverse(mesh=>{
      if(!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh) return;
      const source=mesh.geometry;
      const multi=Array.isArray(mesh.material);
      if(!source?.attributes.position || !source.attributes.position.count) return;
      if(multi ? !mesh.material.some(m=>paint.has(m)) : !paint.has(mesh.material)) return;
      // Shared corners need independent UVs on the two sides of a hard edge.
      // Keep the source intact for any non-painted mesh using the same shape.
      const pos=source.attributes.position, index=source.index;
      const count=index?index.count:pos.count;
      const uv=multi && source.attributes.uv ? source.attributes.uv.clone() :
        new THREE.BufferAttribute(new Float32Array(pos.count*2),2);
      const planes=index?new Int8Array(pos.count):null;
      let split=!!(multi && index);
      matrix.multiplyMatrices(inverse,mesh.matrixWorld);
      function faceRange(start,end,out,unfold) {
        for(let i=start;i+2<end;i+=3) {
          const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
          a.fromBufferAttribute(pos,ia).applyMatrix4(matrix);
          b.fromBufferAttribute(pos,ib).applyMatrix4(matrix);
          c.fromBufferAttribute(pos,ic).applyMatrix4(matrix);
          n.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a));
          const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z);
          const axis=y>=x && y>=z?1:x>=z?0:2;
          const sign=n.getComponent(axis)<0?-1:1;
          if(planes && !unfold) {
            const plane=(axis+1)*sign;
            if((planes[ia] && planes[ia]!==plane) || (planes[ib] && planes[ib]!==plane) ||
               (planes[ic] && planes[ic]!==plane)) {split=true;return;}
            planes[ia]=planes[ib]=planes[ic]=plane;
          }
          project(out,unfold?i:ia,a,axis,sign);
          project(out,unfold?i+1:ib,b,axis,sign);
          project(out,unfold?i+2:ic,c,axis,sign);
        }
      }
      if(!multi) faceRange(0,count,uv,false);
      const g=split?source.toNonIndexed():new THREE.BufferGeometry();
      if(!split) {
        for(const name in source.attributes) g.setAttribute(name,source.attributes[name]);
        g.setIndex(index);
      }
      if(!g.groups.length) for(const part of source.groups) g.addGroup(part.start,part.count,part.materialIndex);
      const out=split?(g.attributes.uv || new THREE.BufferAttribute(new Float32Array(count*2),2)):uv;
      if(multi) {
        for(const part of g.groups) if(paint.has(mesh.material[part.materialIndex]))
          faceRange(part.start,Math.min(count,part.start+part.count),out,split);
      } else if(split) faceRange(0,count,out,true);
      g.setAttribute('uv',out);
      mesh.geometry=g;
    });
  };
})(window.PVO);
