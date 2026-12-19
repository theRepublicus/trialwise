function initPathways(){
Object.assign(hospitals,{
 z1:["Sydney Children’s Hospital, Randwick","NSW"],z2:["The Children’s Hospital at Westmead","NSW"],z3:["John Hunter Children’s Hospital","NSW"],z4:["Royal Children’s Hospital","VIC"],z5:["Monash Children’s Hospital","VIC"],z6:["Queensland Children’s Hospital","QLD"],z7:["Women’s and Children’s Hospital","SA"],z8:["Perth Children’s Hospital","WA"],z9:["Royal Hobart Hospital","TAS"],
 national:["Referral through your oncology team","Australia"], blood:["Monash Health","VIC"]
})
function pathway(id,name,sites,summary,visits,question,kind='Observational study'){
 const item={i:studies.length,id,name,sites,summary,visits,question,kind,status:2,type:topic,setting:'Ask your team to check the study criteria',broader:true}
 studies.push(item);return item
}
zero=pathway('ZERO','Zero Childhood Cancer',['z1','z2','z3','z4','z5','z6','z7','z8','z9'],'ZERO studies tumour changes to explore treatment options. Ask the child’s oncologist before a biopsy or surgery.','A paediatric oncologist can discuss testing a tumour sample and whether an existing sample can be used.','Can the paediatric oncology team check this diagnosis with ZERO before the next biopsy or surgery?','Paediatric research')
casp=pathway('CaSP','Omico Cancer Screening Program',['national'],'For people with advanced, incurable or poor-prognosis solid cancers. Researchers study tumour test results to look for possible treatment trials.','Your oncologist can check referral criteria and discuss tumour samples and follow-up. This study does not offer treatment itself.','Does my diagnosis meet the criteria for tumour testing through CaSP?')
lardr=pathway('LaRDR','Lymphoma and Related Diseases Registry',['national'],'This research follows care for adults newly diagnosed with lymphoma or chronic lymphocytic leukaemia.','Participating hospitals collect information about diagnosis, treatment and outcomes.','Does this hospital take part and is my diagnosis included?')
nbcr=pathway('NBCR','National Blood Cancer Registry',['blood'],'This Australian research registry studies blood cancer outcomes, including acute leukaemia.','Ask how the research team collects information about care and follow-up.','Is my blood cancer included, and can my hospital participate?')
mrdr=pathway('MRDR','Myeloma and Related Diseases Registry',['national'],'Researchers follow care and outcomes for adults with myeloma.','Participating hospitals record diagnoses, treatment and follow-up.','Does my hospital participate?')
}
let zero,casp,lardr,nbcr,mrdr
function general(){
 if(p.age==='Under 18')return zero
 if(slug==='lymphoma'||slug==='leukaemia'&&p.type===subtypes[2])return lardr
 if(slug==='multiple-myeloma')return mrdr
 return slug==='leukaemia'?nbcr:casp
}
function candidate(d){
 if(d.broader)return d===general()
 if(p.age==='Under 18')return false
 if(brain)return compatible(d)
 if(slug==='liver-cancer'&&p.age==='75 or older')return false
 const allowed={'skin-cancer':[1],leukaemia:[0],lymphoma:[1,2],'prostate-cancer':[1,2],'liver-cancer':[0,2],'pancreatic-cancer':[0],'lung-cancer':[0,2],'multiple-myeloma':[1,2]}
 return !allowed[slug]||p.type===uns||allowed[slug].includes(subtypes.indexOf(p.type))
}
function ranked(){
 return studies.filter(d=>!d.broader&&d.i!==7&&candidate(d)&&d.status!==3).sort((a,b)=>Number(!!nearby(b).length)-Number(!!nearby(a).length)||a.status-b.status||Number(b.kind===p.kind)-Number(a.kind===p.kind))
}
function suggestions(mode=0){
 const items=ranked(),local=items.filter(d=>nearby(d).length),away=items.filter(d=>!nearby(d).length)
 const show=rows=>rows.map(d=>card(d,mode)).join('')
 const region=p.state==='Outside Australia'?'Australian studies':'Interstate studies'
 const showAway=away.length&&(!local.some(d=>!d.status)||p.travel!=='My state')
 let html=local.length?'<h2>In '+p.state+'</h2>'+show(local):''
 if(showAway)html+='<h2>'+region+'</h2>'+(p.state!=='Outside Australia'&&!local.some(d=>!d.status)?'<p>No recruiting study listed here for '+safeText(p.state)+'. '+btn('Edit travel','ask(8)','plain')+'</p>':'')+show(away)
 if(!items.some(d=>!d.status)){
 const d=general()
 html+='<h2>'+(d===zero?'Paediatric research':d===nbcr&&!nearby(d).length?region:'Broader Australian research')+'</h2><p>'+(d===zero?'Confirm age and diagnosis with the team.':'Research only. No treatment offer.')+'</p>'+card(d,mode)
 }
 if(brain&&candidate(studies[7])&&(p.travel==='Include overseas'||!items.some(d=>!d.status&&d.kind==='Treatment')))html+='<h2>International research</h2>'+card(studies[7],mode)
 return html
}
function results(){
 let rows=studies.filter(d=>candidate(d)&&(all||!d.status)&&(!loc||d.sites.some(x=>hospitals[x][1]===loc))&&[d.name,d.id,d.type,d.kind,d.setting,...d.sites.map(x=>hospitals[x][0])].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>nearby(b).length-nearby(a).length)
 if(rows.length)return rows.map(d=>card(d)).join('')
 return '<aside><strong>0 studies match your filters.</strong> '+btn('Clear filters',"query=loc='';all=true;draw()",'plain')+'</aside><details><summary>Other studies outside these filters</summary>'+suggestions(1)+'</details>'
}
function recommendations(){
 const more=optional().find(i=>!p[fields[i][0]])
 return '<div class="between"><h1>Studies</h1>'+btn('Search & filter','go(1)','plain')+'</div><small>Quiz examples · Refresh date unknown. Study status only. Hospital places unconfirmed.</small>'+suggestions()+overview()+updates()+(more!==undefined&&p.age!=='Under 18'?'<aside><small>Optional</small>'+btn(fields[more][1]+' →','ask('+more+')','plain')+'</aside>':'')
}
