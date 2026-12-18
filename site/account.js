const vaultName='tw.account.v1', enc=new TextEncoder()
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
 return `<form class="quiz account" onsubmit="unlock(event)">
 <small>Trialwise · This browser only</small>
 <h1>${locked?'Welcome back':'Save your progress'}</h1>
 <p>${locked?'Sign in to continue your search.':'Create an account to see your studies and save your answers.'}</p>
 <label>Password<input name="secret" type="password" required minlength="12" maxlength="180" autocomplete="${locked?'current':'new'}-password" placeholder="At least 12 characters"></label>
 ${locked?'':'<label>Confirm password<input name="repeat" type="password" required autocomplete="new-password"></label>'}
 <p role="alert" id="problem"></p>
 <button type="submit">${locked?'Sign in':'Create account & view studies'} →</button>
 <p><small>Your progress is encrypted in this browser. There is no device sync or password recovery. Clearing browser data deletes your account.</small></p>
 ${locked?'':btn('← Change answers','quizMode=true;step=limit-1;draw()','plain').replace('<button','<button type="button"')}
 </form>`
}
async function unlock(event){
 event.preventDefault()
 const form=event.target,secret=form.elements.secret.value,problem=$('#problem'),button=form.querySelector('[type=submit]')
 if(!locked&&secret!==form.elements.repeat.value){problem.textContent='The passwords don’t match. Please try again.';return}
 if(!crypto.subtle){problem.textContent='Open this page over HTTPS to save securely.';return}
 button.disabled=true
 try{
 const existing=localStorage.getItem(vaultName)
 if(!!existing!==locked)throw Error('changed')
 vaultSalt=existing?new Uint8Array(JSON.parse(existing).salt):crypto.getRandomValues(new Uint8Array(16))
 vaultKey=await derive(secret,vaultSalt)
 if(existing){
 const last=await readVault(vaultName)
 if((!requested||requested==='resume')&&last!==slug&&Object.hasOwn(topics,last)){
 history.replaceState(null,'','#'+last+':resume')
 selectCancer(last)
 labels.splice(10,2,...deeper[slug].map(r=>r[0]))
 }
 if(localStorage.getItem(vaultName+'.'+slug)){
 const old=JSON.parse(await readVault(vaultName+'.'+slug))
 Object.assign(db,old);p=db.p;S=db.saved
 }
 quizMode=!db.done||preselected;step=Math.min(db.step||0,limit-1)
 applyPreset()
 }else{
 await seal(vaultName,slug)
 }
 await seal(vaultName+'.'+slug,JSON.stringify(db))
 await seal(vaultName,slug);localStorage.removeItem(key);localStorage.removeItem('tw.last')
 locked=false
 size();draw()
 }catch(err){vaultKey=null;locked=!!localStorage.getItem(vaultName);button.disabled=false;problem.textContent=err.name==='OperationError'?'Incorrect password. Try again.':'Could not save. Check browser storage and reload.'}
}
function save(){
 if(!vaultKey)return
 const snapshot=JSON.stringify(db),destination=vaultName+"."+slug
 pending=pending.then(()=>seal(destination,snapshot)).catch(()=>{temporary=true;note('Could not save. Check browser storage.')})
}
async function signOut(){await pending;location.reload()}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
