(()=>{
const synth=window.speechSynthesis,button=document.getElementById('speak'),stop=document.getElementById('speechStop'),select=document.getElementById('voiceChoice'),status=document.getElementById('speechStatus');
let token=0;
const editor=document.getElementById('speechText');
const API='https://eihapfawmggmnxuewazr.supabase.co';
const KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpaGFwZmF3bWdnbW54dWV3YXpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5NDc0ODksImV4cCI6MjExMDUyMzQ4OX0.YdNvd95uD4zKnlgCcy2R8bIY5eWwwsx-zB9JqTd5Pno';
const readingKey=i=>'mugen-kokoro-reading-v1:'+i;
let published={},admin=false,session=null,dirty=false;
const sharedCacheKey='mugen-kokoro-shared-readings-v1';
try{const cache=JSON.parse(localStorage.getItem(sharedCacheKey)||'{}');for(const [key,value] of Object.entries(cache)){if(Number.isInteger(Number(key))&&Number(key)>=0&&Number(key)<389&&typeof value==='string')published[key]=value;}}catch{}
function cachePublished(){try{localStorage.setItem(sharedCacheKey,JSON.stringify(published));}catch{}}
const savedStatus=document.createElement('p');savedStatus.setAttribute('aria-live','polite');
editor.insertAdjacentElement('afterend',savedStatus);
const saveButton=document.createElement('button');saveButton.type='button';saveButton.textContent='💾 読み方を全端末に保存';saveButton.hidden=true;
savedStatus.insertAdjacentElement('afterend',saveButton);
const saveNote=document.createElement('p');saveNote.textContent='管理者が保存した読み方を全端末で使います。';saveButton.insertAdjacentElement('afterend',saveNote);
const panel=document.createElement('details');
panel.innerHTML='<summary>管理者ログイン</summary><form><label>メールアドレス<input type="email" name="email" autocomplete="username" required></label><label>パスワード<input type="password" name="password" autocomplete="current-password" required></label><button type="submit">ログイン</button></form><button type="button" data-logout hidden>ログアウト</button><button type="button" data-import hidden>この端末の保存済みの読み方を一括反映</button><p data-auth role="status"></p>';
saveNote.insertAdjacentElement('afterend',panel);
const recoveryLink=document.createElement('a');recoveryLink.href='reset-password.html';recoveryLink.textContent='パスワードを忘れた方はこちら';panel.append(recoveryLink);
const authStatus=panel.querySelector('[data-auth]'),form=panel.querySelector('form'),logout=panel.querySelector('[data-logout]'),importButton=panel.querySelector('[data-import]');
editor.readOnly=true;
async function request(path,options={}){
 const response=await fetch(API+path,{...options,headers:{apikey:KEY,Authorization:'Bearer '+(session?.access_token||KEY),'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(15000)});
 const body=await response.text();let data;try{data=body?JSON.parse(body):null;}catch{data=null;}
 if(!response.ok)throw new Error('通信または権限の確認に失敗しました。');return data;
}
function loadReading(){if(Object.hasOwn(published,index))return published[index];return speechTexts[index]||'';}
function restoreReading(){editor.value=loadReading();dirty=false;savedStatus.textContent='';if(admin){try{const draft=localStorage.getItem(readingKey(index));if(draft!==null&&draft!==editor.value){editor.value=draft;dirty=true;savedStatus.textContent='この端末の下書きです。「全端末に保存」で公開できます。';}}catch{}}}
function setAdmin(value){admin=value;editor.readOnly=!admin;saveButton.hidden=!admin;logout.hidden=!session;importButton.hidden=!admin;form.hidden=admin;restoreReading();}
async function refreshReadings(){try{const rows=await request('/rest/v1/kokoro_readings?select=card_index,reading');published=Object.fromEntries(rows.map(r=>[r.card_index,r.reading]));cachePublished();if(!dirty)restoreReading();saveNote.textContent='管理者が保存した読み方を全端末で使います。';}catch{saveNote.textContent='共通の読み方を取得できません。接続を確認してページを開き直してください。';}}
async function checkAdmin(){try{const rows=await request('/rest/v1/kokoro_reading_admins?select=user_id');setAdmin(rows.length>0);authStatus.textContent=admin?'管理者としてログイン中です。':'このアカウントには編集権限がありません。';}catch{setAdmin(false);authStatus.textContent='管理者権限を確認できませんでした。';}}
form.onsubmit=async e=>{e.preventDefault();authStatus.textContent='確認しています…';try{session=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:form.elements.email.value,password:form.elements.password.value})});form.elements.password.value='';await checkAdmin();}catch{session=null;setAdmin(false);authStatus.textContent='ログインできませんでした。メールアドレスとパスワード、通信状態を確認してください。';}};
logout.onclick=async()=>{try{await request('/auth/v1/logout',{method:'POST'});}catch{}session=null;setAdmin(false);authStatus.textContent='ログアウトしました。';};
editor.addEventListener('input',()=>{if(!admin)return;cancel();dirty=true;try{localStorage.setItem(readingKey(index),editor.value);savedStatus.textContent='下書きを端末に保存しました。全端末への反映は保存ボタンを押してください。';}catch{savedStatus.textContent='下書きを保存できません。全端末への保存をお試しください。';}});
saveButton.onclick=async()=>{if(!admin)return;const card=index,reading=editor.value;if(!reading.trim()){savedStatus.textContent='読み方を入力してください。';return;}saveButton.disabled=true;try{await request('/rest/v1/kokoro_readings?on_conflict=card_index',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({card_index:card,reading,updated_at:new Date().toISOString()})});published[card]=reading;cachePublished();try{if(localStorage.getItem(readingKey(card))===reading)localStorage.removeItem(readingKey(card));}catch{}if(index===card&&editor.value===reading){dirty=false;savedStatus.textContent='✓ 全端末で使う読み方を保存しました。';}}catch{savedStatus.textContent='共通保存できませんでした。下書きは残っています。ログインと通信状態を確認してください。';}finally{saveButton.disabled=false;}};
importButton.onclick=async()=>{if(!admin)return;const rows=[];try{for(let i=0;i<speechTexts.length;i++){const reading=localStorage.getItem(readingKey(i));if(reading!==null&&reading.trim())rows.push({card_index:i,reading,updated_at:new Date().toISOString()});}if(!rows.length){authStatus.textContent='この端末に未反映の読み方はありません。';return;}if(!confirm(rows.length+'枚の下書きを全端末へ反映しますか？'))return;importButton.disabled=true;await request('/rest/v1/kokoro_readings?on_conflict=card_index',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify(rows)});for(const r of rows){published[r.card_index]=r.reading;try{localStorage.removeItem(readingKey(r.card_index));}catch{}}cachePublished();restoreReading();authStatus.textContent=rows.length+'枚の読み方を全端末に保存しました。';}catch{authStatus.textContent='一括反映できませんでした。通信とログインを確認してください。';}finally{importButton.disabled=false;}};
restoreReading();refreshReadings();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshReadings();});
setInterval(()=>{if(!document.hidden)refreshReadings();},60000);
const voicePrefsKey='mugen-kokoro-voice-preferences-v1';
let voicePrefs={};try{voicePrefs=JSON.parse(localStorage.getItem(voicePrefsKey)||'{}')||{};}catch{}
const voiceStyles=[
{id:'standard',name:'標準',rate:.9,pitch:1.08},
{id:'gentle',name:'やさしい（少し高め・ゆったり）',rate:.82,pitch:1.2},
{id:'bright',name:'明るい（高め・軽快）',rate:1.06,pitch:1.4},
{id:'calm',name:'落ち着いた（少し低め）',rate:.85,pitch:.9},
{id:'deep',name:'低め（重厚な響き）',rate:.86,pitch:.65},
{id:'slow',name:'ゆっくり（聞き取りやすく）',rate:.68,pitch:1}
];
const styleLabel=document.createElement('label');styleLabel.htmlFor='voiceStyle';styleLabel.textContent='読み上げ方を選ぶ（6種類）';
const styleSelect=document.createElement('select');styleSelect.id='voiceStyle';
for(const style of voiceStyles){const option=document.createElement('option');option.value=style.id;option.textContent=style.name;styleSelect.append(option);}
if(voiceStyles.some(s=>s.id===voicePrefs.style))styleSelect.value=voicePrefs.style;else styleSelect.value='standard';
select.insertAdjacentElement('afterend',styleLabel);styleLabel.insertAdjacentElement('afterend',styleSelect);
const voiceHelp=document.createElement('p');voiceHelp.textContent='同じ声でも、高さと速さを変えて楽しめます。声の種類や変化の幅は端末によって異なります。';
styleSelect.insertAdjacentElement('afterend',voiceHelp);
const voiceRefresh=document.createElement('button');voiceRefresh.type='button';voiceRefresh.textContent='声の一覧を更新';voiceHelp.insertAdjacentElement('afterend',voiceRefresh);
function saveVoicePrefs(){voicePrefs={voice:select.value,style:styleSelect.value};try{localStorage.setItem(voicePrefsKey,JSON.stringify(voicePrefs));}catch{}}
function voices(){if(!synth)return;const old=select.value||voicePrefs.voice;const list=synth.getVoices().filter(v=>/^ja([-_]|$)/i.test(v.lang));list.sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name,'ja'));select.replaceChildren();for(const v of list){const o=document.createElement('option');o.value=v.voiceURI;o.textContent=v.name+(v.default?'（端末の標準）':'');select.append(o)}if(list.some(v=>v.voiceURI===old))select.value=old;if(!list.length){const o=document.createElement('option');o.value='';o.textContent='端末の日本語音声';select.append(o)}}
styleSelect.onchange=()=>{cancel();saveVoicePrefs();status.textContent='読み上げ方を変更しました。「読み上げ」でお聞きください。';};
voiceRefresh.onclick=()=>{voices();status.textContent='使える日本語音声を確認しました。声の一覧から選べます。';};
function score(v){return /female|女性|kyoko|haruka|nanami|ayumi|mizuki|shiori|sayaka/i.test(v.name)&&!/otoya|\bmale\b|男性/i.test(v.name)?10:/Google.*日本語|Microsoft.*Nanami/i.test(v.name)?8:0}
function cancel(){token++;if(synth)synth.cancel();button.disabled=false;button.textContent='🔊 読み上げ';}
if(!synth||!window.SpeechSynthesisUtterance){button.disabled=true;status.textContent='このブラウザでは読み上げに対応していません。';return;}
voices();synth.addEventListener('voiceschanged',voices);select.addEventListener('pointerdown',voices);
button.onclick=()=>{cancel();const text=document.getElementById('speechText').value;if(!text||!text.trim()){status.textContent='このカードの文章を読み取れませんでした。';return;}const current=token;const utterance=new SpeechSynthesisUtterance(text);utterance.lang='ja-JP';const style=voiceStyles.find(s=>s.id===styleSelect.value)||voiceStyles[0];utterance.rate=style.rate;utterance.pitch=style.pitch;const voice=synth.getVoices().find(v=>v.voiceURI===select.value);if(voice)utterance.voice=voice;utterance.onstart=()=>{if(current!==token)return;button.textContent='🔊 読み上げ中';status.textContent='読み上げ中です。';};utterance.onend=()=>{if(current!==token)return;button.textContent='🔊 もう一度聞く';status.textContent='読み上げが終わりました。';};utterance.onerror=e=>{if(current!==token)return;button.textContent='🔊 読み上げ';status.textContent=e.error==='not-allowed'?'もう一度「読み上げ」を押してください。':'読み上げできませんでした。端末の日本語音声設定を確認してください。';};status.textContent='音声を準備しています。';synth.speak(utterance);};
stop.onclick=()=>{cancel();status.textContent='停止しました。';};select.onchange=()=>{cancel();saveVoicePrefs();status.textContent='声を変更しました。「読み上げ」でお聞きください。';};
const originalShow=show;show=function(){cancel();originalShow();restoreReading();status.textContent='声と6種類の読み上げ方を組み合わせて選べます。';};restoreReading();window.addEventListener('pagehide',cancel);
})();
