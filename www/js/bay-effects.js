(function(PVO){
  'use strict';

  // Only the display vehicle moves. The live vehicle and its colliders are untouched.
  PVO.makeBayEffects=function(scene,vehicle,canvas){
    const T=THREE, reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const sweep={value:new T.Vector3()},ink={value:new T.Color()};
    const hooked=new WeakSet();
    const clockStep=.05;
    const clamp=t=>Math.min(1,Math.max(0,t));
    const ease=t=>t*t*(3-2*t);
    let pending=null,arrival=null,finish=null,cloud,glow,toastTimer;
    const receipt=document.createElement('div');
    receipt.className='paint-receipt';
    receipt.setAttribute('role','status');
    receipt.setAttribute('aria-live','polite');
    receipt.hidden=true;

    // Attach the sweep to the paint pass before its first draw. This also handles
    // the replacement GLB material when it finishes loading during a fitting.
    function bindPaint(material){
      if(!material || hooked.has(material))return;
      hooked.add(material);
      const previous=material.onBeforeCompile;
      material.onBeforeCompile=function(shader,renderer){
        previous.call(this,shader,renderer);
        shader.uniforms.baySweep=sweep;
        shader.uniforms.bayInk=ink;
        shader.vertexShader='varying vec3 bayWorld;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n bayWorld=(modelMatrix*vec4(transformed,1.0)).xyz;'
        );
        shader.fragmentShader='varying vec3 bayWorld; uniform vec3 baySweep; uniform vec3 bayInk;\n'+
          shader.fragmentShader.replace('#include <tonemapping_fragment>',`
            if(baySweep.y>0.0){
              float d=baySweep.x+bayWorld.z-0.31*bayWorld.x-0.68*(bayWorld.y-baySweep.z);
              float core=1.0-smoothstep(0.015,0.096,abs(d));
              float light=exp(-abs(d)*3.75);
              float trail=exp(-abs(d-0.36)*1.9);
              float grey=dot(gl_FragColor.rgb,vec3(0.21,0.72,0.07));
              float primer=(1.0-smoothstep(-0.11,0.06,d))*baySweep.y;
              gl_FragColor.rgb=mix(gl_FragColor.rgb,grey*vec3(0.69,0.75,0.8),primer*0.89);
              gl_FragColor.rgb+=baySweep.y*(bayInk*(1.16*light+0.23*trail)+vec3(0.84)*core);
            }
            #include <tonemapping_fragment>
          `);
      };
      material.needsUpdate=true;
    }

    function softMap(){
      const c=document.createElement('canvas');c.width=c.height=64;
      const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'#fff');g.addColorStop(.28,'#ffffff9c');g.addColorStop(1,'#ffffff00');
      ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
      return new T.CanvasTexture(c);
    }

    // One recycled set of soft particles for tyre dust and the spray booth.
    function makeFX(){
      if(cloud)return;
      const map=softMap();
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(48*3),3).setUsage(T.DynamicDrawUsage));
      cloud=new T.Points(g,new T.PointsMaterial({map,transparent:true,depthWrite:false}));
      glow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
        map,transparent:true,blending:T.AdditiveBlending,depthWrite:false
      }));
      glow.rotation.x=-Math.PI/2;
      cloud.frustumCulled=false;
      glow.visible=cloud.visible=false;
      scene.add(cloud,glow);
    }
    function spray(x,y,z,w,d){
      glow.visible=true;
      glow.position.set(x,y,z);glow.scale.set(w,d,1);
    }

    function clearFX(){
      sweep.value.y=0;
      if(cloud)cloud.visible=glow.visible=false;
      vehicle.rotation.x=0;
    }
    function clearReceipt(){
      clearTimeout(toastTimer);
      receipt.hidden=true;
      receipt.remove();
    }
    function reset(){
      pending=arrival=finish=null;
      clearFX();clearReceipt();
    }
    function mount(){
      if(!receipt.hidden)canvas.parentElement.append(receipt);
    }
    function requestLanding(id){
      reset();
      if(!reduced.matches && id!==vehicle.userData.previewVehicleId)pending=id;
    }
    function announce(item){
      clearReceipt();
      const title=document.createElement('b'),price=document.createElement('span');
      const text=({ru:'Куплено и установлено',ua:'Придбано та встановлено',en:'Purchased and applied'})[PVO.profile.settings.language];
      title.textContent=item.name;
      price.textContent=(text||'Куплено и установлено')+'  ·  −$'+item.price.toLocaleString('en-US');
      receipt.replaceChildren(title,price);
      receipt.style.setProperty('--paint-ink',item.base);
      receipt.hidden=false;mount();
      toastTimer=setTimeout(clearReceipt,2600);
    }
    function bought(id,item){
      if(id!==vehicle.userData.previewVehicleId)return;
      reset();announce(item);
      if(reduced.matches)return;
      makeFX();
      const rgb=item.colors?.[3];
      if(rgb)ink.value.setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255).convertSRGBToLinear();
      else ink.value.set(item.base).convertSRGBToLinear();
      ink.value.multiplyScalar(1/Math.max(.18,ink.value.r,ink.value.g,ink.value.b));
      ink.value.lerp(new T.Color(0xffecd4),.13);
      finish={id,paint:item.id,age:0};
      glow.material.color.copy(ink.value);
      cloud.material.color.copy(ink.value).lerp(new T.Color(0xffffff),.38);
      cloud.material.blending=T.AdditiveBlending;
    }
    function cancelPaintUnless(id){
      if(finish && id!==finish.paint){finish=null;clearFX();}
    }

    function land(floor,shadow,large){
      const t=arrival.age,fall=large ? .26:.235,drop=large ? .33:.275;
      const f=clamp(t/fall),after=Math.max(0,t-fall);
      const bounce=after<.163?Math.sin(Math.PI*after/.163)*.041:0;
      const rise=drop*(1-f*f)+bounce;
      vehicle.position.y=floor+rise;
      vehicle.rotation.x=(1-f)*.026-bounce*.134;
      shadow.material.opacity*=1-rise*1.36;
      shadow.scale.multiplyScalar(1+.31*rise);
      if(t<fall)return;
      const life=clamp(after/.43);
      cloud.visible=life<1;
      cloud.material.size=.46+.64*life;
      cloud.material.opacity=.31*(1-life)**2;
      const pos=cloud.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const dir=i%2?1:-1,axle=i%4<2?-1:1;
        const radial=(.13+.81*life)*(1+.52*Math.sin(i*33.9));
        pos.setXYZ(i,dir*((large?1.18:.88)+radial),floor+.051+life*(.21+.15*Math.sin(i*7)),
          axle*(large?2.15:1.53)+Math.cos(i*19.2)*(.41+life*.46));
      }
      pos.needsUpdate=true;
      if(life>=1){vehicle.position.y=floor;arrival=null;clearFX();}
    }
    function coat(floor,large){
      const t=clamp(finish.age/1.36),reach=large?5:3.65;
      const strength=ease(clamp(t*7))*ease(clamp((1-t)*5));
      const plane=-reach+(2*reach+1.68)*t;
      sweep.value.set(plane,strength,floor);
      spray(0,floor+.034,-plane,large?6.8:5.45,2.12);
      glow.material.opacity=strength*.81;
      cloud.visible=true;
      cloud.material.size=.115;
      cloud.material.opacity=.89*strength;
      const pos=cloud.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const u=(i*.618034+t*1.9)%1;
        const x=(i%2?1:-1)*((large?1.29:.996)+.24*Math.cos(i*4.6)+.21*u);
        const h=u*(large?3.3:2.45);
        pos.setXYZ(i,x,floor+h,.31*x+.68*h-plane+.47*Math.sin(4*i+u*3));
      }
      pos.needsUpdate=true;
      if(t>=1){finish=null;clearFX();}
    }
    function advance(dt,id,ready,base,shadow,large){
      if(!ready || vehicle.userData.previewVehicleId!==id)return;
      if(reduced.matches || (arrival&&arrival.id!==id) || (finish&&finish.id!==id)){
        pending=arrival=finish=null;clearFX();return;
      }
      if(pending===id){
        makeFX();pending=null;arrival={id,age:0};
        cloud.material.color.setHex(0xcbb896);
        cloud.material.blending=T.NormalBlending;
      }
      if(arrival){
        land(base,shadow,large);
        if(arrival)arrival.age+=Math.min(dt,clockStep);
      }else if(finish){
        coat(base,large);
        if(finish)finish.age+=Math.min(dt,clockStep);
      }
    }
    return {mount,reset,requestLanding,bindPaint,bought,cancelPaintUnless,advance,
      get moving(){return !!(arrival||finish);}};
  };
})(window.PVO);
