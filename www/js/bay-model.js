(function(PVO){
  'use strict';

  // A 20 x 24 metre, single-bay garage. Static props share instanced geometry.
  PVO.buildHomeGarage=function(){
    const T=THREE, pi=Math.PI, root=new T.Group();
    root.name='Workshop 01';
    let seed=23517;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const steel=0x304049, iron=0x182326, enamel=0x426361, brass=0xd69a4b,
      oak=0xb87b46, red=0xa83e29, grey=0x81908e, cream=0xe4d9bb, rubber=0x15191c;
    const cube=new T.BoxGeometry(1,1,1), round=new T.CylinderGeometry(.5,.5,1,14);
    const tyre=new T.TorusGeometry(.335,.108,7,22);
    const metal=new T.MeshLambertMaterial({color:0xffffff});
    const glow=new T.MeshBasicMaterial({color:0xffffff});
    const fixture=new T.MeshBasicMaterial({color:0xffedcc});
    const temp=new T.Object3D(),color=new T.Color();
    function zone(name,parent=root){
      const obj=new T.Group();
      obj.name=name;parent.add(obj);return obj;
    }
    const studio=zone('Inspection lights'),locker=zone('Equipment lockers'),lounge=zone('Crew room'),
      lift=zone('Scissor lift'),deck=zone('Runways',lift),door=zone('Roll-up door');
    const batches=new Map();
    function piece(group,g,m,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      const key=group.id+'/'+g.id+'/'+m.id;
      if(!batches.has(key)) batches.set(key,{group,g,m,list:[]});
      temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,'YXZ');temp.scale.set(w,h,d);
      temp.updateMatrix();
      batches.get(key).list.push([temp.matrix.clone(),tint]);
    }
    function box(x,y,z,w,h,d,c,group=root,rx=0,ry=0,rz=0){
      piece(group,cube,metal,c,x,y,z,w,h,d,rx,ry,rz);
    }
    function lit(x,y,z,w,h,d,c,group=root,mat=glow) {
      piece(group,cube,mat,c,x,y,z,w,h,d);
    }
    function cyl(x,y,z,r,h,c,group=root,rx=0,rz=0){
      piece(group,round,metal,c,x,y,z,r*2,h,r*2,rx,0,rz);
    }
    const canvas=(w,h)=>{
      const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d');
    };
    function plane(ctx,w,h,x,y,z,angle=0,parent=root,flat=false,alpha=false){
      const tex=new T.CanvasTexture(ctx.canvas);
      tex.encoding=T.sRGBEncoding;tex.anisotropy=2;
      const material=new T.MeshBasicMaterial({map:tex,transparent:alpha,depthWrite:!alpha});
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
      mesh.position.set(x,y,z);mesh.rotation.set(flat?-pi/2:0,angle,0,'YXZ');
      parent.add(mesh);
      return mesh;
    }
    function fade(ctx,x,y,r,inside,outside){
      const grad=ctx.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,inside);grad.addColorStop(1,outside);
      ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    function dust(ctx,n){
      for(let j=0;j<n;j++){
        ctx.fillStyle=j%2?'#24180c18':'#ffffef14';
        ctx.fillRect(random()*ctx.canvas.width,random()*ctx.canvas.height,1+random()*2,1.2);
      }
    }
    const floor=canvas(1000,1200);
    floor.fillStyle='#252e31';floor.fillRect(0,0,1000,1200);
    fade(floor,520,620,610,'#7b807b','#64686200');
    fade(floor,290,135,230,'#db955a70','#dc9a5f00');
    fade(floor,865,800,275,'#e29b5440','#dea74d00');
    for(let i=0;i<1000;i+=100)for(let j=0;j<1200;j+=100){
      floor.fillStyle='rgba(15,18,20,'+(random()*.11)+')';floor.fillRect(i,j,100,100);
      floor.strokeStyle='#131b1d77';floor.strokeRect(i,j,100,100);
      floor.strokeStyle='#f6eed315';floor.strokeRect(i+1,j+1,98,98);
    }
    for(const sign of [-1,1]){
      floor.fillStyle='#e9ac47';floor.fillRect(498+sign*117,305,4,590);
      for(let i=0;i<20;i++){
        floor.fillStyle=i%2?'#e9ac47':'#202729';
        floor.setTransform(1,0,-.32,1,500+sign*126,295+i*31);
        floor.fillRect(-6,0,12,31);
      }
      floor.resetTransform();
      floor.fillStyle='#eae2ca';floor.fillRect(500+sign*110-8,304,16,4);floor.fillRect(500+sign*110-8,892,16,4);
      for(let k=0;k<500;k++){
        floor.fillStyle='#1719160d';floor.fillRect(493+sign*50+random()*14,320+random()*795,1.2,random()*68);
      }
    }
    floor.fillStyle='#ece7d487';floor.font='bold 38px monospace';floor.textAlign='center';
    floor.fillText('01',500,957);
    for(let i=0;i<120;i++){
      floor.fillStyle='#14191320';floor.fillRect(random()*1000,random()*1200,random()*14,random()*3);
    }
    // Bake contact shadows into the concrete, once. No shadow-map pass on mobile.
    for(const [x,z,w,d] of [[0,-11,4.4,1.85],[-6.4,-10.72,1.94,.75],
      [-8.98,-6.2,1.44,6.3],[-6.46,-6.5,1.11,.75],[9.1,-6,1.3,3.3],[-9,5.35,1,1.72]]){
      floor.save();floor.translate(500+x*50,600+z*50);floor.scale(w,d);
      fade(floor,0,0,50,'#080b0cce','#070a0c00');floor.restore();
    }
    for(const s of [-1,1]){
      floor.save();floor.translate(500,600);floor.scale(s,s);
      const edge=floor.createLinearGradient(425,0,500,0);
      edge.addColorStop(0,'#070b0a00');edge.addColorStop(1,'#070b0a9c');
      floor.fillStyle=edge;floor.fillRect(425,-600,75,1200);floor.restore();
    }
    dust(floor,23500);
    const slab=plane(floor,20,24,0,-.015,0,0,root,true);
    const shade=canvas(128,256);
    shade.save();shade.scale(1,2);fade(shade,64,64,64,'#000000e8','#00000000');shade.restore();
    const shadow=plane(shade,4.8,9.4,0,.004,0,0,root,true,true);
    const spill=canvas(256,256);
    const daylight=spill.createLinearGradient(0,0,0,256);
    daylight.addColorStop(0,'#fff2d100');daylight.addColorStop(.55,'#ffdb94a0');daylight.addColorStop(1,'#ffeac2eb');
    spill.fillStyle=daylight;spill.beginPath();spill.moveTo(0,0);spill.lineTo(201,0);
    spill.lineTo(256,256);spill.lineTo(49,256);spill.fill();
    const beam=plane(spill,11.2,7.8,-1.1,-.009,8.1,0,root,true,true);
    beam.material.blending=T.AdditiveBlending;
    // Corrugated upper walls, enamel kick plates, concrete curbs and service conduits.
    for(const side of [-1,1]){
      box(side*10,1.55,0,.22,3.1,24,0x8e9892);
      box(side*10,5.99,0,.22,1.62,24,0x8e9892);
      for(const [a,b] of [[-12,-8.86],[-3.14,-.86],[4.86,6.14],[11.86,12]])
        box(side*10,4.14,(a+b)/2,.22,2.1,b-a,0x8e9892);
      box(side*9.85,1.1,0,.14,2.2,24,enamel);
      box(side*9.76,.16,0,.25,.32,24,steel);
      box(side*9.76,2.2,0,.14,.095,24,brass);
      for(let i=-59;i<60;i++){
        const opening=[-6,2,9].some(z=>Math.abs(z-i*.2)<2.9);
        box(side*9.84,opening?5.86:4.42,i*.2,.075,opening?1.32:4.31,.042,0x707e7d);
      }
      for(const y of [2.54,2.69,5.88]) cyl(side*9.54,y,0,.046,23.88,y>5?red:steel,root,pi/2);
      for(let j=-9;j<=9;j+=6) {
        box(side*9.48,2.63,j,.13,.32,.06,iron);
        box(side*9.55,1.32,j,.12,.43,.32,grey);
      }
      // Twin pitched roof, structural rafters and suspended strip lighting.
      box(side*5,7.64,0,10.52,.18,24,0x414c50,root,0,0,-side*.215);
      for(let z=-12;z<=12;z+=4){
        box(side*9.6,3.26,z,.33,6.52,.33,steel);
        box(side*9.6,.45,z,.52,.9,.48,iron);
        box(side*5,7.32,z,10.45,.29,.22,steel,root,0,0,-side*.215);
        box(side*8.58,5.67,z,2.74,.19,.19,steel,root,0,0,-side*.74);
        for(let i=1;i<5;i++)box(side*(2*i-1),6.97-i*.15,z,2.15,.08,.11,steel,root,0,0,(i%2?.33:-.33)*side);
        if(side===1)box(0,6.13,z,19.5,.14,.21,steel);
      }
      for(const z of [-8,-4,0,4,8]){
        const x=side*3.1;
        for(const delta of [-1,1])box(x+delta,5.84,z,.027,.64,.027,iron);
        box(x,5.5,z,2.62,.16,.36,iron);
        lit(x,5.4,z,2.42,.042,.27,0xfff9ee,root,fixture);
      }
    }
    for(const z of [-12,12]){
      box(0,6.95,z,20,3.63,.23,0x58696c);
      for(const s of [-1,1])box(s*7.3,2.59,z,5.4,5.22,.24,enamel);
      for(let i=-3;i<=3;i++)box(i*2.9,6.66,z-Math.sign(z)*.15,.1,2.05,.12,steel);
    }
    box(0,2.6,-12,9.3,5.25,.24,0x485c60);
    box(0,2.29,-11.8,19.8,.10,.085,brass);
    for(let i=-9;i<=9;i+=3)box(i,3.06,-11.72,.14,6.1,.2,steel);
    for(const s of [-1,1])for(const z of [-6,2,9]){
      for(const edge of [-1,1])box(9.86*s,4.14,z+edge*2.87,.52,2.18,.11,steel);
      for(let i=-3;i<=3;i++)box(s*9.62,4.14,z+i*.956,.14,2.22,.065,steel);
      for(let i=-1;i<=1;i++)box(s*9.61,4.14+i*1.07,z,.15,.08,5.86,steel);
      box(s*9.54,3.02,z,.41,.1,6,grey);
    }
    box(0,-.103,12.24,9.22,.16,.59,steel);
    for(const s of [-1,1]){
      box(4.68*s,2.68,11.65,.28,5.36,.43,iron);
      for(let i=0;i<18;i++)box(4.68*s,.17+i*.28,11.414,.26,.13,.03,brass,root,0,0,s*.38);
      box(5.19*s,1.45,11.68,.39,.58,.22,steel);
      lit(5.19*s,1.58,11.555,.17,.11,.04,0x98eda9);
    }
    // The fixed housing covers the rolled-up slats above the lintel.
    box(0,5.4,11.72,9.8,.46,.52,iron);
    box(0,6.85,11.59,9.28,2.86,.19,steel);
    for(let i=-5;i<=5;i++)box(.88*i,6.8,11.46,.072,2.77,.11,iron);
    box(0,5.65,11.43,9.75,.61,.71,enamel);
    box(0,5.52,11.06,9.5,.072,.05,brass);
    box(0,2.58,11.98,9.22,5.2,.14,0x566769,door);
    for(let i=0;i<21;i++)box(0,.12+i*.25,11.865,9.13,.045,.11,0x34494b,door);
    for(const x of [-3,-1,1,3]){
      box(x,2.68,11.78,1.58,.58,.13,iron,door);
      lit(x,2.68,11.70,1.43,.43,.045,0xe4bd8b,door);
    }
    box(0,.08,11.8,9.2,.15,.16,brass,door);
    // Stencilled enamel sign and a pegboard full of tools behind the main bench.
    const sign=canvas(768,192);
    const nameplate=plane(sign,7.3,1.82,0,4.22,-11.5);
    function writeName(owner,level){
      sign.fillStyle='#193638';sign.fillRect(0,0,768,192);
      sign.lineWidth=4;sign.strokeStyle='#bd9960';sign.strokeRect(8,8,752,176);
      sign.fillStyle='#f6c474';sign.font='900 143px Arial';sign.fillText('01',24,147);
      sign.fillRect(213,31,3,132);
      sign.font='bold 30px monospace';sign.fillText('SKY KEEPER   /   '+level+'  ★',246,67);
      sign.fillStyle='#f1edd8';sign.font='bold 68px Arial';sign.fillText(owner,243,143,490);
      dust(sign,1000);nameplate.material.map.needsUpdate=true;
    }
    const board=canvas(768,224);
    board.fillStyle='#394240';board.fillRect(0,0,768,224);
    for(let i=5;i<768;i+=12)for(let j=5;j<224;j+=12){
      board.fillStyle='#171c1d';board.fillRect(i,j,3,3);
    }
    for(let i=0;i<12;i++){
      const x=30+i*37,h=62+i*9;
      board.strokeStyle='#bdc3bb';board.lineWidth=9;board.beginPath();board.moveTo(x,55);board.lineTo(x,40+h);board.stroke();
      board.lineWidth=6;
      for(const y of [45,46+h]){
        board.beginPath();board.arc(x,y,10,2*pi*(y===45?.85:0),y===45?pi*2.65:2*pi);board.stroke();
      }
    }
    for(let i=0;i<7;i++){
      board.fillStyle='#bbc0b8';board.fillRect(490+i*38,60,5,107);
      board.fillStyle=i%2?'#cf4d2e':'#eaa543';board.fillRect(482+i*38,36,20,50);
    }
    plane(board,5.7,1.65,0,2.04,-11.36);
    box(0,1,-10.96,6.48,.16,1.14,oak);
    box(0,3.01,-11.26,6.15,.12,.46,iron);
    lit(0,2.94,-11.23,5.78,.04,.12,0xffd494);
    for(const x of [-2.37,-.77,.77,2.37]){
      box(x,.46,-11,1.48,.91,.89,steel);
      for(let y=.16;y<.92;y+=.21){
        box(x,y,-10.52,1.42,.185,.1,red);box(x,y+.04,-10.446,1,.025,.052,grey);
      }
    }
    for(let i=0;i<13;i++){
      const x=-2.92+i*.142,h=.13+random()*.21;
      cyl(x,1.08+h/2,-10.76,.058,h,[brass,red,grey,cream][i%4]);cyl(x,1.1+h,-10.76,.048,.05,iron);
    }
    box(2.28,1.21,-10.8,.86,.29,.48,red);
    box(2.28,1.42,-10.8,.38,.07,.08,iron);
    box(.5,1.13,-10.9,.82,.05,.53,cream,root,0,.18);
    // Racks of tyres, bins, jack stands, floor equipment and a twin-tank compressor.
    for(const z of [-7.8,-4.5]){
      for(const x of [-9.34,-8.5]) for(const dz of [-1.47,1.47])
        box(x,1.72,z+dz,.09,3.44,.08,brass);
      for(const y of [.18,1.22,2.26,3.3]) box(-8.91,y,z,1.05,.11,3.12,steel);
      for(let row=0;row<3;row++){
        const y=.68+row*1.04;
        if(z<-6 || row===1){
          for(let n=-5;n<=5;n++)piece(root,tyre,metal,n%2?rubber:0x222629,-8.89,y,z+n*.247,1,1,1);
        } else for(let n=-1;n<=1;n++){
          const c=[0x586c51,0xa9753b,0x546c75][n+1];
          box(-8.95,y-.12,z+n*.94,.8,.62,.86,c);
          box(-8.94,y+.18,z+n*.94,.88,.086,.91,iron);
          box(-8.535,y-.09,z+n*.94,.03,.14,.29,cream);
        }
      }
    }
    for(const x of [-7.3,-6.42,-5.54]){
      cyl(x,.59,-10.74,.38,1.18,x===-6.42?brass:red);
      for(const y of [.06,.39,.79,1.17])cyl(x,y,-10.74,.395,.038,iron);
      cyl(x+.19,1.2,-10.69,.061,.045,steel);
    }
    for(const z of [4.7,5.36,6.02]){
      cyl(-8.98,.95,z,.26,1.8,z===4.7?red:grey);
      cyl(-8.98,1.92,z,.1,.19,brass);
      box(-8.98,2.05,z,.28,.06,.055,red);
      for(const y of [.24,1,1.71])cyl(-8.98,y,z,.28,.067,iron);
    }
    // Portable trolley on casters.
    for(const x of [-6.9,-5.99])for(const z of [-6.72,-6.25])cyl(x,.105,z,.10,.056,rubber,root,pi/2);
    box(-6.45,.625,-6.49,1.1,.88,.65,red);
    box(-6.45,1.1,-6.49,1.19,.09,.73,iron);
    for(let i=0;i<5;i++)box(-6.45,.31+i*.159,-6.15,.92,.04,.036,cream);
    // A kettle, two mugs, a hanging work coat and wood shelves on the east wall.
    box(9.12,.92,-6,1.09,.14,4.85,oak);
    for(const z of [-8,-4])for(const x of [8.69,9.49])box(x,.45,z,.11,.92,.1,iron);
    for(const z of [-6,-5.5]){
      cyl(8.84,1.09,z,.088,.2,cream);cyl(8.84,1.195,z,.072,.015,0x43291a);
      piece(root,tyre,metal,cream,8.84,1.1,z+.1,.16,.16,.16,0,pi/2);
    }
    cyl(9,1.22,-7,.22,.48,steel);cyl(9,1.47,-7,.24,.06,iron);
    for(const z of [-1,0,1]){
      box(9.55,1.67,z,.26,.89,.51,z===0?brass:0x435347);
      for(const s of [-1,1])box(9.56,1.76,z+s*.33,.24,.64,.16,z===0?brass:0x435347,root,-s*.23);
      box(9.408,1.55,z,.045,.075,.54,cream);
    }
    // Upgrade 1: cool inspection banks, each sharing one emissive material.
    for(const side of [-1,1])for(const z of [-4,0,4]){
      box(side*5.8,4.7,z,.27,.32,3,steel,studio);
      for(const k of [-1,1])box(side*5.8,5.43,z+k,.04,1.42,.04,iron,studio);
      lit(side*5.8,4.59,z,.29,.13,2.84,0xb4e5ff,studio,fixture);
    }
    // Upgrade 2: a pair of tall lockers and labelled paint cans.
    for(let i=0;i<4;i++){
      const x=4.37+.87*i;
      box(x,1.17,-11.05,.85,2.34,.88,steel,locker);
      box(x,1.2,-10.59,.77,2.15,.07,i%2?0x316b6c:0x457877,locker);
      for(let k=0;k<4;k++)box(x,1.91+.074*k,-10.54,.45,.021,.027,iron,locker);
      box(x+.25,1.07,-10.51,.039,.25,.062,cream,locker);
      box(x,1.69,-10.54,.28,.125,.022,cream,locker);
      for(let k=0;k<2;k++){
        cyl(x-.17+k*.36,2.51,-10.91,.152,.34,[red,brass,grey,cream][(i+k)%4],locker);
        cyl(x-.17+k*.36,2.69,-10.91,.155,.038,steel,locker);
      }
    }
    // Upgrade 3: two parallel runways with crossing hydraulic supports.
    const arms=[];
    const hydraulic=new T.MeshLambertMaterial({color:0xe29127});
    for(const s of [-1,1]){
      box(s*1.02,.033,0,.81,.065,10.2,iron,lift);
      box(s*1.02,0,0,.88,.17,10.15,steel,deck);
      box(s*1.02,.091,0,.84,.024,10.08,0x56605d,deck);
      box(s*1.02+s*.443,0,0,.04,.12,10.12,brass,deck);
      for(let z=-4.85;z<5;z+=.34)box(s*1.02,.104,z,.72,.012,.024,iron,deck);
      for(const z of [-2.35,2.35])for(const dir of [-1,1]){
        const arm=new T.Mesh(cube,hydraulic);
        arm.position.set(s*1.02+dir*.09,0,z);
        lift.add(arm);arms.push({arm,dir});
      }
    }
    // Upgrade 4: a reading nook and brass trophies earned in missions.
    box(7.05,.018,6.6,4,.03,5.6,0x783c2f,lounge);
    for(const s of [-1,1]){
      box(7.05,.038,6.6+s*2.51,3.65,.012,.08,brass,lounge);
      box(7.05+s*1.81,.038,6.6,.08,.012,5.09,brass,lounge);
      box(8.44,.52,6.53+s*1.58,1.46,.77,.31,0x623a2e,lounge);
    }
    box(8.91,.77,6.53,.41,1.23,3.14,0x644230,lounge,0,0,-.13);
    box(8.45,.25,6.53,1.36,.39,3,0x382821,lounge);
    for(let i=-1;i<=1;i++){
      box(8.25,.53,6.53+i*.93,1.02,.27,.89,0xa05d38,lounge);
      box(8.64,.96,6.53+i*.93,.28,.72,.9,0x985233,lounge,0,0,-.14);
    }
    for(let j=0;j<3;j++){
      const a=j*pi*2/3;cyl(6.71+.4*Math.cos(a),.3,6.6+.4*Math.sin(a),.04,.6,iron,lounge);
    }
    cyl(6.71,.61,6.6,.7,.11,oak,lounge);
    box(6.7,.7,6.58,.42,.069,.27,enamel,lounge,0,.27);
    cyl(8.6,.94,8.96,.045,1.87,brass,lounge);
    cyl(8.6,.08,8.96,.34,.12,iron,lounge);
    piece(lounge,round,glow,0xffcf82,8.6,1.86,8.96,.69,.49,.69);
    box(-6.16,1.68,-11.26,4.29,.16,.68,oak,lounge);
    const cups=[];
    for(let i=0;i<3;i++){
      const x=-7.42+i*1.23, holder=zone('Cup',lounge);
      cups.push(holder);
      box(x,1.86,-11.19,.42,.2,.41,iron,holder);
      cyl(x,2.12,-11.19,.06,.39,brass,holder);
      const finish=[0xba7549,0xc3cdd0,0xe7b450][i];
      for(let n=0;n<5;n++)cyl(x,2.21+.078*n,-11.19,.105+.033*n,.085,finish,holder);
      for(const s of [-1,1])piece(holder,tyre,metal,finish,x+s*.214,2.4,-11.19,.32,.38,.27);
    }
    const pine=new T.ConeGeometry(1,1,13),bauble=new T.SphereGeometry(1,8,6);
    const tx=-4.15,tz=-8.83;
    cyl(tx,.19,tz,.28,.38,oak);
    for(const h of [.06,.31])cyl(tx,h,tz,.29,.038,brass);
    for(let j=0;j<5;j++){
      const r=.69-j*.099;
      piece(root,pine,metal,[0x183d30,0x23543d,0x236047,0x2e694b,0x397b57][j],
        tx,.78+.29*j,tz,r,.84,r,0,j*.6);
      for(let k=0;k<10;k++){
        const a=k*.628+j*1.82,b=k%3===0?.064:.032;
        piece(root,bauble,k%3===0?metal:glow,[0xc43422,0xffd284,0xffedbe,0xe79b38][(j+k)%4],
          tx+Math.cos(a)*r*.91,.47+j*.29+.047*Math.sin(a*2),tz+Math.sin(a)*r*.91,b,b,b);
      }
    }
    lit(tx,2.37,tz,.11,.11,.11,0xffcb61);
    for(let j=0;j<5;j++){
      const a=j*2*pi/5;
      piece(root,pine,glow,0xffd767,tx-.085*Math.sin(a),2.38+.085*Math.cos(a),tz,.071,.204,.071,0,0,a);
    }
    for(const [x,z,w,c] of [[-3.76,-8.23,.38,red],[-4.29,-8.08,.29,enamel],[-4.72,-8.44,.31,brass]]){
      box(x,w*.4,z,w,w*.8,w,c);
      box(x,w*.4,z,.052,w*.81,w+.009,cream);
      box(x,w*.4,z,w+.009,w*.81,.052,cream);
    }
    for(let i=0;i<6;i++)piece(root,tyre,metal,0xb15029,-6.65,1.64,11.64-i*.044,1.16,1.45,.26);
    box(-6.65,2.16,11.61,.16,.13,.72,steel);
    cyl(6.29,.72,11.45,.154,.86,red);
    cyl(6.29,1.21,11.45,.052,.15,iron);
    cyl(6.29,.81,11.45,.157,.23,cream);
    box(6.28,1.3,11.45,.3,.054,.075,iron);
    for(const {group,g,m,list} of batches.values()){
      const mesh=new T.InstancedMesh(g,m,list.length);
      list.forEach(([matrix,tint],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,color.setHex(tint).convertSRGBToLinear());
      });
      mesh.frustumCulled=false;
      group.add(mesh);
    }
    batches.clear();
    function pose(open,height,large){
      door.position.y=open*5.16;
      beam.visible=open>.001;
      beam.scale.y=Math.max(.001,open);
      beam.position.z=12-open*3.9;
      beam.material.opacity=open*.38;
      deck.position.y=.091+height;
      for(const {arm,dir} of arms){
        arm.position.y=.084+height*.5;
        arm.rotation.x=dir*Math.asin(height/3.58);
        arm.scale.set(.135,.14,3.58);
      }
      shadow.scale.set(large?1.35:1,large?1.57:1,1);
      shadow.position.y=lift.visible ? .206 : .004;
      shadow.material.opacity=.94-height*.21;
      return lift.visible?height+.204:0;
    }
    return {root,door,studio,locker,lounge,lift,cups,pose,writeName,fixture,slab,shadow};
  };
})(window.PVO);
