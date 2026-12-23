const areas={"Sydney":["NSW",567.3,382.9],"Orange":["NSW",539.1,374.2],"Albury":["NSW",509.8,416.2],"Wollongong":["NSW",563.1,391.4],"Newcastle":["NSW",575.1,368.9],"Lismore":["NSW",595.2,307.1],"Canberra":["ACT",539.5,404.2],"Darwin":["NT",294.5,61.9],"Melbourne":["VIC",483.7,442.2],"Ballarat":["VIC",468.8,438.4],"Geelong":["VIC",475.6,447.2],"Shepparton":["VIC",489.6,420.7],"Traralgon":["VIC",504.8,447.8],"Townsville":["QLD",508.5,163.9],"Brisbane":["QLD",591.8,287.0],"Gold Coast":["QLD",596.8,295.0],"Sunshine Coast":["QLD",592.6,274.8],"Gympie":["QLD",586.8,267.9],"Adelaide":["SA",398.4,398.9],"Perth":["WA",93.7,354.2],"Launceston":["TAS",512.9,496.6],"Hobart":["TAS",515.4,518.2]};
const el=id=>document.getElementById(id),{studies,locations,date:snapshotDate}=JSON.parse(el('dataset').textContent)
const distinct=rows=>new Set(rows.map(r=>r[0])).size
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
const city=el('city'),state=el('state'),query=el('query'),cancer=el('cancer'),recruit=el('recruit')
const labels={
 Darwin:[303,29],Perth:[95,393],Adelaide:[319,429],Townsville:[616,93],Gympie:[699,139],'Sunshine Coast':[699,171],Brisbane:[699,203],'Gold Coast':[699,235],Lismore:[699,267],Newcastle:[699,299],Sydney:[699,331],Wollongong:[699,363],Canberra:[699,395],Albury:[699,427],Traralgon:[699,459],Launceston:[699,499],Hobart:[699,532],Melbourne:[409,533],Geelong:[323,494],Ballarat:[298,458],Shepparton:[414,375],Orange:[503,303]}
function drawMap(rows){
 el('pins').innerHTML=Object.entries(areas).map(([name,[st,x,y]])=>{
  const n=distinct(rows.filter(r=>r[2]===name))
  if(!n)return ''
  const [tx,ty]=labels[name],w=name.length*9+43
  return '<g class="pin" data-area="'+name+'" tabindex="0" role="button" aria-label="'+name+', '+n+' studies" aria-pressed="'+(city.value===name)+'"><path d="M'+x+' '+y+'L'+tx+' '+ty+'"/><circle cx="'+x+'" cy="'+y+'" r="5"/><rect x="'+(tx-w/2)+'" y="'+(ty-13)+'" width="'+w+'" height="26" rx="13"/><text x="'+tx+'" y="'+(ty+5)+'">'+name+' · '+n+'</text></g>'
 }).join('')
}
// A printed ID refers to the whole snapshot, independent of the current map filters.
const record=document.createElement('div')
record.id='study-record'
record.setAttribute('role','status')
const showSites=document.createElement('button')
showSites.type='button'
showSites.textContent='Clear filters and keep this ID'
showSites.onclick=()=>{
 const id=query.value
 clearAll()
 query.value=id
 update()
 el('count').focus()
}
query.closest('label').after(record,showSites)
function showRecord(q,hasSites){
 record.replaceChildren()
 const id=q.toUpperCase()
 const match=Object.prototype.hasOwnProperty.call(studies,id)
 showSites.hidden=!match||hasSites
 if(!match)return
 const link=document.createElement('a')
 link.href=studies[id].source
 link.rel='noreferrer'
 link.textContent='Open '+id+' on ANZCTR ↗'
 record.append(link,document.createTextNode(studies[id].title))
 if(!hasSites)record.append(document.createElement('br'),'Map filters hide this study’s sites.')
}
// Only the existing area comparison decides which map records can return to it.
let syncMapComparison=()=>{}
function update(expanded=false){
 const showAll=expanded===true

 for(const opt of city.options)opt.disabled=!!(opt.value&&state.value&&areas[opt.value][0]!==state.value)
 if(city.selectedOptions[0]?.disabled)city.value=''
 const q=norm(query.value)
 el('refine').querySelector('summary').textContent=[cancer.value,state.value,city.value].filter(Boolean).join(' · ')||'Filter by cancer, state or area'
 const all=locations.filter(([id,st,area,sub,pc,site])=>
 (!state.value||st===state.value)&&(!cancer.value||studies[id].cancer===cancer.value)&&(!recruit.checked||studies[id].status==='Recruiting')&&
 (!q||(/^\d{4}$/.test(q)?pc===q:[id,area,sub,pc,site,studies[id].agent].some(v=>norm(v).includes(q)))))
 drawMap(all)
 const list=all.filter(r=>!city.value||city.value===r[2])
 const ids=[...new Set(list.map(r=>r[0]))].sort((a,b)=>(studies[b].status==='Recruiting')-(studies[a].status==='Recruiting')||studies[a].cancer.localeCompare(studies[b].cancer))
 showRecord(q,list.length>0)
 el('count').textContent=(city.value||state.value||'Australia')+' · '+ids.length+(ids.length===1?' study':' studies')+' · '+list.length+(list.length===1?' entry':' entries')
 el('more').hidden=ids.length<=6||showAll
 el('city-buttons').replaceChildren()
 for(const pin of el('pins').children){
   const button=document.createElement('button')
   button.dataset.area=pin.dataset.area
   button.textContent=pin.getAttribute('aria-label')
   button.setAttribute('aria-pressed',pin.getAttribute('aria-pressed'))
   el('city-buttons').append(button)
   if(compact.matches)pin.setAttribute('tabindex','-1')
 }
 el('results').innerHTML=ids.slice(0,showAll?ids.length:6).map((id,i)=>{
 const t=studies[id],sites=list.filter(r=>r[0]===id).sort((a,b)=>a[1].localeCompare(b[1])||a[3].localeCompare(b[3]))
 return '<details data-map-study="'+esc(id)+'" '+(i===0||ids.length<4?'open':'')+'><summary><small>'+t.cancer+' · '+t.status+'</small>'+esc(t.agent)+' ('+sites.length+')</summary><ul>'+sites.map(([,st,area,sub,pc,site])=>'<li><strong>'+esc(site)+'</strong><br>'+esc(sub)+' · '+st+' '+pc+'</li>').join('')+'</ul><a href="'+esc(t.source)+'">'+id+' · Registry & contacts ↗</a>'
   +(sites.some(r=>r[5].startsWith('Unnamed site '))?'<p><a href="#unnamed-sites">How to confirm this location</a></p>':'')+'</details>'
 }).join('')||(showSites.hidden
   ? '<p>No matches in this sample. Clear a filter or search for a nearby area. <a href="#hospital-names">Try a shorter hospital name</a>.</p>'
   : '<p>No sites for this ID match the current filters.</p>')
 syncMapComparison()
 el('results').scrollTop=0
}
function clearAll(){city.value=state.value=query.value=cancer.value='';recruit.checked=false}
for(const input of [cancer,state,city,query,recruit])input.addEventListener('input',update)
el('reset').onclick=()=>{clearAll();update()}
function pick(event){
 const pin=event.target.closest('[data-area]')
 if(!pin)return
 const name=pin.dataset.area
 city.value=city.value===name?'':name
 update()
 if(!compact.matches)el('pins').querySelector('[data-area="'+name+'"]')?.focus({preventScroll:true})
 if(compact.matches){el('count').tabIndex=-1;el('count').focus()}
}
el('pins').onclick=pick
el('pins').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}}
document.querySelectorAll('[data-pc],[data-id],[data-state]').forEach(a=>a.onclick=()=>{
 clearAll();query.value=a.dataset.pc||a.dataset.id||'';state.value=a.dataset.state||'';update()
})
const areaExample=document.querySelector('#area-studies [data-example]')
if(areaExample){
 areaExample.hidden=false
 areaExample.onclick=()=>{
  clearAll()
  query.value=areaExample.dataset.example
  city.value='Sydney'
  update()
 }
}
const hospitalExample=document.querySelector('#hospital-names [data-hospital]')
if(hospitalExample){
 hospitalExample.hidden=false
 hospitalExample.onclick=()=>{
  clearAll()
  query.value=hospitalExample.dataset.hospital
  update(true)
 }
}
document.querySelector('#unnamed-sites [data-id]')?.removeAttribute('hidden')
el('pc').oninput=()=>{
 const q=el('pc').value.trim()
 let n=0
 for(const a of document.querySelectorAll('[data-pc]')){
  a.hidden=!a.dataset.pc.startsWith(q);if(!a.hidden)n++
 }
 el('pcstatus').textContent=n?n+(n===1?' postcode.':' postcodes.')+' Select a result to see its sites on the map.':'No postcode match in this sample. Search an area on the map instead.'
}
function pipeline(){
 let n=0
 document.querySelectorAll('[data-type]').forEach(card=>{
 card.hidden=!!((el('focus').value&&card.dataset.type!==el('focus').value)||(el('active').checked&&card.dataset.open!=='1'))
 if(!card.hidden)n++
 })
 el('shown').textContent=n?n+(n===1?' study':' studies'):'No matching studies. Clear a filter to see more.'
}
el('focus').onchange=el('active').onchange=pipeline
el('print').onclick=()=>{document.body.classList.add('only');window.print()}
el('reportprint').onclick=()=>{document.body.classList.remove('only');window.print()}
window.addEventListener('afterprint',()=>document.body.classList.remove('only'))
// Print the two cited examples directly, independent of the live finder selection.
for(const link of document.querySelectorAll('[data-braf-example]')){
 const button=document.createElement('button')
 button.type='button'
 button.textContent='Print both BRAF examples'
 button.onclick=()=>{
   document.body.classList.add('braf-only')
   window.addEventListener('afterprint',()=>{
     document.body.classList.remove('braf-only')
     const media=window.matchMedia('print')
     const restore=()=>button.focus({preventScroll:true})
     if(media.matches)media.addEventListener('change',restore,{once:true})
     else restore()
   },{once:true})
   window.print()
 }
 link.after(button)
}
const compact=matchMedia('(max-width:849px)')
function layout(){
 el('aus').setAttribute('aria-hidden',String(compact.matches))
 el('graphic').hidden=compact.matches
 el('map-toggle').textContent='Show city map'
 el('map-toggle').setAttribute('aria-expanded','false')
 update()
}
el('map-toggle').onclick=()=>{
 const box=el('graphic');box.hidden=!box.hidden
 el('map-toggle').textContent=box.hidden?'Show city map':'Hide city map'
 el('map-toggle').setAttribute('aria-expanded',String(!box.hidden))
}
el('city-buttons').onclick=pick
el('more').onclick=()=>{update(true);el('results').children[6]?.querySelector('summary')?.focus()}
compact.addEventListener('change',layout)
layout();pipeline()

// Reuse the report snapshot. Count each registry ID once within each jurisdiction.
;(() => {
 const category=el('obs-category'), bars=el('obs-bars')
 for(const name of [...new Set(Object.values(studies).map(s=>s.cancer))].sort())
   category.add(new Option(name,name))
 function compare(){
   const ids=Object.keys(studies).filter(id=>!category.value||studies[id].cancer===category.value)
   const rows=['ACT','NSW','NT','QLD','SA','TAS','VIC','WA'].map(code=>{
     const found=ids.filter(id=>locations.some(r=>r[0]===id && r[1]===code))
     return {code,found}
   }).sort((a,b)=>b.found.length-a.found.length)
   const multiple=ids.filter(id=>rows.filter(r=>r.found.includes(id)).length>1).length
   const places=rows.filter(r=>r.found.length).length
   const spread=ids.length===1
     ? (multiple ? 'This study listed sites in several states or territories.' : 'This study listed sites in one state or territory.')
     : multiple+' of '+ids.length+' studies listed sites in more than one state or territory.'
   el('obs-total').textContent=places+' of 8 states and territories represented. '+spread
   bars.replaceChildren()
   for(const {code,found} of rows){
     const row=document.createElement(found.length?'details':'div')
     const line=document.createElement(found.length?'summary':'div')
     line.className='obs-line'
     line.innerHTML='<strong>'+code+'</strong><span aria-hidden="true"><i style="width:'+100*found.length/ids.length+'%"></i></span><b>'+found.length+' / '+ids.length+'</b>'
     row.append(line)
     for(const id of found){
       const a=document.createElement('a')
       a.href=studies[id].source
       a.textContent=studies[id].title+' · '+id+' ↗'
       a.rel='noreferrer'
       row.append(a)
     }
     bars.append(row)
   }
 }
 category.onchange=compare
 compare()
 el('obs-tools').hidden=false
})()

// Compare areas within this snapshot only. Do not combine the wider public index.
;(()=>{
 function siteLabel([,,,suburb,,label]){
   return label.startsWith('Unnamed site ')?label+' · '+suburb:label
 }
 const printButton=el('print-areas'),sheet=el('area-sheet')
 const first=el('area-one'),second=el('area-two'),category=el('area-cancer')
 const available=Object.keys(areas).filter(a=>locations.some(r=>r[2]===a)).sort()
 for(const select of [first,second]){
   for(const a of available)select.add(new Option(a+' · '+areas[a][0],a))
 }
 first.value='Sydney'
 second.value='Melbourne'
 for(const label of [...new Set(Object.values(studies).map(s=>s.cancer))].sort())
   category.add(new Option(label,label))
 function item(parent,tag,content){
   const node=document.createElement(tag)
   node.textContent=content
   parent.append(node)
   return node
 }
 // Cross-navigation stays within the same dated sample and never changes either area.
 function focusStudy(detail){
   detail.open=true
   const summary=detail.querySelector('summary')
   summary.focus({preventScroll:true})
   summary.scrollIntoView({block:'start'})
 }
 function showMapStudy(id){
   // "All map sites" explicitly replaces the map search and clears its filters.
   clearAll()
   query.value=id
   update()
   const result=[...el('results').querySelectorAll('details[data-map-study]')]
     .find(detail=>detail.dataset.mapStudy===id)
   if(result)focusStudy(result)
 }
 syncMapComparison=()=>{
   const compared=new Map([...el('area-lists').querySelectorAll('details[data-study]')]
     .map(detail=>[detail.dataset.study,detail]))
   for(const result of el('results').querySelectorAll('details[data-map-study]')){
     const id=result.dataset.mapStudy,target=compared.get(id)
     let button=result.querySelector('.map-to-area')
     if(!target){
       button?.remove()
       continue
     }
     if(!button){
       button=item(result,'button','Show in area comparison')
       button.type='button'
       button.className='map-to-area'
     }
     button.setAttribute('aria-label','Show in area comparison · '+id+' · '+first.value+' and '+second.value)
     button.onclick=()=>focusStudy(target)
   }
 }
 // A preview belongs to one study. Keep the pair, undo history and print sheet intact.
 function otherAreas(detail,id,a,b){
   const sites=new Map()
   for(const row of locations){
     const area=row[2]
     if(row[0]!==id||area===a||area===b||!available.includes(area))continue
     if(!sites.has(area))sites.set(area,new Set())
     sites.get(area).add(siteLabel(row))
   }
   const box=item(detail,'div','')
   box.className='study-areas'
   if(!sites.size){
     box.textContent='No other areas listed for this study in the sample.'
     return
   }
   const label=item(box,'label','Other areas for this study')
   const select=item(label,'select','')
   select.setAttribute('aria-label',label.textContent+' · '+id)
   select.autocomplete='off'
   select.add(new Option('Choose an area',''))
   for(const area of [...sites.keys()].sort())
     select.add(new Option(area+' · '+areas[area][0],area))
   const preview=item(box,'div','')
   preview.setAttribute('role','status')
   preview.setAttribute('aria-atomic','true')
   // Keep actions outside the live status. Only an explicit swap changes the sheet.
   const actions=item(box,'div','')
   actions.className='area-swap'
   select.onchange=()=>{
     preview.replaceChildren()
     actions.replaceChildren()
     if(!select.value)return
     const list=item(preview,'ul','')
     for(const site of sites.get(select.value))item(list,'li',site)
     item(preview,'small','Preview only. Confirm local openings with the study team. To print this area, replace one below.')
     const next=select.value
     for(const area of [a,b]){
       const button=item(actions,'button','Replace '+area+' with '+next)
       button.type='button'
       button.onclick=()=>changePair(area===a?next:a,area===b?next:b)
     }
   }
 }
 // Build the print table on demand so unopened screen details remain untouched.
 let printOrigin=null
 function printAreas(a,b,rows,ids,{sharedCount,single=false}){
   const date=new Intl.DateTimeFormat('en-AU',{dateStyle:'long',timeZone:'UTC'}).format(new Date(snapshotDate))
   const sample=Object.values(studies).filter(s=>!category.value||s.cancer===category.value)
   sheet.replaceChildren()
   item(sheet,'h2','Trialwise Australia · '+a+' and '+b)
   const label=single?'One study · '+studies[ids[0]].cancer:(category.value||'All cancer categories')
   if(!single)item(sheet,'p','Studies across the two areas · '+ids.length+' of '+sample.length+' in this selection · '+sharedCount+' listed in both')
   const table=item(sheet,'table','')
   item(table,'caption','Listed sites by study · Open a study ID for its registry record')
   const header=item(table,'thead','')
   // Keep the snapshot and limits with the column headings on loose printed pages.
   const context=item(item(header,'tr',''),'td','')
   context.colSpan=3
   item(context,'strong','Trialwise · '+label+' · ANZCTR snapshot · '+date)
   item(context,'div','Full sample · '+Object.keys(studies).length+' selected studies across all statuses. A dash means no site listed here in this sample.')
   item(context,'div','A listing cannot confirm local openings or eligibility.')
   item(context,'div','From a paper copy, enter the full study ID at trialwise.com.au/australian-clinical-trials-report/#query')
   const head=item(header,'tr','')
   for(const label of ['Study and source',a+' · '+areas[a][0],b+' · '+areas[b][0]])
     item(head,'th',label).scope='col'
   const body=item(table,'tbody','')
   for(const id of ids){
     const tr=item(body,'tr','')
     const study=item(tr,'th',studies[id].title)
     study.scope='row'
     const link=item(study,'a',id)
     link.href=studies[id].source
     link.rel='noreferrer'
     for(const area of [a,b]){
       const sites=new Set(rows.filter(r=>r[0]===id&&r[2]===area).map(siteLabel))
       const cell=item(tr,'td',sites.size?'':'—')
       for(const site of sites)item(cell,'div',site)
     }
   }
   if(single)item(sheet,'p','Registry record · '+studies[ids[0]].source).className='area-source'
   const notes=item(sheet,'div','')
   notes.className='area-notes'
   item(notes,'h3','Questions for the study team')
   // A long comparison can leave the questions on their own page.
   if(!single)item(notes,'strong',a+' and '+b+' · '+label+' · '+date)
   for(const question of ['Which sites are accepting people for my group?', 'Which visits need travel and which campus would I visit?', 'Which costs are covered and what would I pay?'])
     item(notes,'p',question)
   const url='https://trialwise.com.au/australian-clinical-trials-report/#areas'
   item(notes,'a',url).href=url
   printOrigin=document.activeElement
   document.body.classList.add('areas-only')
   window.print()
 }
 window.addEventListener('afterprint',()=>{
   document.body.classList.remove('areas-only')
   sheet.replaceChildren()
   // The button is hidden in print layout. Some browsers restore screen media later.
   const origin=printOrigin
   printOrigin=null
   if(!origin||!el('areas').contains(origin))return
   const media=window.matchMedia('print')
   const restoreFocus=()=>origin.focus({preventScroll:true})
   if(media.matches)media.addEventListener('change',restoreFocus,{once:true})
   else restoreFocus()
 })
 function compareAreas(openStudies=new Set()){
   const a=first.value,b=second.value
   printButton.hidden=true
   printButton.onclick=null
   const holder=el('area-lists')
   holder.replaceChildren()
   const rows=locations.filter(r=>!category.value||studies[r[0]].cancer===category.value)
   const unmapped=rows.filter(r=>!available.includes(r[2])).length
   const noPostcode=rows.filter(r=>!r[4]).length
   el('area-scope').textContent=unmapped+' of '+rows.length+' location rows lack a map area. '+noPostcode+' of '+rows.length+' lack a reliable postcode. Area counts include rows with a known area even when the postcode is missing.'
   if(a===b){
     el('area-summary').textContent='Choose two different areas.'
     return
   }
   const idsFor=area=>new Set(rows.filter(r=>r[2]===area).map(r=>r[0]))
   const left=idsFor(a),right=idsFor(b)
   const shared=[...left].filter(id=>right.has(id))
   const count=left.size+right.size-shared.length
   function alternatives(replaceFirst){
     const keep=replaceFirst?b:a
     const keptIds=replaceFirst?right:left
     const options=available.filter(area=>area!==keep).map(area=>[area,idsFor(area)]).filter(([,ids])=>ids.size)
     if(!options.length){
       item(holder,'p','No other area lists this category in the sample.').className='area-single'
       return
     }
     const panel=item(holder,'div','')
     panel.className='area-alternatives'
     if(count){
       panel.setAttribute('role','group')
       panel.setAttribute('aria-labelledby','area-replace')
       item(panel,'strong','Keep '+keep+' and replace '+(replaceFirst?a:b)).id='area-replace'
       item(panel,'p','The second line shows how many studies are also listed in '+keep+'. Counts include all study statuses. Confirm openings before travelling.')
     }else{
       item(panel,'h3','Compare '+keep+' with another area')
       item(panel,'p','Choose a new second area. Counts include all study statuses. Check with the study team before travelling.')
     }
     const choices=item(panel,'div','')
     for(const [area,ids] of options){
       const n=ids.size
       const label=area+' · '+areas[area][0]+' · '+n+(n===1?' study':' studies')
       const button=item(choices,'button',label)
       button.type='button'
       let name=label
       if(keptIds.size){
         const overlap=[...ids].filter(id=>keptIds.has(id)).length
         const detail=overlap+' in both areas'
         item(button,'span',detail)
         name+=', '+detail
       }
       button.setAttribute('aria-label',name+', compare with '+keep)
       button.onclick=()=>changePair(replaceFirst?area:a,replaceFirst?b:area)
     }
   }
   if(!count){
     const hasOptions=rows.some(r=>available.includes(r[2]))
     el('area-summary').textContent='No listings for '+category.value+' in '+a+' or '+b+' in this sample. '+
       (hasOptions?'Other areas are listed below.':'Try another cancer category.')
     if(hasOptions)alternatives(false)
     return
   }
   el('area-summary').textContent=count+' distinct '+(count===1?'study':'studies')+' across these areas · '+a+' '+left.size+' · '+b+' '+right.size
   function group(title,ids,places){
     const box=item(holder,'div','')
     item(box,'h3',title+' ('+ids.length+')')
     if(!ids.length)item(box,'p','No listings in this sample.')
     for(const id of ids){
       const study=studies[id]
       const detail=item(box,'details','')
       detail.dataset.study=id
       detail.open=openStudies.has(id)
       item(detail,'summary',study.title)
       for(const place of places){
         item(detail,'strong',place)
         const list=item(detail,'ul','')
         for(const site of new Set(rows.filter(r=>r[0]===id&&r[2]===place).map(siteLabel)))
           item(list,'li',site)
       }
       const link=item(detail,'a',id+' · Registry source ↗')
       link.href=study.source
       link.rel='noreferrer'
       const printOne=item(detail,'button','Print this study')
       printOne.type='button'
       printOne.className='print-study'
       printOne.setAttribute('aria-label','Print this study · '+id+' · '+a+' and '+b)
       printOne.onclick=()=>printAreas(a,b,rows,[id],{single:true})
       const mapButton=item(detail,'button','Show all map sites')
       mapButton.type='button'
       mapButton.className='area-to-map'
       mapButton.setAttribute('aria-label','Show all map sites · '+id)
       mapButton.onclick=()=>showMapStudy(id)
       // Build the extra controls only for studies the reader opens.
       if(detail.open)otherAreas(detail,id,a,b)
       else detail.addEventListener('toggle',()=>otherAreas(detail,id,a,b),{once:true})
     }
   }
   const leftOnly=[...left].filter(id=>!right.has(id))
   const rightOnly=[...right].filter(id=>!left.has(id))
   if(!left.size||!right.size){
     const place=left.size?a:b
     group(place+' listings',left.size?leftOnly:rightOnly,[place])
     holder.firstElementChild.className='area-single'
     alternatives(!left.size)
   }else{
     group('Both areas',shared,[a,b])
     group(a+' only',leftOnly,[a])
     group(b+' only',rightOnly,[b])
   }
   printButton.hidden=false
   printButton.onclick=()=>printAreas(a,b,rows,[...shared,...leftOnly,...rightOnly],{sharedCount:shared.length})
 }
 // Keep one prior pair in this tab. Manual first-area or category changes start over.
 const restore=document.createElement('button')
 restore.id='restore-area'
 restore.type='button'
 restore.hidden=true
 printButton.before(restore)
 let current=[first.value,second.value],previous=null
 function changePair(a,b,undo=false){
   const expanded=new Set([...el('area-lists').querySelectorAll('details[open]')].map(node=>node.dataset.study))
   first.value=a
   second.value=b
   updateComparison(!undo,expanded)
   const summary=el('area-summary')
   summary.tabIndex=-1
   summary.focus({preventScroll:true})
   summary.scrollIntoView({block:'start'})
 }
 function updateComparison(remember,expanded){
   const [a,b]=current
   if(!remember)previous=null
   else if(a!==b && (a!==first.value||b!==second.value))previous=current
   current=[first.value,second.value]
   if(previous && previous[0]===first.value && previous[1]===second.value)previous=null
   restore.hidden=!previous
   restore.textContent=previous?'Back to '+previous.join(' and '):''
   compareAreas(expanded)
   syncMapComparison()
 }
 restore.onclick=()=>changePair(...previous,true)
 second.onchange=()=>updateComparison(true)
 first.onchange=category.onchange=()=>updateComparison(false)
 compareAreas()
 syncMapComparison()
 el('area-picker').hidden=false
})()

// Keep the original report readable without JavaScript and on paper.
;(() => {
  const panels = new Map()
  for (const [id, label] of Object.entries({
    report: 'State and territory charts',
    postcode: 'Search reported postcodes',
    pipeline: 'Browse study summaries',
    glossary: 'Browse clinical trial terms'
  })) {
    const section = document.getElementById(id)
    const intro = section.querySelector('p.lead')
    if (!intro) continue
    const panel = document.createElement('details')
    panel.className = 'report-panel'
    const summary = document.createElement('summary')
    summary.textContent = label
    panel.append(summary)
    while (intro.nextSibling) panel.append(intro.nextSibling)
    section.append(panel)
    panels.set(section, panel)
  }
  function reveal(hash) {
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    const examples = target.closest('#marker-evidence, #area-gaps, #study-count, #studies-by-cancer, #nsw-vic-studies, #map-and-finder, #area-overlap, #area-studies, #hospital-names, #unnamed-sites')
    if (examples) examples.open = true
    for (const [section, panel] of panels) {
      if (section.contains(target)) panel.open = true
    }
  }
  reveal(location.hash)
  addEventListener('hashchange', () => reveal(location.hash))
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]')
    if (link) reveal(link.hash)
  })
  const reopen = new Set()
  addEventListener('beforeprint', () => {
    for (const panel of [...panels.values(), ...document.querySelectorAll("#travel-directory, #travel-help[data-selected], #area-gaps, #study-count, #studies-by-cancer, #nsw-vic-studies, #map-and-finder, #area-overlap, #area-studies, #hospital-names, #unnamed-sites")]) {
      if (!panel.open) reopen.add(panel)
      panel.open = true
    }
  })
  addEventListener('afterprint', () => {
    for (const panel of reopen) panel.open = false
    reopen.clear()
  })
})()
