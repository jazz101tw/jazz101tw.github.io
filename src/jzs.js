/* 爵士101 聲音庫
   JZS.clip：Logic Pro 錄好的整段示範（snd/*.mp3），無縫循環。
   JZS.hit ：會隨機出題的頁面用真樂器單音（snd/s/*.mp3，免費授權，出處見 snd/NOTICE.txt）。
   載不到就回傳 null，由原本的合成聲接手。 */
window.JZS=(function(){
  var src=(document.currentScript||{}).src||'',BASE=src.replace(/jzs\.js.*$/,'')+'snd/',raw={},buf={},PAD=.06;
  function get(p){return raw[p]||(raw[p]=fetch(BASE+p).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).catch(function(){delete raw[p];return null}))}
  function dec(ctx,p){if(buf[p])return Promise.resolve(buf[p]);
    return get(p).then(function(a){if(!a)return null;return new Promise(function(ok){ctx.decodeAudioData(a.slice(0),function(b){ok(buf[p]=b)},function(){ok(null)})})})}
  /* 整段示範：等最多 4 秒 */
  function clip(ctx,id){return Promise.race([dec(ctx,id+'.mp3'),new Promise(function(ok){setTimeout(function(){ok(null)},4000)})])}
  function loop(ctx,b,len,t,dest){var s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=PAD;s.loopEnd=PAD+len;s.connect(dest);s.start(t,PAD);return s}
  /* 單音 */
  var P=[42,45,48,51,54,57,60,63,66,69,72,75,78,81,84],B=[24,27,31,34,38,41,45,48,52,55,57],G=[52,55,57,59,61,64,66],R=[50,55,59,62,65,71,76,81],A=[34,38],
      BC={24:-18,27:-22,34:-17,38:8,45:-6},K={piano:1.15,bass:.8,gtr:1.3,ride:.2,hat:.13,ohat:.16,brush:.3,snare:.5,rim:.4,kick:.75,tom:.7,epiano:1.2,arco:.7,clave:.5,bell:.3,conga:.75,slap:.5,shaker:.2,swell:.4},
      T={ride:[['ride-1','ride-2'],['ride-3','ride-4'],['ride-5','ride-6']],hat:[['pedal-1','pedal-2']],ohat:[['openHat-1'],['openHat-2']],
         brush:[['snare-1','snare-2']],snare:[['snare-1','snare-2'],['snare-3','snare-4'],['snare-5','snare-6']],kick:[['kick-3','kick-4']],tom:[['tom-1'],['tom-2']],rim:[['rim-1']],clave:[['clave-1','clave-2']],bell:[['bell-1'],['bell-2']],conga:[['conga-1','conga-2']],slap:[['slap-1','slap-2']],shaker:[['shaker-2']],swell:[['swell-1']]},
      pk={},rr={},ready=false,ld=null;
  function peak(p){if(pk[p])return pk[p];var d=buf[p].getChannelData(0),m=0;for(var i=0;i<d.length;i+=2){var a=d[i]<0?-d[i]:d[i];if(a>m)m=a}return pk[p]=m||1}
  function near(a,m){return a.reduce(function(x,y){return Math.abs(y-m)<Math.abs(x-m)?y:x})}
  function files(){var f=P.map(function(n){return 's/p'+n}).concat(B.map(function(n){return 's/b'+n}),G.map(function(n){return 's/g'+n}),R.map(function(n){return 's/e'+n}),A.map(function(n){return 's/a'+n}));
    Object.keys(T).forEach(function(k){T[k].forEach(function(l){l.forEach(function(x){if(f.indexOf('s/'+x)<0)f.push('s/'+x)})})});return f.map(function(x){return x+'.mp3'})}
  function preload(){var O=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(O)load(new O(1,1,44100));else files().forEach(get)}  /* 開頁就先解碼，第一次按就是真樂器 */
  function load(ctx){if(!ld)ld=Promise.all(files().map(function(p){return dec(ctx,p)})).then(function(a){ready=a.every(Boolean);if(!ready)ld=null;return ready});return ld}
  /* 播一個音；這個樂器沒有取樣就回 false */
  function hit(ctx,out,k,t,m,d,v){if(!ready)return false;var p,rate=1,rel=.12;
    if(k==='piano'){p=near(P,m);rate=Math.pow(2,(m-p)/12);p='s/p'+p+'.mp3';rel=.18}
    else if(k==='bass'){var r=near(B,m);rate=Math.pow(2,(m-r-(BC[r]||0)/100)/12);p='s/b'+r+'.mp3';rel=.08}
    else if(k==='gtr'){p=near(G,m);rate=Math.pow(2,(m-p)/12);p='s/g'+p+'.mp3'}
    else if(k==='epiano'){p=near(R,m);rate=Math.pow(2,(m-p)/12);p='s/e'+p+'.mp3';rel=.2}
    else if(k==='arco'){p=near(A,m);rate=Math.pow(2,(m-p)/12);p='s/a'+p+'.mp3';rel=.4}
    else if(T[k]){var L=T[k],l=L[Math.min(L.length-1,Math.floor(v*L.length*.999))],i=rr[k]=((rr[k]||0)+1)%l.length;p='s/'+l[i]+'.mp3';if(k==='tom')rate=Math.pow(2,(m-43)/24);else if(k==='conga')rate=Math.pow(2,(m-60)/24);else if(k==='rim')rate=.8;d=k==='swell'?Math.max(1,d):0;if(d)rel=1}
    else return false;
    var s=ctx.createBufferSource(),g=ctx.createGain(),a=v*K[k]/peak(p);s.buffer=buf[p];s.playbackRate.value=rate;g.gain.setValueAtTime(a,t);
    if(d){g.gain.setValueAtTime(a,t+d);g.gain.exponentialRampToValueAtTime(a*.001,t+d+rel)}
    s.connect(g);out(g);s.start(t);if(d)s.stop(t+d+rel+.02);return true}
  /* 包住合成樂器：有真樂器就用，沒有就照舊 */
  function wrap(INS,getCtx,out){Object.keys(INS).forEach(function(k){var f=INS[k];INS[k]=function(t,m,d,v){if(!hit(getCtx(),out,k,t,m,d,v))f(t,m,d,v)}})}
  return {clip:clip,loop:loop,get:get,preload:preload,load:load,wrap:wrap,PAD:PAD,_buf:buf}
})();
