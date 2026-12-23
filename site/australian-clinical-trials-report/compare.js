// Keep selections in memory. The report and its map retain their own dated dataset.
;(async()=>{
 const get=id=>document.getElementById(id)
 const condition=get('condition'), region=get('jurisdiction'), recruiting=get('open-only')
 const cards=get('choices'), compare=get('compare'), modal=get('comparison')
 const selected=new Set()
 let size=4, records
 try{
   const response=await fetch('../study-index.json')
   if(!response.ok) return
   records=(await response.json()).studies
   if(!records.length)return
 }catch{return}
 const add=(parent,tag,value)=>{
   const node=document.createElement(tag)
   node.textContent=value
   parent.append(node)
   return node
 }
 function source(parent,r){
   const a=add(parent,'a','Study source ↗')
   a.href=r.sourceURL
   a.rel='noreferrer'
 }
 for(const name of [...new Set(records.map(r=>r.cancer))].sort())condition.add(new Option(name,name))
 for(const code of ['ACT','NSW','NT','QLD','SA','TAS','VIC','WA'])region.add(new Option(code,code))
 const marker=studyTools.setup(records)
 const sites=r=>r.sites.filter(s=>!region.value||s.state===region.value)
 function updateSelection(){
   compare.textContent='Compare ('+selected.size+'/2)'
   compare.disabled=selected.size!==2
   for(const b of cards.querySelectorAll('[data-study]')){
     const on=selected.has(b.dataset.study)
     b.setAttribute('aria-pressed',String(on))
     b.textContent=on?'Remove':'Add to compare'
     b.disabled=!on&&selected.size===2
   }
   get('chosen').replaceChildren()
   for(const r of records.filter(r=>selected.has(r.id))){
     const remove=add(get('chosen'),'button',r.name+' ×')
     remove.setAttribute('aria-label','Remove '+r.name+' from comparison')
     remove.onclick=()=>{
       selected.delete(r.id)
       updateSelection()
       ;(get('chosen').firstChild||condition).focus()
     }
   }
 }
 const chosen=document.createElement('div')
 chosen.id='chosen'
 compare.parentNode.append(chosen)
 // A marker can appear in unrelated studies or in a rule about its absence.
 function linkExample(card,r){
   const term=marker.value
   let label
   if(r.id==='NCT07221357'&&['MSI-high','dMMR','BRAF V600E'].includes(term)){
     label='What “no known” means in this study’s '+term+' rule'
   }else if(r.id==='NCT06731478'&&term==='HER2'){
     label='Could the study lab use a stored sample for HER2 testing?'
   }else if(r.id==='NCT07413939'&&term==='HER2'){
     label='Which report should I ask about for this HER2 study?'
   }else if(r.id==='NCT07659795'&&term==='KRAS G12D'){
     label='KRAS G12D testing and tissue confirmation'
   }else if(r.id==='ACTRN12623000096651'&&term==='IDH-mutant'){
     label='What to ask about the IDH result, original grade and scans'
   }
   if(!label)return
   const example=get('marker-'+r.id.toLowerCase())
   if(!example)return
   const link=add(card,'a',label)
   link.href='#'+example.id
   addReturn(example,link,'Back to '+term+' result'+(term==='HER2'?' · '+r.cancer.toLowerCase():''))
 }
 function addReturn(example,link,label){
   // Both BRAF examples lead back to the same visible search, even after a category change.
   const other=example.querySelector('a[data-braf-example]')
   if(other&&(marker.value==='BRAF V600E'||condition.value==='Melanoma')){
     const paired=get(other.hash.slice(1))
     if(paired)returnButton(paired,link,label)
   }
   returnButton(example,link,label)
 }
 function returnButton(example,link,label){
   const back=add(example,'button',label)
   back.type='button'
   back.className='back-to-result'
   back.onclick=()=>{
     link.focus({preventScroll:true})
     link.scrollIntoView({block:'center'})
   }
 }
 function render(){
   const rows=records.filter(r=>studyTools.mentions(r,marker.value)&&(!condition.value||r.cancer===condition.value)&&sites(r).length&&
     (!recruiting.checked||r.studyStatus==='Listed as recruiting'))
     .sort((a,b)=>Number(b.studyStatus==='Listed as recruiting')-Number(a.studyStatus==='Listed as recruiting')||a.cancer.localeCompare(b.cancer))
   get('matches').textContent=rows.length+' of '+records.length+' studies'
   get('marker-evidence').querySelectorAll('.back-to-result').forEach(b=>b.remove())
   // Registry examples explain the summary filter without adding search results.
   for(const [id,cancer] of [['lung-context','Lung cancer'],['melanoma-context','Melanoma']]){
     const context=get(id)
     if(!context)continue
     context.hidden=condition.value!==cancer
     const link=context.querySelector('a')
     if(!context.hidden)addReturn(get(link.hash.slice(1)),link,'Back to '+cancer.toLowerCase()+' filters')
   }
   cards.replaceChildren()
   if(!rows.length){
     const empty=add(cards,'div','No matches in these listings. Other studies may exist. ')
     add(empty,'button','Show all studies').onclick=reset
   }
   for(const r of rows.slice(0,size)){
     const card=add(cards,'article','')
     add(card,'small',r.cancer+' · '+r.studyStatus)
     add(card,'h3',r.name)
     add(card,'p',r.summary)
     linkExample(card,r)
     const places=sites(r)
     const detail=add(card,'details','')
     add(detail,'summary',places.length===1?places[0].name+' · '+places[0].state:places.length+' listed sites · '+[...new Set(places.map(s=>s.state))].join(', '))
     const ul=add(detail,'ul','')
     for(const s of places)add(ul,'li',s.name+' · '+s.state)
     add(card,'small',r.id+' · Listing checked '+r.listingChecked)
     const actions=add(card,'div','')
     const b=add(actions,'button','')
     b.dataset.study=r.id
     b.onclick=()=>{
       if(!selected.delete(r.id))selected.add(r.id)
       updateSelection()
       if(selected.size===2)compare.focus()
     }
     source(actions,r)
     studyTools.enquiry(card,r,places)
   }
   get('expand-list').hidden=rows.length<=size
   updateSelection()
 }
 function reset(){
   marker.value=condition.value=region.value=''
   recruiting.checked=false
   size=4
   render()
   condition.focus()
 }
 for(const control of [condition,region,recruiting,marker])control.onchange=()=>{size=4;render()}
 get('clear-choices').onclick=reset
 get('expand-list').onclick=()=>{
   const next=size
   size+=4
   render()
   cards.children[next].querySelector('summary').focus()
 }
 compare.onclick=()=>{
   const pair=records.filter(r=>selected.has(r.id))
   const container=get('pair')
   container.replaceChildren()
   function row(title,fill){
     add(container,'strong',title)
     for(const r of pair)fill(add(container,'div',''),r)
   }
   row('Study',(cell,r)=>{add(cell,'b',r.name);add(cell,'small',r.cancer+' · '+r.id)})
   row('What is being studied',(cell,r)=>cell.textContent=r.summary)
   row('Study status',(cell,r)=>{add(cell,'b',r.studyStatus);add(cell,'small','Listing checked '+r.listingChecked)})
   row('Listed locations · openings unconfirmed',(cell,r)=>{
     for(const site of r.sites)add(cell,'p',site.name+' · '+site.state)
   })
   row('Check contact details',(cell,r)=>source(cell,r))
   modal.showModal()
   modal.scrollTop=0
 }
 get('print-pair').onclick=()=>window.print()
 render()
 get('chooser').hidden=false
 get('fallback').hidden=true

 // Use the same public index as the study chooser, independently of its filters.
 function setupStateComparison(){
   const local=url=>url.replace('https://trialwise.com.au/','../')
   const first=get('state-first'), second=get('state-second')
   const cancer=get('state-cancer')
   if(!first||!second||!cancer)return
   for(const option of condition.options){
     if(option.value)cancer.add(option.cloneNode(true))
   }
   for(const option of region.options){
     if(!option.value)continue
     first.add(option.cloneNode(true))
     second.add(option.cloneNode(true))
   }
   first.value='NSW'
   second.value='VIC'
   const groups=get('state-groups'), download=get('state-export')
   const studies=records.slice().sort((a,b)=>a.cancer.localeCompare(b.cancer)||a.id.localeCompare(b.id))
   const studyTitle=r=>window.studyBrief?.title(r)||r.name
   // Explain the URLs even when the CSV is opened without the comparison page.
   const hospitalNote=(site,state)=>!site
     ? 'No selected finder listing in '+state+'; the study source may list other hospitals.'
     : site.directoryURL
       ? 'Selected finder listing in '+state+'; confirm local openings with the study team.'
       : 'Finder listing in '+state+' but no hospital link; check the study source.'
   function showStudies(parent,items,showHospitals=false){
     const list=add(parent,'dl','')
     for(const {r,sites} of items){
       const title=studyTitle(r)
       add(add(list,'dt',''),'a',title).href=local(r.citationURL)
       const info=add(list,'dd',r.cancer+' · '+r.studyStatus)
       add(info,'div',r.id)
       if(showHospitals)add(info,'div',r.sites.map(site=>site.name).join(' · '))
       for(const site of sites){
         const link=add(info,'a',site.state+' hospitals')
         link.href=local(site.directoryURL)
         link.setAttribute('aria-label',link.textContent+' for '+title)
       }
       if(showHospitals){
         const original=add(info,'a','Check study source ↗')
         original.href=r.sourceURL
         original.rel='noreferrer'
         original.setAttribute('aria-label',original.textContent+' for '+title)
       }
     }
   }
   const total=get('state-total')
   total.tabIndex=-1
   function changeLocation(field,code,remember=false){
     const previous=remember?{field,code:field.value,pair:first.value+' and '+second.value}:null
     field.value=code
     update(previous)
     total.focus()
   }
   function offerLocations(items,keep,replace){
     const a=keep.value, b=replace.value
     // Count each study once per location, even when several hospitals are listed.
     const counts=new Map()
     for(const r of items){
       const states=new Set(r.sites.map(site=>site.state))
       for(const code of states){
         if(code===a || code===b)continue
         const entry=counts.get(code)||{total:0,shared:0}
         entry.total++
         if(states.has(a))entry.shared++
         counts.set(code,entry)
       }
     }
     if(!counts.size)return
     const choices=add(groups,'div','')
     choices.className='state-options'
     choices.setAttribute('role','group')
     const label=add(choices,'p','Keep '+a+' and replace '+b+'. Extra studies are those missing from the '+a+' list.')
     label.id='state-options-label'
     choices.setAttribute('aria-labelledby',label.id)
     for(const option of replace.options){
       const code=option.value
       if(!counts.has(code))continue
       const {total,shared}=counts.get(code)
       const title=code+' · '+total+(total===1?' study':' studies')
       const split=shared+' also in '+a+' · '+(total-shared)+' extra'
       const button=add(choices,'button','')
       button.type='button'
       add(button,'strong',title)
       add(button,'span',split)
       button.setAttribute('aria-label',title+' · '+split+' · Replace '+b+' and keep '+a)
       button.onclick=()=>changeLocation(replace,code,true)
     }
   }
   function update(previous){
     const a=first.value, b=second.value, type=cancer.value
     groups.replaceChildren()
     download.hidden=true
     download.onclick=null
     if(a===b){
       total.textContent='Choose two different locations to compare.'
       return
     }
     const buckets=[[],[],[]]
     const rows=[['study_id','cancer',a+'_listed',b+'_listed','study_status','listing_checked','source','local_places',
       a+'_hospitals_url',b+'_hospitals_url','study_title','study_name','study_summary_url',
       a+'_hospitals_note',b+'_hospitals_note','comparison_url']]
     const selectedStudies=studies.filter(r=>!type||r.cancer===type)
     for(const r of selectedStudies){
       const left=r.sites.find(s=>s.state===a), right=r.sites.find(s=>s.state===b)
       if(!left&&!right)continue
       buckets[left&&right?0:left?1:2].push({r,sites:[left,right].filter(Boolean)})
       rows.push([r.id,r.cancer,Number(!!left),Number(!!right),r.studyStatus,r.listingChecked,r.sourceURL,'Unconfirmed',
         left?.directoryURL||'',right?.directoryURL||'',studyTitle(r),r.name,r.citationURL,
         hospitalNote(left,a),hospitalNote(right,b),'https://trialwise.com.au/australian-clinical-trials-report/#compare-states'])
     }
     const count=rows.length-1
     const prefix=type?type+' · ':''
     if(previous){
       const undo=add(groups,'button','Undo · Back to '+previous.pair)
       undo.type='button'
       undo.className='state-undo'
       undo.onclick=()=>changeLocation(previous.field,previous.code)
     }else if(!buckets[0].length && !buckets[2].length){
       // When both are empty, keep the first location as the starting point.
       offerLocations(selectedStudies,first,second)
     }else if(!buckets[0].length && !buckets[1].length){
       offerLocations(selectedStudies,second,first)
     }
     // A single state in the selected finder records does not imply national coverage.
     const states=new Set(selectedStudies.flatMap(r=>r.sites.map(site=>site.state)))
     const singleState=states.size===1 && selectedStudies.every(r=>r.sites.length)
     if(singleState){
       const [state]=states
       const n=selectedStudies.length
       const missing=[a,b].filter(code=>code!==state).join(' or ')
       total.textContent=prefix+n+(n===1?' study':' studies')+' with selected hospitals in '+state+
         '. No finder listings in '+missing+'.'
       add(groups,'p','Study sources may list more locations. Ask the study team about local openings.')
       showStudies(groups,selectedStudies.map(r=>({r,sites:[r.sites[0]]})),true)
       if(!count)return
     }else if(!count){
       total.textContent=prefix+'No studies listed in '+a+' or '+b+' in this selection.'
       // Other states are suggestions only. Keep them out of the comparison and CSV.
       add(groups,'p','Other locations listed for this cancer type')
       showStudies(groups,selectedStudies.map(r=>({
         r,sites:[...new Map(r.sites.map(site=>[site.state,site])).values()]
       })))
       return
     }else{
       const coverage=count===1
         ?'1 study listed in '+(buckets[0].length?'both locations':buckets[1].length?a+' only':b+' only')
         :count+' distinct studies across '+a+' and '+b+' · '+buckets[0].length+' in both'
       total.textContent=prefix+coverage
       const labels=['Both locations',a+' only',b+' only']
       buckets.forEach((items,i)=>{
         if(!items.length){
           add(groups,'p',labels[i]+' · No studies in this selection')
           return
         }
         const panel=add(groups,'details','')
         add(panel,'summary',labels[i]+' ('+items.length+')')
         showStudies(panel,items)
       })
     }
     download.hidden=false
     download.onclick=()=>{
       const quote=value=>'"'+String(value).replaceAll('"','""')+'"'
       const csv=rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'
       const link=document.createElement('a')
       link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
       link.download='trialwise-finder-'+a+'-'+b+'.csv'
       link.click()
       setTimeout(()=>URL.revokeObjectURL(link.href),1000)
     }
   }
   first.onchange=second.onchange=cancer.onchange=()=>update()
   update()
   get('state-example').hidden=true
   get('state-tool').hidden=false
 }
 setupStateComparison()
})()
