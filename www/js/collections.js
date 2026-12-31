window.PVO = window.PVO || {};
(function (PVO) {
  'use strict';

  // Six ordered drops per edition. Shared weights are also the source for the odds shown in the UI.
  const weights=[36,26,18,12,6,2];
  const additions=[], kits=new Map(), paints=[];
  const names=(ru,ua,en)=>({ru,ua,en});
  const local=value=>value[PVO.profile.settings.language] || value.ru;
  function edition(id,title,price,theme,mark,style,word,variants,palette,slot) {
    const hues=theme.split(' ').map(hex=>'#'+hex);
    const set={id,price,hues,mark,style,slot,get name(){return local(title);}};
    set.skins=variants.split('|').map((name,index)=>{
      const ink=palette.split(' ')[index];
      const item={
        id:'series-'+id+'-'+index, index, name, word, style, slot, setId:id,
        base:'#'+ink, accent:hues[0], dark:hues[2], mid:hues[1],
        category:slot?'kit':'cases',get pattern(){return set.name;}
      };
      if(slot) kits.set(item.id,item);
      else paints.push(item);
      return item;
    });
    additions.push(set);
  }

  edition('signal',names('Сигнал','Сигнал','Signal'),2400,'d2fa68 627b2d 17291f','///','signal','SIGNAL',
    'Lime|Pulse|Echo|Wild FM|Volt|Distortion','557954 287f7b 644f8a 157aab db742b 89c82e');
  edition('scarlet',names('Красная линия','Червона лінія','Redline'),3600,'ff6258 a12d31 280e1b','R','race','REDLINE',
    'Start|Apex|Nitro|Overdrive|Pit Boss|Finish','8d2524 b4203b ef4822 ee3638 d9002b ff1030');
  edition('arcade',names('Аркада','Аркада','Arcade'),5200,'bb94ff 6f45ca 211246','8','pixel','1UP',
    'Replay|Glitch|Bit Jam|High Score|Boss Fight|Game Over','5444ab 1395af b73184 5a56ff 14c99d c248ff');
  edition('gum',names('Bubblegum','Bubblegum','Bubblegum'),7500,'ff9acd db3877 68173a','♥','gum','BUBBLEGUM',
    'Peach Pop|Soda Mint|Sugar Rush|Blueberry|Pink Bomb|Cherry Kiss','ff8e78 45d5cc f868c1 a583fb ff3492 ff143f');
  edition('drift',names('Ночной дрифт','Нічний дрифт','Night Drift'),10500,'76f7f6 395699 141733','D','drift','MIDNIGHT',
    'Sideways|City Lights|Red Zone|Turbo|Night Run|Zero Shift','3387c7 9c4cee cb1744 28aba7 f445a9 5246f2');
  edition('tide',names('Прилив','Приплив','High Tide'),14500,'7ce7f8 237b99 072741','≈','ocean','TIDAL',
    'Reef|Pacific|Surge|White Crest|Undertow|Tsunami','246a88 0980a2 164b98 40b6be 313598 0da9d7');

  edition('botany',names('Цветение','Цвітіння','Bloom'),1900,'e5bc86 729453 293b24','✿','flowers','',
    'Poppy|Lavender|Sunflower|Cotton|Peony|Sakura','e74737 b699ee f9be30 f2efde f86b9d ffa6cb','front');
  edition('cover',names('Полевые сети','Польові сітки','Field Nets'),4200,'ccc8a6 697b5a 28372d','#','fringe','',
    'Dune|Highland|Reed|Snowfall|Cinder|Violet Fog','c8ac78 62975d 959c46 d3e2ff cd562b 9867d6','sides');
  edition('cargo',names('Экспедиция','Експедиція','Expedition'),8500,'ffc58b b16e40 4a2723','+','bags','',
    'Khaki|Coast|Dust|Rescue|Alpine|Safari','657448 317795 c49767 de532a e4e8f0 ffbe36','sides');
  edition('rally',names('Ралли','Ралі','Rally'),18000,'ffe077 c68b1f 32231d','★','lights','',
    'Amber Twin|Polar Duo|Lemon Trio|Crimson Trio|Azure Quad|Star Quad','ffb743 c9ebff e7fe7c ff423c 54c9ff fff0c5','front');

  edition('velvet',names('Бархат','Оксамит','Velvet'),24500,'ef96fe 863076 2e0f31','V','velvet','VELVET',
    'Rosé|Silk|Cosmos|Violet|Mirage|Royal Bloom','c34276 dc6162 644697 9431ba b839cf e43f84');
  edition('kintsugi',names('Кинцуги','Кінцуґі','Kintsugi'),39000,'ffd382 97682f 241e1b','K','shard','KINTSUGI',
    'Clay|Basalt|Jade|Lapis|Garnet|Black Pearl','92583c 586070 146357 184ca7 952f4c 352f46');
  edition('dragon',names('Огненный змей','Вогняний змій','Fire Serpent'),65000,'ffb958 9c2e20 2f0d18','S','serpent','DRAGON',
    'Scales|Shen|Inferno|Jade Fang|Blood Moon|Imperial','d54326 404cb0 fd6817 159375 c31730 8e1446');
  edition('nova',names('Сверхновая','Наднова','Supernova'),110000,'8befff 6640bd 0c0c32','✦','space','SUPERNOVA',
    'Vega|Orion|Andromeda|Quasar|Pulsar X|Event Horizon','3669cd ab41bc 5553ee 15babc d2317c 812cff');
  edition('regalia',names('Королевская серия','Королівська серія','Regalia'),200000,'ffe5a1 b79043 211a27','♛','crown','REGALIA',
    'Sapphire|Emerald|Ruby|Amethyst|Diamond|Black Gold','153689 11705b 9a1834 613297 72aac6 171628');

  // Canvas coordinates stay in a 512-square design space, including the small inventory chips.
  function draw(canvas,item,size) {
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');
    ctx.scale(size/512,size/512);
    const {base,accent,dark,mid,index:i,style}=item;
    let seed=721+i*119;
    const rng=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const gradient=(...colors)=>{
      const g=ctx.createLinearGradient(0,0,408,512);
      colors.forEach((c,j)=>g.addColorStop(j/(colors.length-1),c));
      return g;
    };
    function path(d,fill,stroke,w=3) {
      const p=new Path2D(d);
      if(fill){ctx.fillStyle=fill;ctx.fill(p);}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke(p);}
    }
    function circle(x,y,r,c) {
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
    const foil=gradient('#a96926','#fff2b8','#deb04d','#fff9d5','#c08b3b','#ffef9f');
    const contrast=['#fff3bd','#baffe6','#ffd898','#fffbde','#ebfcff','#ffffef'][i];
    if(item.slot) {
      rect(0,0,512,512,gradient(mid,dark,'#0b1018'));
      if(style==='flowers') {
        for(let j=0;j<45;j++) {
          const x=56+rng()*400,y=115+rng()*230;
          path('M256 435 Q'+x+' 315 '+x+' '+y,null,j%2?'#72964b':'#47562e',11);
          for(let k=0;k<5;k++) circle(x+18*Math.cos(k*1.257),y+18*Math.sin(k*1.257),15,base);
          circle(x,y,9,'#ffdc72');
        }
      } else if(style==='bags') {
        for(const x of [64,264]) {
          rect(x,122,184,245,base);rect(x+5,192,174,14,'#20262d88');
          for(const dx of [32,125]) {
            rect(x+dx,122,25,245,'#252c34');rect(x+dx-6,178,37,32,'#eee3b5');
            rect(x+dx+2,185,21,16,'#31363b');
          }
          rect(x+58,100,68,16,'#111820');
        }
      } else if(style==='lights') {
        const n=2+Math.floor(i/2), d=392/n;
        rect(48,295,416,30,'#788287');
        for(let k=0;k<n;k++) {
          const x=60+d*(k+.5);
          circle(x,238,d*.46,'#171a21');circle(x,238,d*.37,base);
          circle(x,238,d*.24,'#fffce7');
        }
      } else {
        for(let j=0;j<7;j++) for(let k=0;k<9;k++) {
          const x=43+k*51,y=120+j*43+Math.sin(k)*10;
          path('M'+x+' '+y+'l26 -24 26 24-26 27Z',rng()<.2?mid:base,dark,6);
        }
      }
      return;
    }
    rect(0,0,512,512,gradient(dark,base,dark,base));
    if (style==='gum') {
      rect(0,0,512,512,gradient('#ffbddf',base,'#f4195d',base));
      for(let n=0;n<70;n++) {
        const x=rng()*512,y=rng()*512,r=7+rng()*48;
        circle(x,y,r,n%3===0?'#fff0eb99':base+'cc');
        circle(x-r*.33,y-r*.39,r*.19,'#fff7');
      }
      for(const x of [92,374]) {
        ctx.save();ctx.translate(x,x===92?118:381);ctx.rotate(-.21);
        path('M0 50C-113-16-35-80 0-34C42-86 101-15 0 50','#e90036','#fff1e7',9);
        ctx.restore();
      }
    } else if (style==='race'||style==='signal') {
      ctx.save();ctx.translate(256,256);ctx.rotate(-.52-i*.047);
      for(let n=-8;n<8;n++) rect(n*62,-450,4+rng()*34,900,n%3?base:dark);
      for(let y=-5;y<6;y++) for(let x=0;x<4;x++) if((x+y)%2===0) rect(-218+38*x,y*38,38,38,contrast);
      for(let n=0;n<4;n++) rect(96+n*19,-400,9,810,accent);
      ctx.restore();
      if(style==='signal') {
        let d='M0 130';
        for(let x=0;x<=512;x+=8) d+='L'+x+' '+(130-Math.sin(x*.053)*rng()*126);
        path(d,null,accent,8);
      } else {
        ctx.font='italic 1000 300px Arial';ctx.fillStyle='#ffffff65';ctx.fillText(String(12+13*i),48,434);
      }
    } else if (style==='pixel') {
      for(let n=0;n<280;n++) {
        const x=Math.floor(rng()*32)*16,y=Math.floor(rng()*32)*16;
        rect(x,y,16*(1+n%4),16,[accent,base,dark,'#fff5'][n%4]);
      }
      for(const x of [78,370]) for(let k=0;k<6;k++) {
        const bits=[33,18,63,45,63,18][k];
        for(let j=0;j<6;j++) if (bits & (1<<j)) rect(x+16*j,80+16*k,16,16,'#efffb5');
      }
    } else if (style==='drift') {
      circle(256,182,158,gradient('#ffdb60','#ff206e',base));
      for(let j=0;j<13;j++) rect(70,133+j*17,372,1+j*.83,dark);
      for(let j=0;j<40;j++) {
        const h=35+rng()*175;rect(j*14,318-h,16,h,dark);
        for(let k=30;k<h;k+=15) if(rng()<.48) rect(j*14+4,318-k,5,4,accent);
      }
      for(let x=-8;x<=8;x++) path('M256 300L'+(256+x*113)+' 512',null,accent,2);
      for(let j=0;j<8;j++) rect(0,316+3.5*j*j,512,2,accent);
    } else if (style==='ocean'||style==='serpent') {
      for (let y=-1;y<10;y++) for(let x=-1;x<7;x++) {
        const u=x*96+(y%2)*48,v=y*58;
        for(let r=56;r>0;r-=8) circle(u,v,r,r%16?base:style==='serpent'?foil:accent);
      }
      if(style==='serpent') {
        const d='M-12 110C173-142 230 433 355 93S504 515 126 357S106 523 3 437';
        path(d,null,dark,57);path(d,null,foil,44);path(d,null,base,23);
        path('M305 85L359 12 368 66 427 34 385 145 340 163Z',foil,dark,6);
        circle(354,111,9,'#c41020');
      }
    } else if (style==='velvet'||style==='crown') {
      ctx.translate(256,256);
      for(let n=0;n<20;n++) {
        ctx.rotate(Math.PI/10);
        path('M0 0Q-91-185 0-349Q91-185 0 0Z',n%2?base:dark,foil,4);
        path('M0-138Q-41-221 0-296Q41-221 0-138Z',n%3?foil:accent,dark,3);
      }
      ctx.translate(-256,-256);
      if(style==='crown') {
        path('M146 80L213 135 256 49 304 135 369 80 340 187H172Z',foil,dark,7);
        for(const x of [148,256,367]) circle(x,x===256?47:78,12,'#fff3bf');
        path('M216 372 256 336 296 372 256 439Z',base,foil,9);
      }
    } else if(style==='shard') {
      for(let n=0;n<30;n++) {
        const x=rng()*512,y=rng()*512;
        path('M'+x+' '+y+'l-69 -138 146 35 53 83-77 94Z',n%3?base:dark,foil,6);
      }
    } else {
      for(let n=0;n<25;n++) {
        const x=rng()*512,y=rng()*512,r=50+rng()*198;
        const halo=ctx.createRadialGradient(x,y,0,x,y,r);
        halo.addColorStop(0,(n%3===0?accent:base)+'77');halo.addColorStop(1,dark+'00');
        circle(x,y,r,halo);
      }
      for(let n=0;n<280;n++) circle(rng()*512,rng()*512,.6+rng()*2.2,'#fff9');
      ctx.save();ctx.translate(252,191);ctx.rotate(-.4);
      circle(0,0,130,gradient(base,dark));ctx.strokeStyle=accent;ctx.lineWidth=8;
      ctx.beginPath();ctx.ellipse(0,0,240,44,0,0,Math.PI);ctx.stroke();ctx.restore();
    }
    const luxury=['velvet','shard','serpent','crown'].includes(style);
    ctx.save();ctx.translate(256,256);ctx.rotate(style==='crown'?0:-.15);
    ctx.textAlign='center'; ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.font=(luxury?'900 96px Georgia':'italic 1000 106px Arial Black, Arial, sans-serif');
    ctx.scale(Math.min(1.3,441/Math.max(1,ctx.measureText(item.word).width)),1);
    ctx.lineWidth=23;ctx.strokeStyle=style==='gum'?'#b50c42':dark;
    ctx.strokeText(item.word,0,9);ctx.strokeStyle=contrast;ctx.lineWidth=13;ctx.strokeText(item.word,0,0);
    ctx.fillStyle=style==='gum'?'#f50e42':luxury?foil:base;
    ctx.fillText(item.word,0,0);
    ctx.restore();
    ctx.save();ctx.translate(256,346);
    ctx.font='900 29px Arial';ctx.textAlign='center';ctx.fillStyle=dark;
    const tag=item.name.toUpperCase(),w=ctx.measureText(tag).width+38;
    ctx.fillRect(-w/2,-27,w,41);ctx.fillStyle=luxury?foil:contrast;ctx.fillText(tag,0,4);
    ctx.restore();
  }
  PVO.collections={weights,additions,kits,paints,draw};
})(window.PVO);
