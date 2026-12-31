(function(P){
  'use strict';
  const $=id=>document.getElementById('mp-'+id);
  const make=(tag,txt)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e;};
  const list=$('choices');
  const formatted=n=>n.toLocaleString('ru-RU');
  let chosen,weapon,change;
  const previews=new Map();
  function image(id,paint,draw){
    const key=id+'-'+paint;
    if(previews.has(key))return previews.get(key);
    const node=make('canvas');node.width=224;node.height=104;
    const ctx=node.getContext('2d');ctx.scale(2,2);
    const path=(data,color)=>{ctx.fillStyle=color;ctx.fill(new Path2D(data));};
    const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    const dot=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
    draw(ctx,path,box,dot);
    if(previews.size>=32)previews.delete(previews.keys().next().value);
    previews.set(key,node);return node;
  }
  function ammoImage(item){
    return image(item.id||item.stockKey,'ammo',(c,path,box)=>{
      const rocket=!!item.stockKey;
      const brass=c.createLinearGradient(0,18,0,34);
      for(const [t,col] of [[0,'#64452a'],[.22,'#ffe0a0'],[.38,'#d8ad64'],[.76,'#967140'],[1,'#453323']])brass.addColorStop(t,col);
      const steel=c.createLinearGradient(0,20,0,32);steel.addColorStop(0,'#d9e4de');steel.addColorStop(1,'#485859');
      if(rocket){
        path('M14 23L4 12H18L31 23H69L66 17H78L84 23V30L78 36H66L69 30H31L18 41H4L14 30Z','#838e78');
        path('M9 20H86L107 26L86 32H9Z',steel);box(78,20,4,12,'#dcb056');return;
      }
      const scale=item.caliber.startsWith('12')?1:item.caliber.startsWith('7')?.85:.73;
      c.translate(56,26);c.scale(scale,scale);c.translate(-56,-26);
      path('M64 21H83Q94 21 106 26Q94 31 83 31H64Z',item.tracer?item.iconColor:'#bf7751');
      path('M7 18H56L65 21H74V31H65L56 34H7Z',brass);
      box(9,18,2,16,'#332716');box(13,18,1,16,'#efc782');box(65,21,1,10,'#826037');box(74,22,13,1,'#ffd8a8');
      if(item.tracer)box(79,21,3,10,'#f4e5ce');
    });
  }
  function supplies(){
    if(P.isDriveOnlyVehicle())return [];
    return (P.isZRKSelected()?[P.getRocketSystem()]:P.getAmmunitionForSelectedWeapon()).map(item=>{
      const free=item.stockKey?item.freeMissionRockets:P.missionBonus(item.id);
      const count=(item.stockKey?P.profile[item.stockKey]||0:P.profile.ammoStock[item.id]||0)+free;
      return {item,id:item.id||item.stockKey,name:item.stockKey?P.t(item.nameKey):item.caliber,free,count};
    });
  }
  function sync(reset=false){
    const vehicle=P.VEHICLES.find(v=>v.id===P.profile.selectedVehicle);
    const current=vehicle.id+':'+P.getSelectedWeaponId();
    const options=supplies().filter(v=>v.count>0);
    if(reset||current!==weapon||!options.some(v=>v.id===chosen?.id))
      chosen=options.find(v=>v.id===P.profile.selectedAmmoType)||options[0];
    else chosen=options.find(v=>v.id===chosen.id);
    weapon=current;
    $('vehicle-name').textContent='Боезапас';
    $('supply').textContent=chosen?chosen.name+'  ·  '+formatted(chosen.count):P.isDriveOnlyVehicle()?'Без вооружения':'Нет боезапаса';
    $('gear').hidden=P.isDriveOnlyVehicle();
  }
  function select(key){
    const visible=list.scrollTop;
    chosen=supplies().find(v=>v.id===key&&v.count>0);
    sync();change();render(visible);
  }
  function render(scroll){
    list.replaceChildren();list.dataset.type='rounds';
    $('heading').textContent=P.shop.vehicleName(P.VEHICLES.find(v=>v.id===P.profile.selectedVehicle));
    let selected,total=0;
    function row(id,title,sub,picture,active,disabled=false){
      const btn=make('button'),text=make('span');
      btn.dataset.value=id;btn.setAttribute('aria-pressed',String(active));btn.disabled=disabled;
      text.append(make('strong',title),make('small',sub));
      btn.append(picture,text);
      if(active){const check=make('i');P.coopBay.icon(check,'check');btn.append(check);selected=btn;}
      btn.onclick=()=>{if(!active)select(id);};
      if(!disabled)total++;
      list.append(btn);
    }
    {
      const items=supplies().sort((a,b)=>Number(b.count>0)-Number(a.count>0));
      for(const r of items){
        const info=r.count?formatted(r.count)+' шт.'+(r.item.tracer?'  ·  трассирующие':''):'Нет в запасе';
        row(r.id,r.name,info,ammoImage(r.item),r.id===chosen?.id,r.count<=0);
      }
    }
    $('count').textContent=total;
    $('note').textContent=chosen?.free?'В запас включено '+chosen.free+' шт. на эту смену.':'';
    if(scroll!==undefined){list.scrollTop=scroll;selected?.focus({preventScroll:true});}
    else if(selected)list.scrollTop=selected.offsetTop-list.offsetTop;
  }
  P.coopOutfit={sync,render,bind(fn){change=fn;},
    get available(){return !!chosen||P.isDriveOnlyVehicle();},
    get ammo(){return chosen?.item.id;}
  };
})(window.PVO);
