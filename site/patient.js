const [requested,preset]=location.hash.slice(1).split(':'),slug=Object.hasOwn(topics,requested)?requested:'brain-cancer',[topic,subtypes,extraQ,extraA]=topics[slug],brain=slug==='brain-cancer'
const page='../'+slug+'-clinical-trials/'
const $=s=>document.querySelector(s),main=$('#screen'),dialog=$('dialog'),key=brain?'tw.patient.1':'tw.patient.1.'+slug,uns='I’m not sure'
let db={p:{},saved:{},muted:[],done:false},temporary=false
try{Object.assign(db,JSON.parse(localStorage.getItem(key)||'{}'))}catch{temporary=true}
let p=db.p,S=db.saved,step=0,tab=0,detail=null,phase=0,field=null,all=false,loc='',query='',returnY=0,backField=null,international=false,toastTimer
const fields=[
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
const preselected=['0','1','2'].includes(preset),limit=preselected?3:4
let quizMode=!db.done||preselected
if(quizMode)step=Math.min(db.step||0,limit-1)
fields.push(...deeper[slug].map(([q,options],i)=>['specific'+i,q,options]))
if(!brain){
let [name,id,h,state,summary,question,open]=examples[slug]
hospitals.local=[h,state]
studies.splice(0,studies.length,{i:0,name,id,sites:['local'],summary,question,status:open?0:2,kind:'Clinical study',type:topic,marker:'',setting:'Check study criteria',visits:'The study coordinator can explain the screening tests, visit schedule and possible treatment groups. Ask for the current participant information sheet before deciding.',url:id.startsWith('NCT')?'https://clinicaltrials.gov/study/'+id:'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?ACTRN='+id.slice(5)})
}
function optional(){
let pair=[10,11]
if(slug==='breast-cancer'&&p.type==='HER2 positive breast cancer')pair=[10]
if(slug==='skin-cancer'&&p.stage==='Cancer has returned')pair=[10]
if(slug==='brain-cancer'&&p.type==='Another brain tumour')return [4,8,9]
if((slug==='bowel-cancer'&&['Colon cancer','Rectal cancer'].includes(p.type))||(slug==='kidney-cancer'&&p.type==='Clear cell renal cell carcinoma')||(slug==='stomach-cancer'&&p.type==='Gastroesophageal junction cancer'))pair=pair.filter(i=>i!==(slug==='bowel-cancer'?10:11))
return [...pair,...(brain?[4,5,...(p.type==='Another brain tumour'?[]:[6]),7]:[]),8,9]
}

if(!brain)fields[3]=['type','Which description fits best?',[...subtypes,'Another subtype',uns]]
if(['0','1','2'].includes(preset)){let v=subtypes[+preset];p.type=brain?(+preset===2?'Astrocytoma':'Glioblastoma'):v;if(brain&&+preset===1)p.stage='Cancer has returned'}
const labels=['Looking for','Age range','Location','Tumour type','Diagnosis','Original grade','IDH result','Past treatments','Travel','Research interests']
labels[3]='Cancer details';labels.push(...deeper[slug].map(r=>r[0]));const tabs=['Recommended','List of studies','Saved studies','Profile']
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{temporary=true}}
function note(t){$('#toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function size(){document.body.classList.toggle('large',!!db.large);$('#size').textContent=db.large?'A−':'A+'}
size();$('#size').onclick=()=>{db.large=!db.large;size();save()}
function modal(x){dialog.innerHTML='<button class="plain cross" onclick="dialog.close()">Close ×</button>'+x;dialog.showModal()}

$('#help').onclick=()=>modal('<h2>Ask Trialwise</h2><p>Choose a question for this guided demo.</p>'+[
['What if I don’t know an answer?','For medical questions, choose “I’m not sure”. You can add details later from Profile.'],
['What should I ask my doctor?', detail!==null?studies[detail].question:'Which studies should I discuss? Could joining affect my current care? What extra visits or costs would there be?'],
['Who decides if I can join?','The study team checks eligibility and available places. You can ask questions before deciding.'],
['How do I contact a team?',brain?'Open a study, choose a hospital and follow Get involved. Use the contact in the official record.':'Find Contacts and Locations in the registry. Ask whether your hospital is accepting referrals.']
].map(([q,a])=>'<details><summary>'+q+'</summary>'+a+'</details>').join(''))
function btn(t,fn,c=''){return '<button class="'+c+'" onclick="'+fn+'">'+t+'</button>'}
function go(n){tab=n;detail=field=null;backField=null;draw()}
function ask(i){field=i;backField=detail;draw()}
function choose(i,j){let [k,,opts]=fields[i],v=opts[j];if(i===7&&j<3){let a=Array.isArray(p.prior)?p.prior:[];p.prior=a.includes(v)?a.filter(x=>x!==v):[...a,v];save();draw(false);return}
p[k]=v;if(quizMode){if(i===limit-1){db.step=0;quizMode=false;db.done=true;history.replaceState(null,'','#'+slug+':resume');try{localStorage.setItem('tw.last',slug)}catch{};db.started=Date.now()}else db.step=++step}field=null;save();draw()}
function question(i){let [k,q,opts]=fields[i];if(i===1&&p.who==='Someone I care for')q='How old is the person you care for?';if(p.who==='Myself')q=q.replace('How old is the patient?', 'How old are you?').replace('do they','do you');return `<div class="quiz"><div class=between>${btn('← Back',!quizMode?'field=null;draw()':i?'db.step=--step;save();draw()':"location.href='"+page+"'",'plain')}<small>${!quizMode?'Profile':'Question '+(i+1)+' of '+limit}</small></div>${!quizMode?'':'<progress max='+limit+' value='+ (i+1)+'></progress>'}<small>${preselected&&quizMode?subtypes[+preset]:topic} · ${quizMode?'Trial quiz':'Edit profile'}</small><h1>${q}</h1>${i===1?'<p>An age range is enough.</p>':i===7?'<p>Select all that apply.</p>':''}<div class="options ${[1,2].includes(i)?'two':''}">${opts.map((v,j)=>btn(v,'choose('+i+','+j+')',(p[k]===v||Array.isArray(p[k])&&p[k].includes(v))?'chosen':'')).join('')}</div>${i===7?btn('Done','field=null;draw()'):''}<small>Private demo · Answers and saved studies stay in this browser. Clear them in Profile.</small></div>`}
function nearby(d){return d.sites.filter(x=>hospitals[x][1]===p.state)}
function sites(d){return [...new Set([...nearby(d),...d.sites])]}
function compatible(d){if(!brain)return p.age!=='Under 18'&&(p.travel!=='My state'||nearby(d).length>0);
 if(p.age==='Under 18'||p.type==='Another brain tumour')return false
 if(d.type==='Glioblastoma'&&![uns,'Glioblastoma'].includes(p.type))return false
 if(d.i===2&&(p.type==='Glioblastoma'||['Grade 1','Grade 4'].includes(p.grade)))return false
 if(d.marker&&p.idh&&p.idh!==uns&&d.marker!==p.idh)return false
 if(p.stage==='Newly diagnosed'&&d.i===1||p.stage==='Cancer has returned'&&d.i===3)return false
 if([1,7].includes(d.i)&&p.prior==='No treatment yet')return false
 if(d.i===7&&p.stage==='Newly diagnosed')return false
 if(d.i===5&&['Grade 1','Grade 2'].includes(p.grade))return false
 return d.i===7||p.travel!=='My state'||nearby(d).length>0}
function why(d){if(!brain)return topic+' research'+(nearby(d).length?' · site in '+p.state:'')+' · confirm subtype with team';return [d.type==='Glioblastoma'&&p.type==='Glioblastoma'?'Glioblastoma research':d.type==='Glioma'?'Glioma research':'Brain cancer research',nearby(d).length?'site listed in '+p.state:'',p.kind===d.kind?'matches your interest':'',p.idh===d.marker&&d.marker?p.idh:''].filter(Boolean).join(' · ')}
function badge(d){return '<span class="badge tag'+d.status+'">'+statuses[d.status]+'</span>'}
const stages=['Saved','Not contacted','Waiting for reply','Reply received','No open sites'],next=['Choose a hospital','Contact the study team','Follow up if needed','Review the team’s instructions','Find another study']
function toggle(i){if(S[i]){if(S[i].site&&!confirm('Remove this saved hospital and its follow-up status?'))return;delete S[i];note('Removed from saved studies')}else{S[i]={state:studies[i].status===3?4:0};note('Study saved on this device')}save();refresh()}
function card(d,mode=tab){let v=S[d.i],track=mode===2
return `<article class=study><div class=between>${badge(d)}<small>${d.id} · ${d.kind}${d.i===7?' · USA':''}</small></div><h2>${d.name}</h2><p>${d.summary}</p>${mode===0?'<div class=why>Why it appeared · '+why(d)+'</div>':''}<p class=location>${v?.site?hospitals[v.site].join(' · '):sites(d).slice(0,2).map(x=>hospitals[x][0]).join(' · ')+(d.sites.length>2?' + '+(d.sites.length-2)+' more':'')}</p>
${track?`<label>Contact status <select onchange="track(${d.i},+this.value)">${stages.map((x,j)=>'<option value="'+j+'" '+(v.state===j?'selected ':'')+((!v.site&&j>0&&j<4)||d.status===3&&j!==4?'disabled':'')+'>'+x+'</option>').join('')}</select></label>`:''}
<div class=actions>${track?btn(next[v.state],v.state===4?'go(1)':'openStudy('+d.i+','+(v.state===0?1:3)+')'):btn(v?'✓ Saved':'Save','toggle('+d.i+')',v?'light':'')}${btn('View study','openStudy('+d.i+')','plain')}${track?btn('Remove','toggle('+d.i+')','plain'):''}</div></article>`}
function openStudy(i,k=0){returnY=scrollY;detail=i;phase=k;draw()}
function leave(){detail=null;draw();window.scrollTo(0,returnY)}
function track(i,n){if(n===0)delete S[i].site;S[i].state=n;save();refresh();note('Contact status updated')}
function pick(s){let v=S[detail];if(v?.site&&v.site!==s&&v.state>=2&&!confirm('Switch hospitals and reset the contact status for this study?'))return;if(!v||v.site!==s)S[detail]={site:s,state:1};save();draw(false);note('Hospital saved')}
function jump(k){phase=k;draw()}
function source(d,label='View official record'){return '<a class=source href="'+d.url+'" target=_blank rel=noopener>'+label+' ↗</a>'}
function study(){
let d=studies[detail],v=S[detail],s=v?.site,steps=['Understand the study','Find a hospital','Check eligibility','Get involved']
let checklist=[1,3,...optional().filter(i=>![8,9].includes(i))],missing=checklist.find(i=>!p[fields[i][0]]||!p[fields[i][0]].length)
let content=[
`<h3>What is being studied?</h3><p>${d.summary}</p><h3>What would I do?</h3><p>${d.visits}</p><aside>${d.question}</aside>`,
`<p>Study status and hospital openings can differ. Choose one hospital to save it with this study.</p>${sites(d).map(x=>`<button class="hospital ${s===x?'chosen':''}" onclick="pick('${x}')">${s===x?'✓ ':''}${hospitals[x].join(' · ')}<small>${d.status===0?'Check with team':statuses[d.status]}</small></button>`).join('')}<small>Selected locations from the registry. Choosing a different site restarts contact tracking.</small>`,
`<p>For discussion with the study team. These answers cannot confirm eligibility.</p><aside>${d.type} · ${d.setting} ${d.marker?' · '+d.marker:''}</aside>${checklist.filter(i=>p[fields[i][0]]).map(i=>profileRow(i)).join('')}${missing!==undefined?'<p>Optional question</p>'+btn(fields[missing][1],'ask('+missing+')','light'):''}`,
`<p>${s?hospitals[s].join(' · '):'Choose a hospital first or check the central study contact.'}</p>${!s?btn('Choose a hospital','jump(1)','light'):''}<h3>Contact the study coordinator</h3><p>Use the contact section in the registry. Ask your oncologist if a referral is needed. Have your pathology report, recent scans and treatment dates ready. Ask how to share them securely.</p>${source(d,'Find contact details')}<aside>Hello, I’m asking about ${d.name}${s?' at '+hospitals[s][0]:''}. Is my group open for screening? ${d.question}</aside><p>The team can review your information, explain screening and discuss risks and alternatives. Asking does not enrol you.</p>${s?btn(v.state===2?'I received a reply':v.state===3?'View saved studies':'I contacted the team',v.state===3?'go(2)':'track('+detail+','+(v.state===2?3:2)+')'):''}`][phase]
return `<div class=quiz><div class=between>${btn('← Results','leave()','plain')}${btn(v?'✓ Saved':'Save','toggle('+detail+')','light')}</div><h1>${d.name}</h1>${badge(d)} <small>${d.id} · ${source(d)}</small>${d.status===3?'<p>'+d.summary+'</p><p>'+d.visits+'</p>'+btn('Explore more studies','go(1)'):`<progress max=4 value=${phase+1}></progress><small>Step ${phase+1} of 4</small><h2>${steps[phase]}</h2>${content}<div class=actions>${phase<3?btn('Next · '+steps[phase+1],'jump('+(phase+1)+')'):''}${phase?btn('Back','jump('+(phase-1)+')','plain'):''}</div>`}</div>`}
function profileRow(i){return btn(labels[i]+'<b>'+([p[fields[i][0]]].flat().join(', ')||'Add')+' ›</b>','ask('+i+')','profileRow')}
function reset(){try{localStorage.removeItem(key);localStorage.removeItem('tw.last')}catch{}location.reload()}
function profile(){return `<h1>Profile</h1><p>Update answers for ${p.who==='Someone I care for'?'the person you care for':'your search'}. Medical details are optional.</p><div class=panel>${[0,1,2,3,...optional()].map(i=>profileRow(i)).join('')}</div><h3>Privacy on this device</h3><p>Anyone using this browser can see your answers. No account or email alerts are active.</p>${btn('Clear this profile','if(confirm(\'Delete this cancer profile and its saved studies on this browser?\'))reset()','light')}`}
function results(){
let list=studies.filter(d=>(all||!d.status)&&(!loc||d.sites.some(x=>hospitals[x][1]===loc))&&(!query.trim()||[d.name,d.id,d.type,d.kind,d.setting,...d.sites.map(x=>hospitals[x][0])].join(' ').toLowerCase().includes(query.trim().toLowerCase())))
return '<p>'+list.length+' '+(list.length===1?'study':'studies')+'</p>'+list.map(d=>card(d)).join('')+(!list.length?'<p>No matching listings. Check all statuses or broaden your search.</p>'+btn('Clear filters',"query=loc='';all=false;draw()",'light'):'')}
function list(){if(p.age==='Under 18')return '<h1>List of studies</h1><p>Use the paediatric search below and check age requirements with the study team.</p>';return `<h1>List of studies</h1><p>Selected studies for this cancer type. Recruitment labels reflect registry records. Ask each hospital about places.</p><div class=filters><input type=search aria-label="Search by study or hospital" placeholder="Study or hospital" oninput="query=this.value;$('#list').innerHTML=results()"><select aria-label="Location" onchange="loc=this.value;if(loc==='USA')all=true;draw(false)"><option value="">All locations</option>${[...new Set(studies.flatMap(d=>d.sites.map(x=>hospitals[x][1])))].sort().map(x=>'<option '+(x===loc?'selected':'')+'>'+x+'</option>').join('')}</select><label><input type=checkbox ${all?'checked':''} onchange="all=this.checked;draw(false)"> Show all studies</label></div><div id=list>${results()}</div>`}
function tracker(){return '<h1>Saved studies</h1>'+(db.paper?'<aside>Saved paper · <a class=source target=_blank href="https://www.nejm.org/doi/full/10.1056/NEJMoa2314390">CAR-T cells for recurrent glioblastoma ↗</a></aside>':'')+'<p>Keep track of your next conversation. Contact updates are yours to record.</p>'+(Object.keys(S).map(i=>card(studies[i])).join('')||'<aside>No studies saved yet. Save a study to keep it here.</aside>'+btn('Explore studies','go(1)'))}
function updates(){
let w=Object.keys(S).filter(i=>S[i].state===2)
let html=w.map(i=>'<div class=update>Have you heard back about '+studies[i].name+'? '+btn('Review','openStudy('+i+',3)','light')+'</div>').join('')
if(brain&&!db.muted.includes('paper')&&p.stage!=='Newly diagnosed'&&p.type==='Glioblastoma'&&p.age!=='Under 18')html+=`<details><summary>Research · CAR-T cells for recurrent glioblastoma</summary><p>In 2024, researchers reported on three people who received modified immune cells. Scans showed rapid tumour shrinkage, but the effect was temporary in two people. This small study cannot establish lasting benefit.</p><p>Ask your oncologist what larger studies have found.</p><a class=source href="https://www.nejm.org/doi/full/10.1056/NEJMoa2314390" target=_blank>Read paper ↗</a><div class=actions>${btn(db.paper?'✓ Paper saved':'Save paper','db.paper=!db.paper;save();draw(false)','light')}${btn('Dismiss',"db.muted.push('paper');db.paper=false;save();draw(false)",'plain')}</div></details>`
return html?'<h2>Updates</h2>'+html:''}
function recommendations(){
let young=p.age==='Under 18',unknown=p.type===uns
let list=studies.filter(d=>!d.status&&compatible(d)).sort((a,b)=>score(b)-score(a))
function score(d){return (nearby(d).length?2:0)+(d.kind===p.kind?5:0)+(d.marker&&d.marker===p.idh?3:0)+(d.kind==='Treatment'?1:0)}
let follow=Object.keys(S).filter(i=>!young).sort((a,b)=>(S[b].state===2)-(S[a].state===2))[0]
let extra=studies.filter(d=>d.status===1&&compatible(d)).sort((a,b)=>score(b)-score(a))
let overseas=!young&&(p.travel==='Include overseas'||!list.some(d=>d.kind==='Treatment'))
let more=optional().find(i=>!p[fields[i][0]]),unverified=studies.filter(d=>!brain&&d.status===2&&compatible(d))
return `<h1>Recommended</h1>
${follow!==undefined?`<div class=next><div><small>Next step · ${studies[follow].name}</small><b>${next[S[follow].state]}</b></div>${btn('Review →',S[follow].state===4?'go(1)':'openStudy('+follow+','+(S[follow].state===0?1:3)+')')}</div>`:''}
${young?'<p>Ask your paediatric oncology team about studies for children. Adult listings are excluded from these suggestions.</p>':`<p>Selected ${topic.toLowerCase()} research for discussion. Hospitals must confirm open places and eligibility.</p>
${[...list,...unverified].map(d=>card(d)).join('')||'<aside>No matching recruiting studies in this sample. Try a wider search below.</aside>'}
${more!==undefined?'<aside><small>Optional · Prepare for screening</small>'+btn(fields[more][1]+' →','ask('+more+')','plain')+'</aside>':''}
${extra.length?'<h2>Not yet open</h2>'+extra.map(d=>card(d)).join(''):''}
${brain&&overseas&&compatible(studies[7])?'<h2>International options</h2>'+card(studies[7]):''}
${updates()}`}
${registry()}`}
function registry(){
let term=subtypes.includes(p.type)||brain&&['Oligodendroglioma','Astrocytoma'].includes(p.type)?p.type:topic,child=p.age==='Under 18',au='https://clinicaltrials.gov/search?cond='+encodeURIComponent(term)+'&aggFilters=status:rec'+(child?',ages:child':''),region=({NSW:'New South Wales',VIC:'Victoria',ACT:'Australian Capital Territory',TAS:'Tasmania',NT:'Northern Territory',WA:'Western Australia',SA:'South Australia',QLD:'Queensland'})[p.state]
return `<div class=reg><b>Explore ${child?'paediatric ':''}studies on ClinicalTrials.gov</b><small>${term} · Recruiting</small><div class=actions>${region?'<a href="'+au+'&country=Australia&state='+encodeURIComponent(region)+'" target=_blank>'+p.state+' ↗</a>':''}<a href="${au}&country=Australia" target=_blank>Australia ↗</a><a href="${au}" target=_blank>Worldwide ↗</a></div></div>`}
let returning=db.done
function refresh(){draw(false)}
function draw(top=true){let html=quizMode?question(step):field!==null?question(field):detail!==null?study():`<div class=workspace><div class=side><div class=identity><b>${topic}</b><small>${p.state} · ${p.who==='Myself'?'My research':'Carer view'}</small></div><div class=tabs>${tabs.map((t,i)=>btn(t+(i===2?' ('+Object.keys(S).length+')':''),'go('+i+')',tab===i?'active':'')).join('')}</div><a class=swap href="../#types">Change cancer type ↗</a></div><div class=content>${[recommendations,list,tracker,profile][tab]()}${tab===1?registry():''}</div></div>`
main.innerHTML=html+(temporary?'<p>Storage unavailable. Changes may disappear on reload.</p>':'')
if($('#list'))$('input[type=search]').value=query
document.body.classList.toggle('portal',!!$('.workspace'));if(top)window.scrollTo(0,0)}
draw()

