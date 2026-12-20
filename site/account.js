// Older cancer-specific quiz links now open an empty search.
if(location.hash&&!['#save','#resume'].includes(location.hash))location.replace('../find-trials/')
const $=s=>document.querySelector(s),main=$('#screen')
let reading=[],libraryOnly=false,bookmark=null
function btn(t,fn,c=''){return '<button class="'+c+'" onclick="'+fn+'">'+t+'</button>'}
function safeText(value){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
const embedding=location.hash==='#save'&&parent!==window
async function readBookmarks(){
 const name=vaultName+'.reading'
 return localStorage.getItem(name)?JSON.parse(await readVault(name)):[]
}
async function addBookmark(existing){
 const name=vaultName+'.reading'
 if(existing)await readVault(vaultName)
 const items=await readBookmarks()
 if(!items.some(t=>t.id===bookmark.id))items.push(bookmark)
 if(!existing)await seal(vaultName,'reading')
 await seal(name,JSON.stringify(items))
 localStorage.setItem('tw.active',vaultName)
 parent.postMessage('bookmarked',location.origin)
}
async function removeBookmark(index){
 const next=reading.filter((_,i)=>i!==index)
 try{await seal(vaultName+'.reading',JSON.stringify(next));reading=next;draw(false)}
 catch{$('#toast').textContent='Could not update this list. Please try again.'}
}
function publicSaved(){
 if(!reading.length)return ''
 return '<h2>From the public guides</h2>'+reading.map((t,i)=>
   '<article class="study publicSaved"><h3>'+safeText(window.studyBrief?.title(t)||t.name)+'</h3><p>'+safeText(t.id)+' · '+safeText(t.cancer)+'</p><a class="source" href="'+safeText(t.citationURL.replace('https://trialwise.com.au/','../'))+'">View study and sites →</a> '+btn('Remove','removeBookmark('+i+')','plain')+'</article>'
 ).join('')
}
function library(){
 return '<div class="reading"><div class="between"><h1>Saved studies ('+reading.length+')</h1>'+btn('Sign out','signOut()','plain')+'</div><p>Saved in this browser. Check current availability with the study team.</p>'+(reading.length ? publicSaved()+
   '<section class="visit-plan"><h2>Prepare for your appointment</h2><ul><li>Is my hospital taking people for this study?</li><li>Which reports should I bring?</li><li>How often would I travel and what would I pay?</li></ul>'+
   btn('Print my list and questions','window.print()','resume')+'<p>Keep printed copies private.</p></section>' : '<p>No studies saved yet. Choose Save study on a listing to return to it here.</p>')+'<a class="resume" href="../find-trials/">Find trials →</a></div>'
}
if(embedding){
 document.body.classList.add('embedded')
 addEventListener('message',async e=>{
   if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='bookmark'||bookmark)return
   try{
    const records=await (await fetch('../study-index.json')).json()
    const item=records.studies.find(t=>t.id===e.data.id)
    if(!item)throw Error()
    const {id,name,cancer,citationURL}=item
    bookmark={id,name,cancer,citationURL};draw()
   }catch{main.textContent='Unable to load this study. Close and try again.'}
 })
}

const originalVault='tw.account.v1',enc=new TextEncoder()
let vaultName=originalVault
function accounts(){
 const list=[]
 if(localStorage.getItem(originalVault))list.push(originalVault)
 for(let i=2;localStorage.getItem(originalVault+'-'+i);i++)list.push(originalVault+'-'+i)
 return list
}
function accountPicker(){
 if(!locked)return ''
 const list=accounts()
 return list.length<2?'':'<label>Account on this browser<select id="accounts" onchange="vaultName=this.value;draw()">'+list.map((name,i)=>'<option value="'+name+'" '+(vaultName===name?'selected':'')+'>Account '+(i+1)+'</option>').join('')+'</select></label>'
}
try{const last=localStorage.getItem('tw.active');if(accounts().includes(last))vaultName=last}catch{}
let vaultKey, vaultSalt, pending=Promise.resolve(),locked=false
try{locked=!!localStorage.getItem(vaultName)}catch{}
async function derive(secret,salt){
 const material=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(name,text){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(name)},vaultKey,enc.encode(text))
 localStorage.setItem(name,JSON.stringify({salt:[...vaultSalt],iv:[...iv],data:[...new Uint8Array(bytes)]}))
}
async function readVault(name){
 const item=JSON.parse(localStorage.getItem(name))
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(item.iv),additionalData:enc.encode(name)},vaultKey,new Uint8Array(item.data)))
}
function account(){
 const login=locked
 if(embedding&&!bookmark)return '<p>Loading study…</p>'
 if(!login&&!embedding)return '<div class="access"><div class="quiz account"><h1>Saved studies</h1><p>No studies saved in this browser. If you saved a study before, try the browser and device you used.</p><a class="resume" href="../find-trials/">Find trials →</a></div></div>'
 return `<div class="access"><form class="quiz account" onsubmit="unlock(event)" autocomplete="off">
 <h1>${embedding?'Save study':login?'Welcome back':'Save your progress'}</h1>
 ${embedding?'<p>'+safeText(window.studyBrief?.title(bookmark)||bookmark.name)+'</p>':''}
 <p>${login?'Enter the password you created in this browser.':'Create a password to save on this browser only. Clearing browser data removes your list. There’s no password recovery.'}</p>
 ${accountPicker()}
 <label for="secret">${login?'Password':'Create password'}</label>
 <div class="secret"><input id="secret" name="secret" type="password" required maxlength="180" autocomplete="${login?'current-password':'new-password'}" placeholder="${login?'Enter your password':'At least 12 characters'}"><button type="button" class="reveal" onclick="reveal(this)">Show</button></div>
 ${login?'':'<label>Confirm password<input name="repeat" type="password" required autocomplete="new-password"></label>'}
 <p role="alert" id="problem"></p>
 <button type="submit">${embedding?'Save study':login?'Sign in':'Create account & save'} →</button>
 ${embedding?'':'<a href="../find-trials/">Find trials without signing in</a>'}
 </form></div>`
}
function reveal(b){
 const input=b.form.elements.secret
 input.type=input.type==='password'?'text':'password'
 b.textContent=input.type==='password'?'Show':'Hide'
}
async function unlock(event){
 event.preventDefault()
 const form=event.target,secret=form.elements.secret.value,problem=$('#problem'),button=form.querySelector('[type=submit]')

 if(!locked&&secret.length<12){problem.textContent='Use 12 or more characters to save your account.';return}
 if(!locked&&secret!==form.elements.repeat.value){problem.textContent='The passwords don’t match. Please try again.';return}
 if(!crypto.subtle){problem.textContent='Open this page over HTTPS to save securely.';return}
 button.disabled=true;form.querySelectorAll('select,button,input').forEach(el=>el.disabled=true)
 try{
 const existing=localStorage.getItem(vaultName)
 if(!!existing!==locked)throw Error('changed')
 vaultSalt=existing?new Uint8Array(JSON.parse(existing).salt):crypto.getRandomValues(new Uint8Array(16))
 vaultKey=await derive(secret,vaultSalt)
 if(localStorage.getItem(vaultName)!==existing)throw Error('changed')
 if(embedding){await addBookmark(existing);return}
 await readVault(vaultName)
 reading=await readBookmarks()
 libraryOnly=true;locked=false;draw()
 }catch(err){vaultKey=null;try{locked=!!localStorage.getItem(vaultName)}catch{};form.querySelectorAll('select,button,input').forEach(el=>el.disabled=false);problem.textContent=err.name==='OperationError'?'Incorrect password. Try again.':'Could not save. Check browser storage and reload.'}
}
async function signOut(){await pending;location.reload()}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
function draw(){
 document.body.classList.toggle('gate',!libraryOnly)
 document.body.classList.toggle('portal',libraryOnly)
 main.innerHTML=libraryOnly?library():account()
}
draw()
