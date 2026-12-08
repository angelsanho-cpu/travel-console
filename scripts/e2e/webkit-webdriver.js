/* WebKit 실제 엔진 확인. 준비: apt-get install -y webkit2gtk-driver xvfb fonts-noto-cjk
   Xvfb :99 &  DISPLAY=:99 TZ=Asia/Seoul WebKitWebDriver --port=4444 &  (8766 정적 서버도 켜 둘 것)
   맞춤도는 작심삼공일 레포(chores/)로 옮겼습니다. */
const W='http://127.0.0.1:4444';
const j=async(m,u,b)=>{const r=await fetch(W+u,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined});return (await r.json()).value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const s=await j('POST','/session',{capabilities:{alwaysMatch:{browserName:'MiniBrowser','webkitgtk:browserOptions':{binary:'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',args:['--automation']}}}});
 const id=s.sessionId;const S='/session/'+id;const ex=(script,args=[])=>j('POST',S+'/execute/sync',{script,args});
 await j('POST',S+'/window/rect',{width:390,height:844});
 const res={ua:s.capabilities&&s.capabilities.browserVersion};
 const hook="window.__e=[];addEventListener('error',e=>__e.push(String(e.message)));addEventListener('unhandledrejection',e=>__e.push('rej:'+e.reason));";
 // 여행 콘솔
 await j('POST',S+'/url',{url:'http://127.0.0.1:8766/index.html#disrupt'});await sleep(2500);await ex(hook);
 res.tc=await ex(`const f=document.getElementById('compFrom'),t=document.getElementById('compTo'),h=document.getElementById('compHrs');
  f.value='CDG';f.dispatchEvent(new Event('change',{bubbles:true}));t.value='ICN';t.dispatchEvent(new Event('change',{bubbles:true}));h.value='5';h.dispatchEvent(new Event('change',{bubbles:true}));
  return {ver:window.PJTC&&PJTC.version,v600:document.getElementById('compOut').textContent.includes('600'),iw:innerWidth,ov:document.documentElement.scrollWidth-innerWidth}`);
 await sleep(300);res.tcErr=await ex('return __e');
 for(const tab of ['home','plan','money','disrupt']){await ex(`location.hash='${tab}'`);await sleep(400);res['tc_'+tab]=await ex('return document.documentElement.scrollWidth-innerWidth');}
 res.tcErr=await ex('return __e');
 await j('DELETE',S);console.log(JSON.stringify(res,null,1));
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
