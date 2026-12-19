let [requested,preset]=location.hash.slice(1).split(':'),slug=Object.hasOwn(topics,requested)?requested:'brain-cancer',[topic,subtypes,extraQ,extraA]=topics[slug],brain=slug==='brain-cancer'
let page='../'+slug+'-clinical-trials/'
const $=s=>document.querySelector(s),main=$('#screen'),dialog=$('dialog');let key=brain?'tw.patient.1':'tw.patient.1.'+slug,uns='I’m not sure'
let db={p:{},saved:{},muted:[],done:false},temporary=false
try{if(!locked&&!resumeRoute())Object.assign(db,JSON.parse(localStorage.getItem(key)||'{}'))}catch{temporary=true}
let p=db.p,S=db.saved,step=0,tab=0,detail=null,phase=0,field=null,all=false,loc='',query='',returnY=0,backField=null,international=false,toastTimer
let fields,preselected,limit,quizMode
const originalStudies=studies.slice()
function selectCancer(value){
 slug=value;[topic,subtypes,extraQ,extraA]=topics[slug];brain=slug==='brain-cancer'
 page='../'+slug+'-clinical-trials/';key=brain?'tw.patient.1':'tw.patient.1.'+slug
 studies.splice(0,studies.length,...originalStudies)
 fields=[
['who','Who are you looking for?',['Myself','Someone I care for']],
['age','How old is the patient?',['Under 18','18–39','40–59','60–74','75 or older']],
['state','Where do they live?',['NSW','VIC','QLD','WA','SA','TAS','ACT','NT','Outside Australia']],
['type','What type of brain cancer do they have?',['Glioblastoma','Astrocytoma','Oligodendroglioma','Other glioma','Another brain tumour',uns]],
['stage','Is this a new diagnosis or has the cancer returned?',['Newly diagnosed','Cancer has returned',uns]],
['grade','What grade was reported at diagnosis?',['Grade 1','Grade 2','Grade 3','Grade 4',uns]],
['idh','What does the report say about IDH?',['IDH-mutant','IDH wild-type',uns]],
['prior','Which treatments have they had?',['Surgery','Radiotherapy','Chemotherapy','No treatment yet',uns]],
['travel','Where could they travel?',['My state','Anywhere in Australia','Include overseas',uns]],
['kind','What kind of research interests you?',['Treatment','Imaging','Quality of life','All research',uns]]]
preselected=['0','1','2'].includes(preset),limit=preselected?3:4
quizMode=!db.done||preselected
if(quizMode)step=Math.min(db.step||0,limit-1)
fields.push(...deeper[slug].map(([q,options],i)=>['specific'+i,q,options]))
if(!brain){
let [name,id,h,state,summary,question,open]=examples[slug]
hospitals.local=[h,state]
const locations=['local']
for(const [index,site] of (extraSites[id]||[]).entries()){
 if(index===0)continue
 const code='loc'+index
 hospitals[code]=site
 locations.push(code)
}
studies.splice(0,studies.length,{i:0,name,id,sites:locations,summary,question,status:open?0:2,kind:'Clinical study',type:topic,marker:'',setting:'Check study criteria',visits:'The study coordinator can explain the screening tests, visit schedule and possible treatment groups. Ask for the current participant information sheet before deciding.',url:''})
}
if(!brain)fields[3]=["type","Which description fits best?",[...subtypes,"Another subtype",uns]]
initPathways()
}
selectCancer(slug)
function optional(){
let pair=[10,11]
if(slug==='breast-cancer'&&p.type==='HER2 positive breast cancer')pair=[10]
if(slug==='skin-cancer'&&p.stage==='Cancer has returned')pair=[10]
if(slug==='brain-cancer'&&p.type==='Another brain tumour')return [4,8,9]
if((slug==='bowel-cancer'&&['Colon cancer','Rectal cancer'].includes(p.type))||(slug==='kidney-cancer'&&p.type==='Clear cell renal cell carcinoma')||(slug==='stomach-cancer'&&p.type==='Gastroesophageal junction cancer'))pair=pair.filter(i=>i!==(slug==='bowel-cancer'?10:11))
return [...pair,...(brain?[4,5,...(p.type==='Another brain tumour'?[]:[6]),7]:[]),8,9]
}

if(!locked)applyPreset()
function applyPreset(){if(preselected){let v=subtypes[+preset];p.type=brain?(+preset===2?'Astrocytoma':'Glioblastoma'):v;if(brain&&+preset===1)p.stage='Cancer has returned'}}
const labels=['Looking for','Age range','Location','Tumour type','Diagnosis','Original grade','IDH result','Past treatments','Travel','Research interests']
labels[3]='Cancer details';labels.push(...deeper[slug].map(r=>r[0]));const tabs=['Recommended','List of studies','Saved studies','Profile']
function note(t){$('#toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function modal(x){dialog.innerHTML='<button class="plain cross" onclick="dialog.close()">Close ×</button>'+x;dialog.showModal()}

function btn(t,fn,c=''){return '<button class="'+c+'" onclick="'+fn+'">'+t+'</button>'}
let pendingOnly=false
function go(n,filter=false){if(history.state?.visit)history.replaceState(null,'');pendingOnly=filter;phase=0;tab=n;detail=field=null;backField=null;draw()}
function ask(i){field=i;backField=detail;draw()}
function choose(i,j){let [k,,opts]=fields[i],v=opts[j];if(i===7&&j<3){let a=Array.isArray(p.prior)?p.prior:[];p.prior=a.includes(v)?a.filter(x=>x!==v):[...a,v];save();draw(false);return}
p[k]=v;if(quizMode){if(i===limit-1){guest=!vaultKey&&!demoMode;db.step=0;quizMode=false;db.done=true;history.replaceState(null,'','#'+slug+':resume');db.started=Date.now()}else db.step=++step}field=null;save();draw()}
function question(i){let [k,q,opts]=fields[i];if(i===1&&p.who==='Someone I care for')q='How old is the person you care for?';if(p.who==='Myself')q=q.replace('How old is the patient?', 'How old are you?').replace('do they','do you').replace('could they','could you').replace('have they','have you');return `<div class="quiz"><div class=between>${btn('← Back',!quizMode?'field=null;draw()':i?'db.step=--step;save();draw()':"location.href='"+page+"'",'plain')}<small>${!quizMode?'Profile':'Question '+(i+1)+' of '+limit}</small></div>${!quizMode?'':'<progress max='+limit+' value='+ (i+1)+'></progress>'}<small>${preselected&&quizMode?subtypes[+preset]:topic}</small><h1>${q}</h1>${i===7?'<p>Select all that apply.</p>':''}<div class="options ${[1,2].includes(i)?'two':''}">${opts.map((v,j)=>btn(displayAnswer(v),'choose('+i+','+j+')',(p[k]===v||Array.isArray(p[k])&&p[k].includes(v))?'chosen':'')).join('')}</div>${i===7?btn('Done','field=null;draw()'):''}</div>`}
function nearby(d){return d.sites.filter(x=>hospitals[x][1]===p.state)}
function sites(d){return [...new Set([...nearby(d),...d.sites])]}
function compatible(d){if(!brain)return p.age!=='Under 18';
 if(p.age==='Under 18'||p.type==='Another brain tumour')return false
 if(d.type==='Glioblastoma'&&![uns,'Glioblastoma'].includes(p.type))return false
 if(d.i===2&&(p.stage==='Newly diagnosed'||p.prior==='No treatment yet'||p.type==='Glioblastoma'||['Grade 1','Grade 4'].includes(p.grade)))return false
 if(d.marker&&p.idh&&p.idh!==uns&&d.marker!==p.idh)return false
 if(p.stage==='Newly diagnosed'&&d.i===1||p.stage==='Cancer has returned'&&d.i===3)return false
 if([1,7].includes(d.i)&&p.prior==='No treatment yet')return false
 if(d.i===7&&p.stage==='Newly diagnosed')return false
 if(d.i===5&&['Grade 1','Grade 2'].includes(p.grade))return false
 return true}
function why(d){if(d.broader)return d===zero?"Childhood cancer research · check the diagnosis with the team":"Broader research · check the criteria with your team";if(!brain)return topic+' research'+(nearby(d).length?' · site in '+p.state:'')+' · confirm subtype with team';return [d.type==='Glioblastoma'&&p.type==='Glioblastoma'?'Glioblastoma research':d.type==='Glioma'?'Glioma research':'Brain cancer research',nearby(d).length?'site listed in '+p.state:'',p.kind===d.kind?'matches your interest':'',p.idh===d.marker&&d.marker?p.idh:''].filter(Boolean).join(' · ')}
function badge(d){return '<span class="badge tag'+d.status+'">'+statuses[d.status]+'</span>'}
const stages=['Saved','Not contacted','Waiting for reply','Reply received','No open sites'],next=['Choose a hospital','Contact the study team','Follow up if needed','Review the team’s instructions','Find another study']
function toggle(i){if(requireSave(()=>toggle(i)))return;if(S[i]){if((S[i].site||S[i].state===2||S[i].state===3)&&!confirm('Remove this saved hospital and its follow-up status?'))return;delete S[i];note('Removed from saved studies')}else{S[i]={state:studies[i].status===3?4:0};note(demoMode?'Saved for this demo':'Study saved on this device')}save();refresh()}
function card(d,mode=tab){
 const first=S[d.i]?.site||sites(d)[0]
 if(mode!==2)return `<article class="study" data-study="${d.i}">${bar(d)}<h2 id="title-${d.i}">${d.name}</h2>
 <p>${d.summary}</p><div class="short-site">${hospitals[first].join(' · ')}${d.sites.length>1?' + '+(d.sites.length-1)+' more':''}</div>
 <div class="actions">${btn('View study','openStudy('+d.i+')')}${btn(S[d.i]?'✓ Saved':'Save','toggle('+d.i+')','light')}</div></article>`
 return trackedCard(d)
}
function trackedCard(d,mode=2){let v=S[d.i],track=mode===2
return `<article class=study data-study="${d.i}">${bar(d)}<h2 id="title-${d.i}">${d.name}</h2><p>${d.summary}</p><details class="visitInfo"><summary>Eligibility</summary>${mode===0?'<p class=why>'+why(d)+'</p>':''}<p>${safeText(routes[d.id].criteria)}</p><small>The team confirms eligibility.</small></details>${locations(d)}
${track?`<label>Contact status <select onchange="track(${d.i},+this.value)">${stages.map((x,j)=>'<option value="'+j+'" '+(v.state===j?'selected ':'')+((!v.site&&j===1)||d.status===3&&j!==4?'disabled':'')+'>'+x+'</option>').join('')}</select></label>${[2,3].includes(v.state)?`<label>Contact date <input type="date" max="${todayLocal()}" value="${safeText(v.contacted||'')}" onchange="if(this.checkValidity()){S[${d.i}].contacted=this.value;save()}else{this.reportValidity();this.value=S[${d.i}].contacted||''}"></label>`:''}`:''}
<div class=actions>${track?btn(next[v.state],v.state===4?'go(1)':'openStudy('+d.i+','+(v.state===0?1:3)+')'):btn(v?'✓ Saved':'Save','toggle('+d.i+')',v?'light':'')}${btn('View study','openStudy('+d.i+')','plain')}${track&&v.state===2?btn('Mark reply received','track('+d.i+',3)','light'):''}${track?btn('Remove','toggle('+d.i+')','plain'):''}</div></article>`}
let navSerial=0
const visits=new Map()
function openStudy(i,k=0){
 returnY=scrollY;detail=i;phase=k
 visits.set(++navSerial,{i,k,tab,slug,y:returnY,query,loc,all,pendingOnly})
 history.pushState({visit:navSerial},'')
 draw()
 if(k===3||k===1){
 const target=$(k===3?'.contactBox h2':'.locations summary')
 if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center'})}
 }}
function leave(){
 if(history.state?.visit){history.back();return}
 restoreList()
}
function restoreList(){const i=detail;detail=null;phase=0;draw();window.scrollTo(0,returnY);document.querySelector('[data-study="'+i+'"] .actions button[onclick^="openStudy"]')?.focus({preventScroll:true})}
addEventListener('popstate',e=>{
 if(locked||embedding||libraryOnly||quizMode)return
 if(saving){saving=false;afterSave=null}
 const v=visits.get(e.state?.visit)
 if(v&&v.slug===slug){tab=v.tab;detail=v.i;phase=v.k;query=v.query;loc=v.loc;all=v.all;returnY=v.y;pendingOnly=v.pendingOnly;draw()}
 else if(detail!==null){field=null;restoreList()}
})
function todayLocal(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function track(i,n){if(requireSave(()=>track(i,n)))return;
 const v=S[i]??={state:0}
 if(n===0)delete v.site
 if(n===2&&v.state!==2&&v.state!==3)v.contacted=todayLocal()
 if(n<2)delete v.contacted
 v.state=n;save();refresh();note('Contact status updated')}
function bar(d){
 return `<div class="statusbar tag${d.status}"><strong>${d.id==='NCT05521412'?'On hold':statuses[d.status]}</strong><span>${d.kind} · ${d.id}</span></div>`
}
function locations(d,expanded=false){
 const v=S[d.i],ordered=sites(d),first=v?.site||ordered[0]
 const note=d.id==='NCT05521412'?'Recruitment on hold':d.status===3?'Not recruiting':d.status===1?'Opening date unconfirmed':'Places unconfirmed'
 return `<details class="locations" ${expanded?'open':''}><summary><span>${v?.site?'Selected · ':''}${!v?.site&&[2,3].includes(v?.state)?'No hospital selected':hospitals[first].join(' · ')}</span><b>${ordered.length>1?ordered.length+' locations':'Site details'}</b></summary>
 ${ordered.map(x=>`<div class="siteRow"><div><strong>${hospitals[x].join(' · ')}</strong><small>${note}</small></div>${d.status===3?'':btn(v?.site===x?'✓ Selected':'Choose',"chooseSite("+d.i+",'"+x+"')","light")}</div>`).join('')}
 <small>Choosing a site saves the study. Confirm places first.</small></details>`
}
function chooseSite(i,s){if(requireSave(()=>chooseSite(i,s)))return;
 const v=S[i]
 if(v?.site===s)return
 if(v?.site&&v.state>=2&&!confirm('Switch locations and reset your follow-up status?'))return
 S[i]=!v?.site&&[2,3].includes(v?.state)?{...v,site:s}:{site:s,state:1};save();draw(false);note('Location saved')
}
function safeText(value){return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
function study(){
 const d=studies[detail],v=S[detail],s=v?.site,r=routes[d.id]
 const contact=safeText(contactFor(d)).replace(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g,m=>'<a href="mailto:'+m+'">'+m+'</a>').replace(/(?:\(0[2378]\)|0[2378]|1800) [0-9]{3,4} [0-9]{3,4}/g,m=>'<a href="tel:'+m.replace(/\D/g,'')+'">'+m+'</a>')
 const link=r.url&&/^https:\/\//.test(r.url)&&!r.url.includes("clinicaltrials.gov")?'<a class="contactLink" target="_blank" rel="noopener noreferrer" href="'+safeText(r.url)+'">'+(d.id==='ZERO'?'ZERO family enquiry form':'Source & enquiries')+' ↗</a>':''
 const message=d.status!==3?btn(v?.state===2?'I received a reply':v?.state===3?'View saved studies':'I contacted the team',v?.state===3?'go(2)':'track('+detail+','+(v?.state===2?3:2)+')','light'):''
 return `<div class="studyPage">
 <div class="between">${btn('← Results','leave()','plain')}${btn(v?'✓ Saved':'Save','toggle('+detail+')',v?'light':'')}</div>
 <h1>${d.name}</h1>${bar(d)}<p>Study status only. Confirm places with the hospital.</p>
 <div class="overview"><div>
 <h2>What are they testing?</h2><p>${d.summary}</p>
 <h2>${p.who==='Myself'?'Could I qualify?':'Who can take part?'}</h2>${eligibilityBars(d)}<p>${safeText(r.criteria)}</p><small>${d.status===3?'This study is closed.':'Only the team confirms eligibility.'}</small>
 </div><div class="contactBox"><h2>Who do I contact?</h2><p>${contact}</p><small>Quote ${d.id}.</small>${contactHelp(d)}${link}${message}</div></div>
 <h3>Hospital sites</h3>${locations(d,phase===1)}
 <details class="visitInfo"><summary>Visits and tests</summary><p>${d.visits}</p><aside>Ask your team · ${d.question}</aside></details><button class="light visit" onclick="brief(${d.i})">Appointment summary</button></div>`
}
function displayAnswer(v){return v==='My state'&&p.who==='Someone I care for'?(p.state==='Outside Australia'?'Near home':'Their state ('+p.state+')'):v}
function profileRow(i){return btn(labels[i]+'<b>'+([p[fields[i][0] ]].flat().map(displayAnswer).join(', ')||'Add')+' ›</b>','ask('+i+')','profileRow')}
async function reset(){if(guest){location.href='../';return}if(demoMode){location.reload();return}await pending;localStorage.removeItem(vaultName+'.'+slug);if(vaultName===originalVault)localStorage.removeItem(key);location.reload()}
function profile(){return `<h1>Profile</h1><p>Medical details are optional.</p><div class=panel><button class="profileRow" onclick="editCancer()">Cancer type<b>${topic} ›</b></button>${[0,1,2,3,...optional()].map(i=>profileRow(i)).join('')}</div><h3>Privacy on this device</h3><p>${demoMode?'Demo only. Use sample answers.':'Browser only. Sign out on shared devices.'}</p>${btn('Sign out','signOut()','light')} ${btn('Clear this profile','if(confirm(\'Delete this cancer profile and its saved studies on this browser?\'))reset()','light')}`}
function list(){return `<div class="between"><h1>Search studies</h1>${btn('Suggested studies','go(0)','plain')}</div><p>Study status only. Hospital places unconfirmed.</p><div class=filters><input type=search aria-label="Search by study or hospital" placeholder="Study or hospital" oninput="query=this.value;$('#list').innerHTML=results();describeCards()"><select aria-label="Location" onchange="loc=this.value;if(loc==='USA')all=true;draw(false)"><option value="">All locations</option>${[...new Set(studies.filter(candidate).flatMap(d=>d.sites.map(x=>hospitals[x][1])))].sort().map(x=>'<option '+(x===loc?'selected':'')+'>'+x+'</option>').join('')}</select><label><input type=checkbox ${all?'checked':''} onchange="all=this.checked;draw(false)"> Show all studies</label></div><div id=list aria-live="polite">${results()}</div>`}
function tracker(){
 const waiting=savedRows().filter(d=>S[d.i].state===2)
 if(pendingOnly&&!waiting.length)pendingOnly=false
 return '<h1>Saved studies</h1>'+publicSaved()+(savedRows().length?btn(icon('file')+'Appointment summary','brief()','light'):'')+(db.paper?'<aside>Saved paper · <a class=source target=_blank href="https://www.nejm.org/doi/full/10.1056/NEJMoa2314390">CAR-T cells for recurrent glioblastoma ↗</a></aside>':'')+(waiting.length?btn(pendingOnly?'Show all saved':'Awaiting reply ('+waiting.length+')','go(2,'+!pendingOnly+')','plain'):'')+(savedRows().length?'<p>Update contacts manually.</p>':'')+((pendingOnly?waiting:savedRows()).map(d=>card(d)).join('')||(reading.length?'':'<aside>Save a study to track it.</aside>'))}
function updates(){
let html=''
if(brain&&!db.muted.includes('paper')&&p.stage!=='Newly diagnosed'&&p.type==='Glioblastoma'&&p.age!=='Under 18')html+=`<details><summary>Research · CAR-T cells for recurrent glioblastoma</summary><p>In 2024, researchers reported on three people who received modified immune cells. Scans showed rapid tumour shrinkage, but the effect was temporary in two people. This small study cannot establish lasting benefit.</p><p>Ask your oncologist what larger studies have found.</p><a class=source href="https://www.nejm.org/doi/full/10.1056/NEJMoa2314390" target=_blank>Read paper ↗</a><div class=actions>${btn(db.paper?'✓ Paper saved':'Save paper','db.paper=!db.paper;save();draw(false)','light')}${btn('Dismiss',"db.muted.push('paper');db.paper=false;save();draw(false)",'plain')}</div></details>`
return html?'<h2>Updates</h2>'+html:''}
function refresh(){draw(false)}
function icon(key){
 const paths={
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 list:'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
 save:'M6 3h12v18l-6-4-6 4z',
 mail:'M3 5h18v14H3z M3 6l9 7 9-7',
 file:'M5 3h10l4 4v14H5z M14 3v5h5M9 12h6m-6 4h4',
 exit:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5'
 }
 return '<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
}
function savedRows(){return studies.filter(d=>S[d.i]&&candidate(d))}
function dashboard(){
 const saved=savedRows()
 const count=saved.length+reading.length
 const active=n=>n?'class="active" aria-current="page"':''
 return `<div class=workspace><div class=side>
 <div class="identity"><b>${topic}</b><small>${safeText(p.state||'')} · ${demoMode?'Temporary demo':guest?'Preview':'This browser'}</small></div>
 <div class=tabs><button ${active(tab<2)} onclick="go(0)">Studies</button><button ${active(tab===2)} onclick="go(2)">Saved studies (${count})</button></div>
 <details class="account-menu"><summary>Account</summary>${btn('Profile','go(3)','plain')}${guest?btn('Save progress','requireSave(()=>{})','plain'):btn(demoMode?'End demo':'Sign out','signOut()','plain')}</details>
 </div><div class=content>${detail!==null?study():[recommendations,list,tracker,profile][tab]()}</div></div>`
}
function overview(){
 const saved=savedRows(),waiting=saved.filter(d=>S[d.i].state===2)
 if(!saved.length)return ''
 return `<div class=metrics>
 ${btn(icon('save')+'<span><b>'+saved.length+'</b> Saved</span>','go(2)')}
 ${waiting.length?btn(icon('mail')+'<span><b>'+waiting.length+'</b> Awaiting reply</span>','go(2,true)'):''}
 ${btn(icon('file')+'Prepare for a visit →','brief()')}
 </div>`
}
function syncPrint(){
 const count=$('#brief').querySelectorAll('input:checked').length
 $('#printSelected').disabled=!count
 $('#printSelected').textContent='Print or save PDF ('+count+')'
}
function brief(i){
 const rows=i===undefined?savedRows():[studies[i]]
 modal(`<section id="brief"><div class=kicker>Trialwise · ${new Date().toLocaleDateString('en-AU')}</div><h2>Appointment summary</h2>
 <p>${topic} · Confirm eligibility and places with each hospital.</p>
 ${rows.map(d=>{
 const v=S[d.i]
 return `<section><h3><label><input type="checkbox" checked onchange="syncPrint()"> ${d.name}</label></h3><small>${d.id} · ${d.id==='NCT05521412'?'On hold':statuses[d.status]}</small>
 <p>${safeText(routes[d.id].criteria)}</p><b>${v?.site?'Selected hospital':'Listed sites'}</b>
 <p>${(v?.site?[v.site]:sites(d)).map(x=>hospitals[x].join(', ')).join(' · ')}</p>
 <b>Ask my team</b><p>${d.question}</p><b>Study contact</b><p>${safeText(contactFor(d))}</p>${contactHelp(d)}
 ${v?'<p>'+stages[v.state]+' · '+next[v.state]+'</p>':''}</section>`
 }).join('')}<button id="printSelected" onclick="window.print()">Print or save PDF (${rows.length})</button></section>`)
}
function contactHelp(d){
 const travel=!nearby(d).length&&p.state!=='Outside Australia'?'Ask about referrals, remote visits and travel support.':''
 const carer=p.who==='Someone I care for'?'Ask what permission you need to discuss their care.':''
 return [travel,carer].filter(Boolean).map(t=>'<small>'+t+'</small>').join('')
}
function contactFor(d){
 return d.id==='NCT07082803'&&(S[d.i]?.site||sites(d)[0])==='loc1'?'Princess Alexandra Hospital · 07 3176 6827. Ask about TLN-121.':routes[d.id].contact
}
function describeCards(){
 main.querySelectorAll('article.study').forEach(a=>a.querySelectorAll('button,select,input').forEach(b=>b.setAttribute('aria-describedby','title-'+a.dataset.study)))
}
function draw(top=true){
 const active=document.activeElement,article=active?.closest('article.study')
 const key=active?.getAttribute('onclick')
 const focusIndex=article?[...article.querySelectorAll('button,select,input')].indexOf(active):-1
 let html=embedding||saving||locked?account():libraryOnly?library():(!demoMode&&!vaultKey&&!guest&&resumeRoute())?account():quizMode?question(step):!vaultKey&&!demoMode&&!guest?account():field!==null?question(field):dashboard()
main.innerHTML=html+(temporary?'<p>Storage unavailable. Changes may disappear on reload.</p>':'')
document.body.classList.toggle('gate',!!$('.access'))
if($('#list'))$('input[type=search]').value=query
document.body.classList.toggle('portal',(guest||demoMode||!!vaultKey)&&!locked&&!saving);describeCards()
 if(top){window.scrollTo(0,0);const h=main.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
 else{
 const a=article&&main.querySelector('[data-study="'+article.dataset.study+'"]')
 let el=a?.querySelectorAll('button,select,input')[focusIndex]||(!article&&key?[...main.querySelectorAll('button')].find(b=>b.getAttribute('onclick')===key):null)
 if(!el&&active?.closest('.contactBox'))el=main.querySelector('.contactBox button')
 if(el?.closest('details'))el.closest('details').open=true
 if(!el&&article)el=main.querySelector('h1')
 if(el){if(el.tagName==='H1')el.tabIndex=-1;el.focus({preventScroll:true})}
 }
}
draw()


function editCancer(){if(guest){location.href='../';return}
 const options=Object.keys(topics).sort((a,b)=>topics[a][0].localeCompare(topics[b][0])).map(id=>`<option value="${id}" ${id===slug?'selected':''}>${topics[id][0]}</option>`).join('')
 modal(`<h2>Change cancer type</h2><label for="cancerChoice">Cancer type</label><select id="cancerChoice">${options}</select><p>Each cancer keeps separate answers and studies. Age and location carry over to new searches.</p><button id="switchCancer" onclick="switchCancer()">Update profile</button><p role="alert" id="switchError"></p>`)
}
async function switchCancer(){
 const value=$('#cancerChoice').value
 if(value===slug||!Object.hasOwn(topics,value))return dialog.close()
 const button=$('#switchCancer')
 button.disabled=true
 try{
 await pending
 const target=vaultName+'.'+value
 const stored=demoMode?demoRecords[value]:localStorage.getItem(target)?JSON.parse(await readVault(target)):null
 const nextProfile={saved:{},muted:[],...stored,large:db.large,done:true,step:0}
 nextProfile.p={who:p.who,age:p.age,state:p.state,type:uns,...stored?.p}
 if(demoMode){demoRecords[slug]=db}else{
 await seal(vaultName+'.'+slug,JSON.stringify(db))
 await seal(target,JSON.stringify(nextProfile))
 await seal(vaultName,value)}
 db=nextProfile;p=db.p;S=db.saved;preset=undefined;requested=value
 selectCancer(value)
 labels.splice(10,2,...deeper[value].map(r=>r[0]))
 history.replaceState(null,'','#'+value+':resume')
 all=false;loc=query='';phase=step=0
 dialog.close();go(3);note('Profile updated · '+topic)
 }catch(e){button.disabled=false;$('#switchError').textContent='Could not update this profile. Check browser storage and try again.'}
}

function eligibilityBars(d){
 const known=p.type&&p.type!==uns&&!/^(Another|Other)/.test(p.type)
 const ageUnknown=!p.age||(d.id==='NCT06401304'&&p.age==='18–39')||(d.id==='NCT07623369'&&p.age==='75 or older')
 const row=(label,value,status,tone)=>`<div class="criterion ${tone}"><div><b>${label}</b> · ${safeText(value)}</div><span>${status}</span></div>`
 return '<div class="checks" aria-label="Eligibility checks">'+
 row('Age',p.age||'Unknown',ageUnknown?'Check exact age':'Provided',ageUnknown?'review':'provided')+
 row('Diagnosis',known?p.type:topic,known?'Provided':'Check subtype',known?'provided':'review')+
 row('Eligibility','Review',d.status===3?'Closed':'Team to confirm','review')+'</div>'
}
