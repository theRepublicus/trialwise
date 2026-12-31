// Local filters. No searches, selected locations or bookmarks go into URLs.
(()=>{
 const by=id=>document.getElementById(id), pick=by('pick'), region=by('region'), box=by('browse-results')
 const text=(holder,tag,words,cls='')=>{
   const e=document.createElement(tag);e.textContent=words;e.className=cls;holder.append(e);return e
 }
 const link=(holder,title,href)=>{const a=text(holder,'a',title);a.href=href;return a}
 const button=(holder,title,fn,cls='')=>{const b=text(holder,'button',title,cls);b.type='button';b.onclick=fn;return b}
 let data,limit=3,active=null,previous=null
 const map=by('state-map'), controls=by('map-controls')
 const states={WA:[24,48],NT:[47,31],SA:[47,53],QLD:[71,32],NSW:[76,54],VIC:[65.5,73],ACT:[79.73,70.87],TAS:[74,90]}
 const bookmark=createBookmarkSaver('./')
 const shortlist=createShortlist(box)
 const norm=v=>v.toLowerCase().replace(/[^a-z0-9]/g,'')
 const dateFormat=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const regions={NSW:'New South Wales',VIC:'Victoria',TAS:'Tasmania',QLD:'Queensland',WA:'Western Australia',SA:'South Australia',NT:'the Northern Territory',ACT:'the ACT'}
 function emptyResults(list,selected,term,otherStates){
   const panel=text(list,'div','','no-trials')
   const where=region.value?' in '+regions[region.value]:''
   const cancer=pick.value?' for '+selected.toLowerCase():''
   text(panel,'h3','No matches'+cancer+where)
   text(panel,'p','No studies in our selection match these filters. Other trials may be available.')
   const actions=text(panel,'div','','recovery')
   const local = rows => rows.filter(r=>r.sites.some(s=>!region.value||s.state===region.value)).length
   const recruiting = by('recruiting')
   const localCount = local(matching(term,false))
   if(recruiting.checked && localCount)button(actions,'Show all statuses ('+localCount+')',()=>{recruiting.checked=false;render(true)})
   if(region.value && otherStates)button(actions,'Check all states ('+otherStates+')',()=>{region.value='';render(true)})
   if(term && local(matching('',recruiting.checked)))button(actions,'Remove search term',()=>{by('place').value='';render(true)})
   if(!actions.children.length && (term||region.value||recruiting.checked)){
     const total=matching('',false).length
     if(total)button(actions,'Clear location, search term and status ('+total+')',()=>{
       region.value='';by('place').value='';recruiting.checked=false;render(true)
     })
   }
   const registry=link(actions,'Search ANZCTR →','https://www.anzctr.org.au/TrialSearch.aspx')
   registry.rel='noreferrer';registry.target='_blank'
   text(panel,'p','The Australian New Zealand Clinical Trials Registry (ANZCTR) lists more trials. Enter your search there to check its records.')
   text(panel,'blockquote','Try asking “Are there other trials near me, or could I do some visits locally?”')
   link(panel,'Explore teletrial hospital networks →','./cancer-trial-hospitals/#teletrial-network')
 }
 function matching(term,onlyRecruiting){
   const slug=pick.value.split('/')[1]?.replace('-clinical-trials','')||''
   return data.filter(r=>(!slug||r.slug===slug)&&(!onlyRecruiting||r.studyStatus==='Listed as recruiting'))
     .map(r=>({...r,sites:r.sites.filter(s=>!term||norm(s.name).includes(term)||norm(r.id).includes(term)||norm(r.name).includes(term)||norm(window.studyBrief?.title(r)||'').includes(term))}))
     .filter(r=>r.sites.length)
 }
 function render(scroll=false){
   if(history.state?.browse)history.replaceState(null,'')
   active=previous=null
   const slug=pick.value.split('/')[1]?.replace('-clinical-trials','')||''
   const term=norm(by('place').value)
   const rows=matching(term,by('recruiting').checked)
   controls.replaceChildren()
   for(const [code,[x,y]] of Object.entries(states)){
     const n=rows.filter(r=>r.sites.some(s=>s.state===code)).length
     const b=button(controls,code+' '+n,()=>{region.value=region.value===code?'':code;limit=3;render();controls.querySelector('[data-code="'+code+'"]').focus({preventScroll:true})})
     b.dataset.code=code;b.style.setProperty('--map-x',x+'%');b.style.setProperty('--map-y',y+'%')
     b.setAttribute('aria-label',code+', '+n+' studies');b.setAttribute('aria-pressed',String(region.value===code))
   }
   const results=rows.map(r=>({...r,sites:r.sites.filter(s=>!region.value||s.state===region.value)})).filter(r=>r.sites.length)
   const selected=slug?pick.selectedOptions[0].textContent:'All cancers'
   by('result-title').textContent=selected+' · '+(region.value||'Australia')
   by('result-count').textContent=results.length+' selected '+(results.length===1?'study':'studies')+(by('recruiting').checked?' · Listed as recruiting':' · All statuses')
   const list=by('browse-list');list.replaceChildren()
   by('filter-note').hidden=!by('recruiting').checked
   if(!results.length)emptyResults(list,selected,term,rows.length)
   const all=matching('',false)
   const wider=results.length<all.length?{
     label:'All states and statuses · '+all.length+' studies',
     run:()=>{region.value='';by('place').value='';by('recruiting').checked=false;limit=3;render(true)}
   }:null
   function showMore(){
     const last=limit
     limit+=3
     render()
     const title=list.children[last].querySelector('h3')
     title.tabIndex=-1
     title.focus()
   }
   for(const r of results.slice(0,limit)){
     const card=text(list,'article','','public-card')
     const meta=text(card,'div','','listing-meta')
     text(meta,'span',r.studyStatus,'listing-status')
     window.studyBrief?.accessBadge(meta)
     const stamp=text(meta,'time','Reviewed '+dateFormat.format(new Date(r.listingChecked)))
     stamp.dateTime=r.listingChecked
     text(card,'h3',window.studyBrief?.title(r)||r.name)
     if(window.studyBrief) studyBrief.summary(card,r)
     else text(card,'p',r.summary,'plain-summary')
     window.studyBrief?.evidenceLink?.(card,r)
     const first=r.sites[0]
     text(card,'p',first.name+' · '+first.state+(r.sites.length>1?'  + '+(r.sites.length-1)+' more':''),'hospital-name')
     const detail=text(card,'div','','study-body')
     studyControls(card,r,bookmark,detail,(open,expanding)=>{
       if(expanding){
         if(active&&active!==open){const old=active;active=null;old.click()}
         if(!history.state?.browse)history.pushState({browse:true},'')
         previous=active=open
       }
       else if(active===open){active=null;if(history.state?.browse)history.back()}
     })
     window.studyBrief?.steps(detail,r,false,true)
     if(r.sites.length>1){
       const locations=text(detail,'details','','study-locations')
       text(locations,'summary','All '+r.sites.length+' matching sites')
       const ul=text(locations,'ul','')
       for(const site of r.sites)text(ul,'li',site.name+' · '+site.state)
     }
     if(!detail.querySelector('.copy-questions')) text(detail,'p','Study ID · '+r.id)
     text(detail,'div','','listing-meta').append(stamp)
     if(!detail.querySelector('.brief-panel')) text(detail,'p','Ask the team about eligibility and local openings.')
     shortlist(text(detail,'div','','minor-actions'),r)
     link(detail,'Questions to print','#visit-questions')
     const a=link(detail,'Original study source →',r.sourceURL);a.rel='noreferrer';a.target='_blank'
     link(detail,'Cancer guide →','./'+r.slug+'-clinical-trials/#studies')
   }
   resultProgress(by('browse-more'),Math.min(limit,results.length),results.length,wider,showMore,null,
     ()=>location.assign('./find-trials/#guided'))
   by('guide-links').replaceChildren()
   text(by('guide-links'),'h3','Helpful next steps')
   if(slug){
     link(by('guide-links'),'Explore the '+selected.toLowerCase()+' guide','./'+slug+'-clinical-trials/')
     button(by('guide-links'),'Find studies by state and status →',()=>openStudyFinder(slug,region.value))
   }
   link(by('guide-links'),'Explore the hospital map →','./australian-clinical-trials-report/#map')
   link(by('guide-links'),'Questions for your appointment','#visit-questions')
   link(by('guide-links'),'Information sources','./how-trialwise-works/')
   link(by('guide-links'),'Cancer support · 13 11 20','#patient-support')
   if(scroll){by('result-title').focus({preventScroll:true});box.scrollIntoView({block:'start'})}
 }
 async function browse(e){
   e.preventDefault();box.hidden=false;limit=3
   by('information-from').hidden=true
   if(!data){
     try{
       const response=await fetch('./study-index.json')
       if(!response.ok)throw Error()
       data=(await response.json()).studies
     }catch{
       by('result-title').textContent='Search unavailable. Use the cancer guides below.'
       by('result-title').focus();return
     }
   }
   render(true)
 }
 by('quick-find').onsubmit=browse
 for(const field of [by('place'),by('recruiting'),region,pick])field.oninput=()=>{if(data){limit=3;render()}}
 by('clear-search').onclick=()=>{by('quick-find').reset();by('place').value='';by('recruiting').checked=false;limit=3;if(data)render()}
 by('edit-search').onclick=()=>{pick.focus();pick.scrollIntoView({block:'center'})}
 by('map-toggle').onclick=e=>{map.hidden=!map.hidden;e.target.setAttribute('aria-expanded',String(!map.hidden));e.target.textContent=map.hidden?'Show map':'Hide map'}
 by('nearby').onclick=e=>{browse(e).then(()=>by('place').focus())}
 if(location.hash==='#locations')browse({preventDefault(){}}).then(()=>{if(data)by('map-toggle').click()})
 window.addEventListener('popstate',e=>{
   if(e.state?.browse&&previous?.isConnected&&!active){previous.click();previous.focus();return}
   if(active&&active.isConnected&&active.getAttribute('aria-expanded')==='true'){const b=active;active=null;b.click();b.focus()}
 })
})()
