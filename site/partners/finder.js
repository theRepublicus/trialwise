'use strict'
const el=id=>document.getElementById(id)
const groups={NCT05866458:['early','Early breast cancer · Radiotherapy'],NCT07413939:['advanced','Advanced HER2-positive breast cancer']}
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
function clear(){
 el('state').value=el('focus').value=''
 savedOnly=false
 render(true)
}
function render(move=false){
 const state=el('state').value,focus=el('focus').value
 const rows=studies.filter(t=>savedOnly?selected.has(t.id):
 (!focus||groups[t.id][0]===focus)&&(!state||t.sites.some(s=>s.state===state)))
 el('saved').textContent=savedOnly?'Back to search':'Saved ('+selected.size+')'
 el('saved').setAttribute('aria-pressed',String(savedOnly))
 const list=el('list')
 list.replaceChildren()
 el('count').textContent=rows.length+(savedOnly?' saved': '')+(rows.length===1?' study':' studies')
 if(move)el('count').focus()
 if(!rows.length){
  const box=node(list,'article','')
  node(box,'h3',savedOnly?'No studies saved yet':'No matches in this selection')
  node(box,'p',savedOnly?'Use Save beside a study to keep it here.':'Other studies may be available. Try another state or search the national registry.')
  node(box,'button','Show all studies').onclick=clear
  if(!savedOnly)link(box,'Search ANZCTR ↗','https://www.anzctr.org.au/')
 }
 for(const t of rows){
  const card=node(list,'article','')
  const top=node(card,'div','');top.className='top'
  node(top,'span',t.studyStatus)
  node(top,'small','Listing checked '+date(t.listingChecked))
  node(card,'h3',t.name)
  node(card,'strong',groups[t.id][1])
  const sites=t.sites.filter(s=>savedOnly||!state||s.state===state)
  const place=s=>s.name+' · '+s.state
  node(card,'p',place(sites[0])+(sites.length>1?' + '+(sites.length-1)+' more':''))
  const actions=node(card,'div','');actions.className='actions'
  const view=node(actions,'button','View study')
  const save=node(actions,'button','')
  function mark(){
   save.textContent=selected.has(t.id)?'✓ Saved':'Save'
   save.setAttribute('aria-pressed',String(selected.has(t.id)))
   save.setAttribute('aria-label',(selected.has(t.id)?'Remove from saved: ':'Save ')+t.name)
  }
  mark()
  save.onclick=()=>{
   if(selected.has(t.id))selected.delete(t.id);else selected.add(t.id)
   if(savedOnly)return render(true)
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
  node(detail,'strong','All listed sites · openings unconfirmed')
  const locations=node(detail,'ul','')
  t.sites.forEach(s=>node(locations,'li',place(s)))
  link(detail,'Original source · '+t.id+' ↗',t.sourceURL)
  link(detail,'Trialwise summary ↗',t.citationURL)
 }
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();savedOnly=false;render(true)}
for(const id of ['state','focus'])el(id).onchange=()=>{savedOnly=false;render()}
el('saved').onclick=()=>{savedOnly=!savedOnly;render(true)}
el('print').onclick=()=>window.print()
window.onbeforeprint=()=>{
 const paper=el('paper');paper.replaceChildren()
 node(paper,'h2','Questions for my appointment')
 paper.append(document.querySelector('.questions ul').cloneNode(true))
 for(const t of studies.filter(t=>selected.has(t.id))){
  node(paper,'h3',t.name+' · '+t.id)
  node(paper,'p',t.studyStatus+' · Listing checked '+date(t.listingChecked)+' · Hospital openings and eligibility unconfirmed.')
  node(paper,'p',t.sites.map(s=>s.name+' ('+s.state+')').join(', '))
  node(paper,'p',t.citationURL)
 }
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
  render()
  document.querySelectorAll('form,.bar,#print,#save-info').forEach(part=>part.hidden=false)
  el('records').hidden=true
  document.body.classList.add('finder-ready')
 }).catch(()=>{
  el('list').replaceChildren()
  el('records-heading').textContent='Search unavailable · Read the study records'
 })
