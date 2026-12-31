// A shared mesh per moving part. Local forward is -Z, with the origin at the soles.
(function(P,T){
  'use strict';
  const pi=Math.PI, clamp=T.MathUtils.clamp;
  let parts;
  function build(){
    const geometry={};
    let seed=4387;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tex=document.createElement('canvas');tex.width=tex.height=256;
    const c=tex.getContext('2d');
    c.fillStyle='#8a8963';c.fillRect(0,0,256,256);
    for(const color of ['#52563c','#a49c75','#666849','#3c4236','#bdb693','#56593e']){
      c.fillStyle=color;
      for(let j=0;j<36;j++){
        let x=Math.floor(random()*85),y=Math.floor(random()*85);
        for(let i=0,n=5+random()*19;i<n;i++){
          c.fillRect((x*3+256)%256,(y*3+256)%256,3+Math.floor(random()*4)*3,3+Math.floor(random()*2)*3);
          x+=Math.floor(random()*5)-2;y+=Math.floor(random()*5)-2;
        }
      }
    }
    for(let j=0;j<13000;j++){
      c.fillStyle=j%2?'#0002':'#fff1';c.fillRect(random()*256,random()*256,1,1);
    }
    const tile=c.getImageData(0,0,256,256);tex.width=512;c.putImageData(tile,0,0);c.putImageData(tile,256,0);c.fillStyle='white';c.fillRect(488,0,24,24);
    const atlas=new T.CanvasTexture(tex);
    atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.flipY=false;atlas.encoding=T.sRGBEncoding;
    const mat=new T.MeshStandardMaterial({map:atlas,vertexColors:true,roughness:.81,metalness:.035});
    const cloth=0xffffff, web=0x656344, trim=0x918863, pouch=0x777255,
      od=0x454936, crease=0x383a2e,sole=0x222625, rubber=0x262b2b,strap=0x383932,
      graphite=0x161e20,steel=0x59605a, marker=0xe1ae44, boot=0x6b5a43;
    let xyz,uv,colors,idx;
    const start=()=>{xyz=[];uv=[];colors=[];idx=[];};
    function finish(name){
      const geo=new T.BufferGeometry();
      for(const [key,list,stride] of [['position',xyz,3],['color',colors,3],['uv',uv,2]])
        geo.setAttribute(key,new T.Float32BufferAttribute(list,stride));
      geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
      geometry[name]=geo;
    }
    const power=(x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);
    // Sections are [height, half width, half depth, center Z, center X].
    function loft(tone,rows,n=12,k=.82,tilt=0){
      const rgb=new T.Color(tone).convertSRGBToLinear();
      const base=xyz.length/3;
      for(let j=0;j<rows.length;j++){
        const [y,w,d,z=0,x=0]=rows[j];
        for(let i=0;i<=n;i++){
          const a=i/n*2*pi;
          const dx=power(Math.sin(a),k)*w,dz=-power(Math.cos(a),k)*d;
          xyz.push(x+dx,y+dx*tilt,z+dz);
          const light=j===0?.64:j===rows.length-1?1.04:1;
          colors.push(rgb.r*light,rgb.g*light,rgb.b*light);
          if(tone===cloth)uv.push(i/n*.89,(y+.18)*2.6);
          else uv.push(.977,.047);
          if(j&&i<n){
            const b=base+(j-1)*(n+1)+i;
            idx.push(b,b+n+1,b+1,b+1,b+n+1,b+n+2);
          }
        }
      }
      const last=base+(rows.length-1)*(n+1);
      for(let i=1;i<n-1;i++)idx.push(base,base+i,base+i+1,last,last+i+1,last+i);
    }
    function panel(tone,x,y,z,width,height,depth,r=.004,tilt=0){
      const w=width/2,d=depth/2,h=height/2;
      r=Math.min(w*.55,d*.55,h*.55,r);
      loft(tone,[[y-h,w-r,d-r,z,x],[y-h+r,w,d,z,x],[y+h-r,w,d,z,x],[y+h,w-r,d-r,z,x]],8,.21,tilt);
    }
    function round(tone,x,y,z,w,h,d){
      loft(tone,[-1,-.75,-.32,.32,.75,1].map(t=>{
        const scale=Math.sqrt(1.015-t*t);
        return [y+t*h,w*scale,d*scale,z,x];
      }),10,1);
    }
    function pocket(x,y,z,w,h,d,dir=-1){
      panel(od,x,y,z,w,h,d,.01);
      panel(pouch,x,y+h*.015,z+dir*d*.2,w*.96,h*.93,d*.85,.009);
      panel(trim,x,y+h*.29,z+dir*d*.57,w,h*.32,d*.21);
      panel(web,x,y+h*.04,z+dir*d*.69,w*.26,h*.46,.009);
      panel(crease,x,y-h*.11,z+dir*d*.765,w*.2,.012,.006);
    }
    start();
    loft(cloth,[[-.094,.139,.084],[-.05,.19,.124],[.044,.178,.115],[.119,.164,.102],[.185,.147,.095]]);
    loft(strap,[[.025,.19,.132],[.084,.187,.129]],14,.65);
    panel(graphite,0,.055,-.132,.082,.055,.021);
    panel(steel,0,.055,-.146,.056,.033,.01);
    for(const s of [-1,1]){
      for(const i of [1,2,3])panel(web,s*.047*i,.055,-.136+i*.009,.023,.07,.024);
      pocket(.18*s,.022,.004,.07,.113,.114);
    }
    finish('pelvis');
    start();
    loft(cloth,[[.022,.15,.09],[.085,.176,.114],[.118,.159,.101],[.17,.178,.116],[.28,.196,.131],[.38,.218,.118],[.438,.207,.093],[.48,.097,.089]],16);
    loft(od,[[.093,.179,.128],[.117,.192,.146],[.273,.205,.15],[.401,.174,.14],[.425,.13,.125]],14,.55);
    panel(web,0,.285,-.124,.324,.282,.085,.032);
    panel(pouch,0,.339,-.158,.298,.15,.029,.012);
    for(let i=0;i<4;i++)panel(od,0,.274+i*.025,-.174,.274,.012,.01);
    panel(crease,0,.39,-.177,.168,.036,.012);
    for(let i=-1;i<=1;i++)panel(trim,i*.027,.39,-.184,.018,.008,.004);
    for(const s of [-1,1]){
      loft(web,[[.31,.033,.019,-.139,.118*s],[.422,.036,.028,-.104,.132*s],[.461,.038,.078,-.034,.131*s],[.485,.035,.094,0,.13*s]],8,.38);
      panel(strap,.134*s,.417,-.132,.067,.049,.02);
      panel(trim,.134*s,.417,-.145,.046,.013,.009);
      for(let i=0;i<3;i++)panel(pouch,.197*s,.156+i*.041,0,.023,.024,.207);
      pocket(.167*s,.19,-.108,.071,.12,.081);
      pocket(.142*s,.235,.108,.075,.16,.088,1);
    }
    for(let i=-1;i<=1;i++){
      panel(graphite,.088*i,.196,-.153,.076,.174,.043);
      pocket(.088*i,.184,-.175,.083,.142,.057);
    }
    // Back plate, straps, webbing and radio.
    panel(crease,0,.284,.149,.3,.331,.106,.028);
    panel(web,0,.274,.176,.277,.302,.125,.028);
    pocket(0,.236,.222,.238,.157,.054,1);
    for(const s of [-1,1])panel(od,s*.09,.279,.245,.023,.27,.021);
    panel(trim,0,.361,.242,.161,.036,.009);
    panel(rubber,-.179,.333,.114,.061,.155,.073);
    panel(steel,-.18,.347,.15,.036,.04,.009);
    panel(rubber,-.196,.51,.111,.008,.245,.008);
    panel(graphite,-.15,.333,-.158,.06,.072,.041);
    for(let i=0;i<4;i++)panel(steel,-.15,.321+i*.009,-.18,.039,.003,.004);
    loft(crease,[[.422,.11,.099],[.457,.121,.098],[.493,.097,.094],[.538,.093,.081]]);
    finish('torso');

    start();
    // Balaclava, lower face, smoke lenses, headset and ballistic helmet.
    loft(rubber,[[-.064,.081,.069,.008],[-.023,.076,.08,-.014],[.014,.081,.095,-.025],[.077,.097,.115,-.017],[.144,.096,.111],[.213,.05,.08]],16);
    loft(strap,[[-.009,.06,.061,-.059],[.009,.071,.069,-.061],[.042,.083,.081,-.061],[.077,.09,.077,-.057],[.09,.05,.072,-.069]],16);
    for(let i=0;i<3;i++)panel(sole,0,.019+i*.015,-.134-i*.003,.077,.005,.01);
    loft(graphite,[[.073,.093,.089,-.042],[.086,.102,.107,-.039],[.137,.105,.106,-.04],[.146,.099,.096,-.033]],16,.69);
    for(const s of [-1,1]){
      panel(0x724828,s*.049,.11,-.138,.093,.054,.023,.009,s*.083);
      panel(0xb97935,s*.049,.12,-.149,.081,.018,.006,.002,s*.08);
      panel(0xffd98b,s*.044,.126,-.153,.058,.004,.003,.001,s*.08);
      panel(0x3c3021,s*.048,.094,-.15,.069,.008,.003);
      round(rubber,s*.105,.088,.009,.029,.056,.047);
      panel(od,s*.126,.092,.006,.024,.081,.064,.009);
      panel(steel,s*.132,.133,.008,.012,.06,.011);
    }
    loft(crease,[[.124,.124,.144,.004],[.144,.126,.155,.002],[.158,.126,.147,.004]],18);
    loft(cloth,[[.144,.126,.148,.007],[.175,.127,.149,.009],[.217,.113,.132,.01],[.242,.079,.109,.012],[.254,.029,.051,.012]],18,.92);
    loft(od,[[.151,.128,.152,.007],[.169,.129,.153,.007]],18);
    panel(od,0,.185,-.145,.087,.072,.024);
    panel(graphite,0,.183,-.16,.053,.053,.016);
    panel(steel,0,.182,-.17,.028,.022,.01);
    for(const s of [-1,1]){
      panel(crease,s*.124,.171,.013,.02,.033,.144);
      for(let i=0;i<5;i++)panel(web,s*.136,.172,-.032+i*.021,.006,.025,.011);
    }
    loft(rubber,[[.033,.006,.006,-.132,-.091],[.044,.006,.006,-.083,-.129],[.083,.006,.006,-.003,-.138]],7);
    round(graphite,-.077,.034,-.142,.026,.013,.011);
    finish('head');
    for(const s of [-1,1]){
      start();
      loft(cloth,[[-.314,.059,.066],[-.278,.074,.079],[-.24,.067,.084],[-.186,.081,.088],[-.168,.079,.086],[-.146,.084,.09],[-.081,.091,.099],[-.014,.087,.092],[.027,.072,.075],[.061,.026,.037]],14);
      panel(web,s*.073,-.103,.002,.046,.125,.127,.015);
      panel(crease,s*.097,-.104,.001,.01,.082,.074);
      for(const sign of [-1,1])panel(trim,s*.104,-.096,.016*sign,.006,.012,.034,.002,0);
      loft(marker,[[-.228,.075,.087],[-.192,.082,.092]],14);
      round(od,0,-.285,.046,.067,.067,.048);
      finish('sleeve'+s);
      start();
      loft(cloth,[[-.25,.047,.044],[-.22,.049,.053],[-.202,.057,.059],[-.185,.05,.055],[-.131,.063,.068],[-.074,.072,.077],[-.035,.066,.071],[.018,.053,.056]]);
      loft(od,[[-.257,.051,.053],[-.212,.054,.059]]);
      panel(graphite,s*.048,-.229,-.001,.016,.043,.057);
      loft(rubber,[[-.35,.032,.048,-.02],[-.319,.042,.062,-.011],[-.25,.039,.044,0],[-.23,.038,.044,0]]);
      panel(od,s*.032,-.298,-.009,.021,.056,.079,.006);
      round(sole,-s*.025,-.296,-.049,.024,.051,.022);
      for(let i=0;i<4;i++)
        round(sole,0,-.344+(i===3?.012:0),-.052+i*.026,.03,.032,.014);
      finish('forearm'+s);
      start();
      loft(cloth,[[-.448,.071,.079],[-.387,.092,.109],[-.355,.086,.098],[-.326,.091,.099],[-.236,.093,.104],[-.166,.099,.127],[-.054,.11,.13],[.013,.097,.102]],14);
      panel(web,s*.086,-.193,.004,.062,.164,.168,.014);
      panel(od,s*.116,-.146,.004,.028,.056,.178,.007);
      panel(trim,s*.131,-.183,.004,.013,.063,.027);
      loft(crease,[[-.365,.092,.105],[-.338,.095,.106]]);
      finish('thigh'+s);
      start();
      loft(cloth,[[-.328,.066,.075,.006],[-.306,.08,.084,.006],[-.282,.068,.075,.008],[-.246,.079,.087,.012],[-.179,.089,.101,.016],[-.098,.081,.091,.011],[-.06,.082,.093],[.018,.085,.087],[.072,.074,.087]],14);
      loft(od,[[-.123,.087,.095,.012],[-.095,.087,.097,.013]]);
      round(crease,0,0,-.067,.086,.103,.052);
      panel(web,0,-.004,-.107,.13,.136,.04,.017);
      for(let i=-1;i<2;i++)panel(od,0,i*.027,-.126,.089,.012,.009);
      finish('shin'+s);
      start();
      loft(boot,[[-.078,.078,.156,-.053],[-.034,.079,.151,-.055],[.001,.077,.109,-.021],[.045,.075,.087],[.109,.07,.08],[.145,.08,.088]],14,.64);
      loft(sole,[[-.1,.077,.153,-.05],[-.084,.082,.16,-.052],[-.065,.082,.159,-.052]],14,.58);
      for(let i=0;i<5;i++)panel(crease,0,.011+i*.021,-.102+i*.005,.084,.008,.012);
      finish('boot'+s);
    }
    return {mat,geometry};
  }

  P.createCoopOperator=function(){
    if(!parts)parts=build();
    const root=new T.Group();
    function bone(name,parent,x,y,z=0){
      const m=new T.Mesh(parts.geometry[name],parts.mat);m.name=name;
      m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
    }
    const pelvis=bone('pelvis',root,0,.962);
    const torso=bone('torso',pelvis,0,.105);
    const head=bone('head',torso,0,.49,-.017);head.scale.set(1.08,1.035,1.07);
    const limbs=[-1,1].map(s=>{
      const thigh=bone('thigh'+s,pelvis,s*.101,0);
      const shin=bone('shin'+s,thigh,0,-.434);
      const foot=bone('boot'+s,shin,0,-.437);
      const arm=bone('sleeve'+s,torso,s*.227,.381);
      const fore=bone('forearm'+s,arm,0,-.294);
      return {s,thigh,shin,foot,arm,fore};
    });
    let phase=0,amount=0,turn=0,jump=0,clock=0;
    function animate(dt,speed=0,strafe=0,forward=0,air=false,pitch=0){
      clock+=dt;
      const blend=1-Math.exp(-dt*15);
      amount+=(clamp(speed/3,0,1)-amount)*blend;
      jump+=((air?1:0)-jump)*blend;
      const run=clamp((speed-4.3)/4.8,0,1);
      phase+=dt*Math.min(15,speed*2.25);
      const dir=forward<-.18?-1:1;
      turn+=(clamp(Math.atan2(-strafe*dir,Math.abs(forward)+.1),-.86,.86)*amount-turn)*blend;
      const a=Math.sin(phase),b=Math.cos(phase);
      const breath=Math.sin(clock*2.22);
      pelvis.position.y=.949+(.014*Math.cos(phase*2)-.021)*amount-.032*jump;
      pelvis.position.x=.017*a*amount+.009*Math.sin(clock*.78);
      pelvis.rotation.y=turn+.085*a*amount;
      torso.position.y=.105+.004*breath;
      torso.rotation.set(-.044-.013*breath-(.085+run*.135)*amount,-turn*.67-a*amount*.19,.016*Math.sin(clock*1.21)+b*amount*.028);
      head.rotation.set(.046+clamp(pitch,-.58,.6)+.09*amount+.02*Math.sin(clock*1.42),-turn*.33+a*amount*.105+.095*Math.sin(clock*.77),.025*breath);
      for(const {s,thigh,shin,foot,arm,fore} of limbs){
        // Solve the hip and knee from the foot arc. Keep the sole level on stance.
        const lift=Math.max(0,-b*s)*amount;
        const height=pelvis.position.y-.1-lift*(.152+run*.106)-jump*(s===1?.23:.1);
        const reach=(.049*s*(1-amount)+s*a*dir*amount*(.29+.066*run))*(1-jump)+s*.18*jump;
        const knee=Math.acos(clamp((height*height+reach*reach-.434**2-.437**2)/(2*.434*.437),-1,1));
        const hip=Math.atan2(reach,height)+knee*.5;
        thigh.rotation.set(hip,0,s*(.069+.029*jump));
        shin.rotation.x=-knee;
        foot.rotation.set(knee-hip-.23*lift,-s*.11,-s*.069);
        arm.rotation.set(-.19-s*a*dir*amount*(.54+run*.23)-.28*run+.015*breath,0,s*(.19+.032*amount+.38*jump));
        fore.rotation.set(.39+.41*amount+.68*run+.032*Math.sin(clock*1.45+s),0,-s*.16);
      }
    }
    animate(0);
    return {root,animate};
  };
})(window.PVO,THREE);

