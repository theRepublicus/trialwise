// Local filters. No searches, selected locations or bookmarks go into URLs.
(()=>{
 const by=id=>document.getElementById(id), pick=by('pick'), region=by('region'), box=by('browse-results')
 const text=(holder,tag,words,cls='')=>{
   const e=document.createElement(tag);e.textContent=words;e.className=cls;holder.append(e);return e
 }
 const link=(holder,title,href)=>{const a=text(holder,'a',title);a.href=href;return a}
 const button=(holder,title,fn,cls='')=>{const b=text(holder,'button',title,cls);b.type='button';b.onclick=fn;return b}
 let data,limit=6,active=null,previous=null
 const map=by('state-map'), controls=by('map-controls')
 const states={WA:[20,48],NT:[40,24],SA:[40,54],QLD:[63,34],NSW:[69,56],VIC:[53,73],ACT:[84,74],TAS:[65,91]}
 const dialog=by('save-public')
 function bookmark(row){
   const frame=document.createElement('iframe')
   frame.title='Save study on this browser'
   frame.src='./my-trials/#save'
   frame.onload=()=>frame.contentWindow.postMessage({type:'bookmark',id:row.id},location.origin)
   dialog.append(frame);dialog.showModal()
 }
 dialog.onclose=()=>dialog.querySelector('iframe')?.remove()
 dialog.querySelector('button').onclick=()=>dialog.close()
 addEventListener('message',e=>{
   if(e.origin!==location.origin||!dialog.open||e.source!==dialog.querySelector('iframe')?.contentWindow)return
   if(e.data==='dismiss'){dialog.close()}
   if(e.data==='bookmarked'){
     dialog.close();by('save-status').textContent='Saved on this browser. Open Saved to return to your list.'
     by('save-status').focus()
   }
 })
 const norm=v=>v.toLowerCase().replace(/[^a-z0-9]/g,'')
 function render(scroll=false){
   if(history.state?.browse)history.replaceState(null,'')
   active=previous=null
   const slug=pick.value.split('/')[1]?.replace('-clinical-trials','')||''
   const term=norm(by('place').value)
   const rows=data.filter(r=>(!slug||r.slug===slug)&&(!by('recruiting').checked||r.studyStatus==='Listed as recruiting'))
     .map(r=>({...r,sites:r.sites.filter(s=>!term||norm(s.name).includes(term)||norm(r.id).includes(term)||norm(r.name).includes(term))}))
     .filter(r=>r.sites.length)
   controls.replaceChildren()
   for(const [code,[x,y]] of Object.entries(states)){
     const n=rows.filter(r=>r.sites.some(s=>s.state===code)).length
     const b=button(controls,code+' '+n,()=>{region.value=region.value===code?'':code;limit=6;render();controls.querySelector('[data-code="'+code+'"]').focus({preventScroll:true})})
     b.dataset.code=code;b.style.left=x+'%';b.style.top=y+'%'
     b.setAttribute('aria-label',code+', '+n+' studies');b.setAttribute('aria-pressed',String(region.value===code))
   }
   const results=rows.map(r=>({...r,sites:r.sites.filter(s=>!region.value||s.state===region.value)})).filter(r=>r.sites.length)
   const selected=slug?pick.selectedOptions[0].textContent:'All cancers'
   by('result-title').textContent=selected+' · '+(region.value||'Australia')
   by('result-count').textContent=results.length+' selected '+(results.length===1?'study':'studies')+(by('recruiting').checked?' · Listed as recruiting':' · All statuses')
   const list=by('browse-list');list.replaceChildren()
   if(!results.length){
     text(list,'p','No studies match these filters in this sample. Other trials may exist.')
     if(region.value)button(list,'Check all states',()=>{region.value='';render()})
   }
   for(const r of results.slice(0,limit)){
     const card=text(list,'article','','public-card')
     text(card,'small',r.studyStatus+' · '+r.id)
     text(card,'h3',r.name)
     const first=r.sites[0]
     text(card,'p',first.name+' · '+first.state+(r.sites.length>1?'  + '+(r.sites.length-1)+' more':''))
     const actions=text(card,'div','','row-actions')
     const open=button(actions,'View study',()=>{
       const expanding=detail.hidden
       detail.hidden=!expanding;open.setAttribute('aria-expanded',String(expanding));open.textContent=expanding?'Hide details':'View study'
       if(expanding){
         if(active&&active!==open){const old=active;active=null;old.click()}
         if(!history.state?.browse)history.pushState({browse:true},'')
         previous=active=open
       }
       else if(active===open){active=null;if(history.state?.browse)history.back()}
     })
     open.setAttribute('aria-expanded','false')
     button(actions,'Save',()=>bookmark(r),'secondary').setAttribute('aria-label','Save '+r.name)
     const detail=text(card,'div','','study-body');detail.hidden=true
     text(detail,'p',r.summary)
     text(detail,'strong','Listed sites matching your filters')
     const ul=text(detail,'ul','')
     for(const site of r.sites)text(ul,'li',site.name+' · '+site.state)
     text(detail,'small','Listing checked '+r.listingChecked+' · Hospital places unconfirmed')
     const a=link(detail,'Original study source ↗',r.sourceURL);a.rel='noreferrer';a.target='_blank'
     link(detail,'Cancer guide →','./'+r.slug+'-clinical-trials/#studies')
   }
   if(results.length>limit)button(list,'Show more studies',()=>{const last=limit;limit+=6;render();list.children[last]?.querySelector('button')?.focus()})
   by('guide-links').replaceChildren()
   if(slug){
     link(by('guide-links'),'Explore the '+selected.toLowerCase()+' guide','./'+slug+'-clinical-trials/')
     link(by('guide-links'),'Try the optional demo quiz →','./my-trials/#'+slug)
     text(by('guide-links'),'small','Use fictional answers only. The quiz uses separate examples.')
   }
   if(scroll){by('result-title').focus({preventScroll:true});box.scrollIntoView({block:'start'})}
 }
 async function browse(e){
   e.preventDefault();box.hidden=false;limit=6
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
 for(const field of [by('place'),by('recruiting'),region,pick])field.oninput=()=>{if(data){limit=6;render()}}
 by('clear-search').onclick=()=>{by('quick-find').reset();by('place').value='';by('recruiting').checked=false;limit=6;if(data)render()}
 by('edit-search').onclick=()=>{pick.focus();pick.scrollIntoView({block:'center'})}
 by('map-toggle').onclick=e=>{map.hidden=!map.hidden;e.target.setAttribute('aria-expanded',String(!map.hidden));e.target.textContent=map.hidden?'Show map':'Hide map'}
 by('nearby').onclick=e=>{browse(e).then(()=>by('place').focus())}
 if(location.hash==='#locations')browse({preventDefault(){}}).then(()=>{if(data)by('map-toggle').click()})
 window.addEventListener('popstate',e=>{
   if(e.state?.browse&&previous?.isConnected&&!active){previous.click();previous.focus();return}
   if(active&&active.isConnected&&active.getAttribute('aria-expanded')==='true'){const b=active;active=null;b.click();b.focus()}
 })
})()
