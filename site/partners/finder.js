'use strict'
const el=id=>document.getElementById(id)
const groups={NCT05866458:['early','Early breast cancer · Radiotherapy'],NCT07413939:['advanced','Advanced HER2-positive breast cancer']}
// Reuse the same primary records shown when the search cannot load.
const records=new Map(Array.from(document.querySelectorAll('#records a[data-study-id]'),
 a=>[a.dataset.studyId,a.href]))
const selected=new Set()
let studies=[],savedOnly=false
const date=value=>new Date(value+'T00:00:00Z').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
function node(parent,tag,label){
 const child=document.createElement(tag)
 child.textContent=label
 parent.append(child)
 return child
}
function link(parent,label,href){
 const a=node(parent,'a',label)
 a.href=href;a.target='_blank';a.rel='noopener noreferrer'
}
function hospitalGuide(parent){
 link(parent,'Check other hospitals ↗','../../breast-cancer-clinical-trials/#more-hospitals')
}
// Dated comparison from breast-cancer-clinical-trials/hospital-list-comparison.csv.
// Keep this separate from the current shortlist and its filters.
const comparisons={
 NCT05866458:{text:'Breast Cancer Trials listed 16 Australian sites (NSW 6, QLD 2, VIC 6, WA 2). Trialwise showed 5.',anchor:'hospitals-rosalie',name:'ROSALIE'},
 NCT07413939:{text:'ANZCTR listed 7 Australian sites (NSW 2, VIC 4, WA 1). Trialwise showed 1 in Victoria.',anchor:'hospitals-brenna',name:'BREnnA'}
}
function otherHospitals(entry,id,compact=false){
 if(!compact)node(entry,'b','Hospital missing from this list?')
 const comparison=comparisons[id]
 node(entry,'p','On 21 Dec 2026, '+comparison.text)
 if(!compact)node(entry,'p','Check the study record above for your state. Give the trials team the study ID and ask “Which hospital closest to me is taking people in my group? Do I need a referral?”')
 link(entry,comparison.name+' hospital list','https://trialwise.com.au/breast-cancer-clinical-trials/#'+comparison.anchor)
}
function clear(){
 el('state').value=el('focus').value=''
 savedOnly=false
 render(true)
}
function focusCard(card){
 const heading=card.querySelector('h3')
 heading.tabIndex=-1
 heading.focus()
}
function updateCount(total){
 el('count').textContent=total+(savedOnly?' saved': '')+(total===1?' study':' studies')
}
function render(move=false){
 const state=el('state').value,focus=el('focus').value
 const rows=studies.filter(t=>savedOnly?selected.has(t.id):
 (!focus||groups[t.id][0]===focus)&&(!state||t.sites.some(s=>s.state===state)))
 el('saved').textContent=savedOnly?'Back to search':'Saved ('+selected.size+')'
 el('saved').setAttribute('aria-pressed',String(savedOnly))
 el('print-saved').hidden=!savedOnly||!rows.length
 const list=el('list')
 list.replaceChildren()
 updateCount(rows.length)
 if(!rows.length){
  const box=node(list,'article','')
  node(box,'h3',savedOnly?'No studies saved yet':'No matches in this selection')
  node(box,'p',savedOnly?'Use Save beside a study to keep it here.':'A study may list hospitals in your state that are missing from these examples.')
  if(!savedOnly){
   hospitalGuide(box)
   node(box,'button','Show all studies').onclick=clear
   link(box,'Search ANZCTR ↗','https://www.anzctr.org.au/')
  }
 }
 for(const t of rows){
  const card=node(list,'article','')
  const top=node(card,'div','');top.className='top'
  node(top,'span',t.studyStatus)
  node(top,'small','Listing checked '+date(t.listingChecked))
  const title=window.studyBrief?.title(t)||t.name
  node(card,'h3',title)
  node(card,'strong',groups[t.id][1])
  const sites=t.sites.filter(s=>savedOnly||!state||s.state===state)
  const place=s=>s.name+' · '+s.state
  node(card,'p',place(sites[0])+(sites.length>1?' + '+(sites.length-1)+' more':''))
  const actions=node(card,'div','');actions.className='actions'
  const view=node(actions,'button','View study')
  const save=node(actions,'button','')
  function mark(){
   const isSaved=selected.has(t.id)
   save.textContent=savedOnly?'Remove':isSaved?'✓ Saved':'Save'
   if(!savedOnly)save.setAttribute('aria-pressed',String(isSaved))
   save.setAttribute('aria-label',(isSaved?'Remove from saved: ':'Save ')+title)
  }
  mark()
  save.onclick=()=>{
   if(selected.has(t.id))selected.delete(t.id);else selected.add(t.id)
   if(savedOnly){
    const neighbour=card.nextElementSibling||card.previousElementSibling
    if(!neighbour)return render(true)
    // Leave the other study open and avoid putting focus on another Remove button.
    card.remove()
    updateCount(selected.size)
    focusCard(neighbour)
    return
   }
   mark();el('saved').textContent='Saved ('+selected.size+')'
  }
  const detail=node(card,'div','');detail.hidden=true;detail.id=t.id
  view.setAttribute('aria-controls',t.id);view.setAttribute('aria-expanded','false')
  view.onclick=()=>{
   detail.hidden=!detail.hidden
   view.setAttribute('aria-expanded',String(!detail.hidden))
   view.textContent=detail.hidden?'View study':'Hide details'
  }
  if(window.studyBrief){
   studyBrief.summary(detail,t)
   studyBrief.steps(detail,t,false)
  }else node(detail,'p',t.summary)
  node(detail,'strong','Selected hospitals · openings unconfirmed')
  const locations=node(detail,'ul','')
  t.sites.forEach(s=>node(locations,'li',place(s)))
  link(detail,'Original source · '+t.id+' ↗',t.sourceURL)
  const record=records.get(t.id)
  if(record&&record!==t.sourceURL)link(detail,'ANZCTR record · '+t.id+' ↗',record)
  hospitalGuide(detail)
  link(detail,'Trialwise summary ↗',t.citationURL)
 }
 if(move){
  const target=savedOnly&&!rows.length?'saved':'count'
  el(target).focus()
 }
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();savedOnly=false;render(true)}
for(const id of ['state','focus'])el(id).onchange=()=>{savedOnly=false;render()}
el('saved').onclick=()=>{
 savedOnly=!savedOnly
 render(savedOnly)
 if(!savedOnly)focusCard(el('list').firstElementChild)
}
// Do not include saved selections when a containing page initiates printing.
let printingFinder=false
function printFinder(){
 printingFinder=true
 try{window.print()}finally{printingFinder=false}
}
el('print').onclick=el('print-saved').onclick=printFinder
window.onbeforeprint=()=>{
 const paper=el('paper');paper.replaceChildren()
 if(!document.body.classList.contains('finder-ready')||(window.top!==window&&!printingFinder))return
 node(paper,'h2','Questions for my appointment')
 paper.append(document.querySelector('.questions ul').cloneNode(true))
 if(!selected.size){
  node(paper,'h3','Find a study to discuss')
  link(paper,'Australian breast cancer trials and hospitals','https://trialwise.com.au/breast-cancer-clinical-trials/#studies')
  node(paper,'p','Copy the study ID from the guide. Give it to the hospital’s trials team and ask “Are you taking people in my study group? Do I need a referral?”')
  for(const label of ['Study ID','Hospital','Who to call','Next step']){
   node(paper,'p',label).className='contact-line'
  }
  node(paper,'small','The guide lists selected studies. Only the study team can confirm places and eligibility. Keep this copy private.')
  return
 }
 for(const t of studies.filter(t=>selected.has(t.id))){
  const entry=node(paper,'article','')
  node(entry,'h3',window.studyBrief?.title(t)||groups[t.id][1])
  node(entry,'strong',t.name+' · '+t.id)
  node(entry,'p',t.studyStatus+' · Listing checked '+date(t.listingChecked)+' · Hospital openings and eligibility unconfirmed.')
  node(entry,'b','Tick the hospitals to ask about')
  const sites=node(entry,'ul','')
  t.sites.forEach(site=>node(sites,'li',site.name+' ('+site.state+')'))
  node(entry,'p','Who should I call?').className='contact-line'
  const section=t.id==='NCT05866458'?'Participate in the ROSALIE clinical trial':'Recruitment hospital'
  link(entry,'Study record · Look for “'+section+'”',records.get(t.id)||t.sourceURL)
  if(comparisons[t.id])otherHospitals(entry,t.id,selected.size>1)
  link(entry,'If the record won’t open, see the breast cancer guide',t.citationURL)
 }
 if(selected.size>1)node(paper,'p','For each study ID, ask which nearby hospital is taking people in your group and whether you need a referral.')
 node(paper,'small','Selected studies only. Study records may list other sites. Keep this copy private.')
}
window.onafterprint=()=>el('paper').replaceChildren()
// Keep the source links and appointment questions usable until search is ready.
fetch('../../study-index.json',{credentials:'omit',referrerPolicy:'no-referrer'})
 .then(r=>{
  if(!r.ok)throw Error()
  return r.json()
 }).then(data=>{
  studies=data.studies.filter(t=>t.slug==='breast-cancer'&&Object.hasOwn(groups,t.id))
  if(!studies.length)throw Error()
  const fallback=el('records')
  const active=document.activeElement
  const reading=fallback.contains(active)
  const position=reading && active.getBoundingClientRect()
  render()
  document.querySelectorAll('form,.bar,#print,#save-info').forEach(part=>part.hidden=false)
  // A slow response can arrive while someone is tabbing through the source links.
  // Keep those links in the tab order until the reader chooses to move to search.
  if(reading){
   // Update the introduction in place so the guide link itself keeps focus.
   const intro=fallback.querySelector('p').firstChild
   if(intro.nodeType===Node.TEXT_NODE)intro.data='Study filters are ready. Open a source below or '
   const jump=node(fallback,'button','Go to study filters')
   jump.type='button'
   jump.onclick=()=>{
    fallback.hidden=true
    el('state').focus()
   }
   // Compensate for results inserted above the link within this document only.
   if(position.bottom>0 && position.top<innerHeight){
    window.scrollBy(0,active.getBoundingClientRect().top-position.top)
   }
  }else fallback.hidden=true
  document.body.classList.add('finder-ready')
 }).catch(()=>{
  el('list').replaceChildren()
  el('records-heading').textContent='Search unavailable · Read the study records'
 })
