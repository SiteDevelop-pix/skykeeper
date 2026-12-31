// Firestore only pairs two accounts. Gameplay never goes through the database.
(function (PVO) {
  'use strict';
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = () => Array.from(crypto.getRandomValues(new Uint8Array(7)), n => alphabet[n % 32]).join('');
  const blocked = 'Не удалось соединиться напрямую. Проверьте сеть или попробуйте другую сеть.';
  const unavailable = 'Проверь код и пароль. Возможно, комната уже занята.';
  async function derive(password,salt){
    if(!password)return '';
    if(!crypto.subtle)throw 'Для пароля нужен HTTPS или localhost.';
    const enc=new TextEncoder();
    const input=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('skykeeper/'+salt),iterations:600000,hash:'SHA-256'},input,256);
    return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('');
  }
  class CoopLink {
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.closed = false;
      this.lastSeen = performance.now();
    }
    timeout(ms, message) {
      clearTimeout(this.limit);
      this.limit = setTimeout(() => this.fail(message), ms);
    }
    fail(reason) {
      if (this.closed) return;
      const message = typeof reason === 'string' ? reason :
        reason?.code === 'permission-denied' ? (this.host ? 'Firebase не разрешил создать комнату.' : unavailable) :
        'Нет связи с комнатой. Проверьте подключение и повторите.';
      this.callbacks.error(message);
    }
    async privacy(listed,password){
      if(!this.host||this.pc||this.closed)return;
      const lock=await derive(password,this.code);
      if(this.closed||this.pc)return;
      const batch=firebase.firestore().batch();
      batch.update(this.ref,{lock});
      if(listed)batch.set(this.directory,{name:this.name,owner:this.owner,created:this.created,locked:!!lock});
      else batch.delete(this.directory);
      await batch.commit();
    }
    async open(invite,password,name,listed) {
      this.host = !invite;
      const user = window.firebase?.auth?.().currentUser;
      if (!user) return this.fail('Сначала войдите в игру, можно как гость.');
      if (!window.RTCPeerConnection) return this.fail('В этом браузере недоступен WebRTC.');
      const db = firebase.firestore();
      this.code = invite || code();
      this.name=name;this.owner=user.uid;
      this.directory=db.collection('coopDirectory').doc(this.code);
      const ref = this.ref = db.collection('coopRooms').doc(this.code);
      this.timeout(18000, 'Нет ответа от Firebase. Попробуйте ещё раз.');
      try {
        if (this.host) {
          const lock=await derive(password,this.code);
          if(this.closed)return;
          const batch=db.batch(), created=firebase.firestore.FieldValue.serverTimestamp();
          batch.set(ref,{host:user.uid,guest:'',created,offer:'',answer:'',lock,proof:''});
          if(listed)batch.set(this.directory,{name,created,owner:user.uid,locked:!!lock});
          await batch.commit();
        } else {
          const proof=await derive(password,this.code);
          if(this.closed)return;
          await ref.update({guest:user.uid,proof});
        }
        this.joined = true;
        if (this.closed) return this.remove();
        this.callbacks.room(this.code);
        this.timeout(595000, 'Срок кода истёк. Создайте новую комнату.');
        this.unsubscribe = ref.onSnapshot(snap => {
          if (this.closed || this.online || snap.metadata.hasPendingWrites) return;
          const room = snap.data();
          if (!room) return this.fail('Комната закрыта.');
          this.created=room.created;
          if (room.guest && this.host && !this.pc) this.directory.delete().catch(()=>{});
          if (room.guest) this.pair(room).catch(e => this.fail(e));
        },e => this.fail(e));
      } catch (e) { this.fail(e); }
    }
    async pair(room) {
      if (!this.pc) {
        this.timeout(25000,blocked);
        this.callbacks.pairing();
        const pc = this.pc = new RTCPeerConnection({
          iceServers:PVO.coopIceServers || [{urls:'stun:stun.l.google.com:19302'}]
        });
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed') this.fail(this.online ? 'Связь потеряна.' : blocked);
        };
        // Negotiated channels have the same IDs on both ends.
        this.events = pc.createDataChannel('events',{negotiated:true,id:0});
        this.frames = pc.createDataChannel('frames',{negotiated:true,id:1,ordered:false,maxRetransmits:0});
        for (const ch of [this.events,this.frames]) {
          ch.onclose = () => this.fail('Напарник отключился.');
          ch.onopen = () => {
            if (this.closed || this.online || this.events.readyState!=='open' || this.frames.readyState!=='open') return;
            this.online = true;
            this.unsubscribe?.();
            clearTimeout(this.limit);
            this.lastSeen = performance.now();
            this.pulse = setInterval(() => {
              if (performance.now()-this.lastSeen>16000) return this.fail('Соединение прервано.');
              this.send(['ping',performance.now()]);
            },1500);
            this.callbacks.connected();
          };
          ch.onmessage = e => {
            if (this.closed || typeof e.data!=='string' || e.data.length>65536) return;
            let msg;
            try { msg=JSON.parse(e.data); } catch { return; }
            if (!Array.isArray(msg)) return;
            this.lastSeen=performance.now();
            if (msg[0]==='ping') return this.send(['pong',msg[1]]);
            if (msg[0]==='pong') { this.ping=Math.round(this.lastSeen-msg[1]); return; }
            if (msg[0]==='hello' && this.host) this.remove();
            this.callbacks.message(...msg);
          };
        }
        if (this.host) return this.describe('offer');
      }
      if (this.remote) return;
      const type=this.host?'answer':'offer';
      if (!room[type]) return;
      this.remote=true;
      await this.pc.setRemoteDescription({type,sdp:room[type]});
      if (!this.host && !this.closed) await this.describe('answer');
    }
    async describe(type) {
      const pc=this.pc;
      await pc.setLocalDescription(type==='offer' ? await pc.createOffer() : await pc.createAnswer());
      // Batch ICE candidates into one write per side.
      if (pc.iceGatheringState!=='complete') await new Promise(done => {
        const timer=setTimeout(done,3500);
        pc.onicegatheringstatechange=()=>{
          if (pc.iceGatheringState==='complete') { clearTimeout(timer); done(); }
        };
      });
      if (!this.closed) await this.ref.update({[type]:pc.localDescription.sdp});
    }
    send(msg,fast=false) {
      const channel=fast?this.frames:this.events;
      if (channel?.readyState!=='open' || (fast && channel.bufferedAmount>32768)) return;
      if (channel.bufferedAmount>262144) return this.fail('Соединение перегружено.');
      try { channel.send(JSON.stringify(msg)); } catch { this.fail('Соединение прервано.'); }
    }
    remove() {
      if (this.joined) {
        this.joined=false;
        if(this.host)this.directory.delete().catch(()=>{});
        this.ref.delete().catch(()=>{ /* Expiry still blocks stale joins. */ });
      }
    }
    close() {
      if (this.closed) return;
      this.closed=true;
      this.unsubscribe?.();
      clearTimeout(this.limit);
      clearInterval(this.pulse);
      if (!this.online || this.host) this.remove();
      this.pc?.close();
    }
  }
  PVO.CoopLink=CoopLink;
})(window.PVO);
