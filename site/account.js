let demoMode=false,demoRecords={}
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
 return list.length<2?'':'<label>Account on this browser<select id="accounts" onchange="vaultName=this.value;requested=undefined;preset=undefined;draw()">'+list.map((name,i)=>'<option value="'+name+'" '+(vaultName===name?'selected':'')+'>Account '+(i+1)+'</option>').join('')+'</select></label>'
}
function startAgain(){
 const options=Object.keys(topics).sort((a,b)=>topics[a][0].localeCompare(topics[b][0])).map(id=>'<option value="'+id+'" '+(slug===id&&requested===slug?'selected':'')+'>'+topics[id][0]+'</option>').join('')
 modal(`<h2>${locked?'Start again':'Start trial quiz'}</h2><p>${locked?'Your existing account stays separate.':''}</p><label for="cancerChoice">Cancer type</label><select id="cancerChoice"><option value="">Select cancer type</option>${options}</select><button onclick="restartQuiz()">Start quiz →</button>`)
}
function restartQuiz(){
 const value=$('#cancerChoice').value
 if(!Object.hasOwn(topics,value)){$('#cancerChoice').required=true;$('#cancerChoice').reportValidity();return}
 const count=accounts().length
 vaultName=count?originalVault+'-'+(count+1):originalVault
 locked=false;vaultKey=null;vaultSalt=null
 db={p:{},saved:{},muted:[],done:false};p=db.p;S=db.saved
 step=tab=phase=0;detail=field=null;preset=undefined;requested=value
 selectCancer(value);labels.splice(10,2,...deeper[value].map(r=>r[0]))
 history.replaceState(null,'','#'+value)
 dialog.close();draw()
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
 const login=locked||resumeRoute()
 const fresh=login&&!locked
 return `<div class="access"><section class="welcome">
 <img src="../consult.webp" alt="A patient and clinician reviewing information together">
 <div><span class="kicker">Trialwise Australia</span><h2>Your research,<br>in one place.</h2>
 <p>Save studies. Track replies. Plan your visit.</p></div></section>
 <form class="quiz account ${fresh?'firstVisit':''}" onsubmit="unlock(event)" autocomplete="off">
 <div class="kicker">${icon('user')} Patient & carer portal</div>
 <h1>${fresh?'Find studies':login?'Welcome back':'Save your progress'}</h1>
 <p>${login?(fresh?'Returning? Use your original browser.':'This browser only.'):'Saved in this browser only. No password recovery.'}</p>
 ${fresh?'<button class="newQuiz" type="button" onclick="startAgain()">Start trial quiz →</button>':''}
 ${fresh?'<details class="demoPassword"><summary>Password · test</summary>':''}
 ${accountPicker()}
 <label for="secret">${login?'Password':'Create password'}</label>
 <div class="secret"><input id="secret" name="secret" type="password" required maxlength="180" autocomplete="${login?'current':'new'}-password" oninput="toggleTest(this)" placeholder="${login?'Enter your password':'At least 12 characters'}"><button type="button" class="reveal" onclick="reveal(this)">Show</button></div>
 ${login?'':'<label id="confirmField">Confirm password<input name="repeat" type="password" required autocomplete="new-password"></label>'}
 <p role="alert" id="problem"></p>
 <button type="submit">${fresh?'Open demo':login?'Sign in':'Create account & view studies'} →</button>
 ${fresh?'</details>':''}
 <div class="alt">${fresh?'':login?'<button type="button" class="plain restart" onclick="startAgain()">'+(locked?'Start again':'Start trial quiz')+'</button>':btn('← Change answers','quizMode=true;step=limit-1;draw()','plain').replace('<button','<button type="button"')}</div>
 <div class="sandbox"><div><small>Demo · Nothing saved</small></div><button type="button" onclick="openDemo()">Try demo</button></div>
 <details class="privacy"><summary>${icon('lock')} Privacy</summary><p>Accounts are encrypted in this browser. Clearing site data deletes them. No password recovery. Use sample data for demos.</p></details>
 </form></div>`
}
function reveal(b){
 const input=b.form.elements.secret
 input.type=input.type==='password'?'text':'password'
 b.textContent=input.type==='password'?'Show':'Hide'
}
function resumeRoute(){return requested==='resume'||preset==='resume'}
function toggleTest(input){
 const field=$('#confirmField')
 if(!field)return
 const demo=input.value==='test'
 field.style.display=demo?'none':'block'
 input.form.elements.repeat.required=!demo
 input.form.querySelector('[type=submit]').textContent=demo?'View demo →':'Create account & view studies →'
}
function openDemo(){
 const fresh=!locked&&!resumeRoute()&&db.done
 const answers=fresh?{...p}:{who:'Myself',age:'40–59',state:'NSW',type:brain?'Glioblastoma':uns}
 db={p:answers,saved:{},muted:[],done:true};p=db.p;S=db.saved
 if(!fresh)applyPreset()
 vaultKey=null;demoMode=true;locked=false;quizMode=false
 tab=step=phase=0;field=detail=null
 draw()
}
async function unlock(event){
 event.preventDefault()
 const form=event.target,secret=form.elements.secret.value,problem=$('#problem'),button=form.querySelector('[type=submit]')
 if(secret==='test'){openDemo();return}
 if(!locked&&resumeRoute()){problem.textContent='No local account. Start the quiz or try the demo.';return}
 if(!locked&&secret.length<12){problem.textContent='Use 12 or more characters to save your account.';return}
 if(!locked&&secret!==form.elements.repeat.value){problem.textContent='The passwords don’t match. Please try again.';return}
 if(!crypto.subtle){problem.textContent='Open this page over HTTPS to save securely.';return}
 button.disabled=true;form.querySelectorAll('select,button,input').forEach(el=>el.disabled=true)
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
 await seal(vaultName,slug);localStorage.setItem('tw.active',vaultName);if(vaultName===originalVault)localStorage.removeItem(key);localStorage.removeItem('tw.last')
 locked=false
 draw()
 }catch(err){vaultKey=null;locked=!!localStorage.getItem(vaultName);form.querySelectorAll('select,button,input').forEach(el=>el.disabled=false);problem.textContent=err.name==='OperationError'?'Incorrect password. Try again.':'Could not save. Check browser storage and reload.'}
}
function save(){
 if(demoMode||!vaultKey)return
 const snapshot=JSON.stringify(db),destination=vaultName+"."+slug
 pending=pending.then(()=>seal(destination,snapshot)).catch(()=>{temporary=true;note('Could not save. Check browser storage.')})
}
async function signOut(){await pending;location.reload()}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
