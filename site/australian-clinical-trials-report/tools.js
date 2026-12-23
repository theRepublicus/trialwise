// No answers, selected records, coordinator drafts or budgets leave this tab.
const studyTools=(()=>{
 const $=id=>document.getElementById(id)
 function add(node,tag,text){
   const e=document.createElement(tag)
   e.textContent=text
   node.append(e)
   return e
 }
 async function copy(value,feedback){
   try{await navigator.clipboard.writeText(value);feedback.textContent='Copied'}
   catch{feedback.textContent='Copy manually: '+value}
 }
 $('feed-copy').onclick=()=>copy(new URL('../studies.xml',location.href).href,$('feed-result'))
 const budget=$('budget'), home=$('home-state'), schemes=[...document.querySelectorAll('#travel .travel a')]
 for(const [index,a] of schemes.entries())home.add(new Option(a.querySelector('strong').textContent.split(' ')[0],index))
 function showScheme(){
   const chosen=schemes[home.value]
   $('scheme').replaceChildren()
   if(chosen) $('scheme').append(chosen.cloneNode(true))
   const code=chosen ? home.selectedOptions[0].text : ''
   if($('vic-changes')) $('vic-changes').hidden=code!=='VIC'
   const help=$('travel-help')
   for(const item of help.querySelectorAll('[data-home]')){
     item.hidden=!!code && item.dataset.home!==code
   }
   help.querySelector('summary').textContent=code ? code+' · Help with forms and language' : 'Need help with forms or language?'
   help.toggleAttribute('data-selected',!!code)
   help.open=!!code
 }
 home.onchange=showScheme
 function openTravelLink(){
   const target=document.getElementById(location.hash.slice(1))
   const item=target?.closest('#travel-help [data-home]')
   if(!item) return
   home.value=[...home.options].find(option=>option.text===item.dataset.home).value
   showScheme()
   target.scrollIntoView()
 }
 showScheme()
 addEventListener('hashchange',openTravelLink)
 $('travel-directory').open=false
 $('travel-picker').hidden=false
 $('travel-tools').hidden=false
 openTravelLink()
 $('print-trip').onclick=()=>{
   document.body.classList.add('travel-only')
   window.print()
 }
 window.addEventListener('afterprint',()=>document.body.classList.remove('travel-only'))
 const money=new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD'})
 function total(){
   const [visits,fare,nights,rate]=[...budget.querySelectorAll('input')].map(i=>i.valueAsNumber)
   const value=visits*fare+nights*rate
   const valid=budget.checkValidity()&&Number.isFinite(value)
   $('estimate').hidden=!valid && !budget.querySelector('input:invalid:not(:placeholder-shown)')
   $('estimate').classList.toggle('incomplete',!valid)
   $('estimate').textContent=valid?
     'Estimated total: '+money.format(value)+' · Travel '+money.format(visits*fare)+' + accommodation '+money.format(nights*rate):
     'Enter travel costs and whole numbers of visits and nights.'
 }
 budget.oninput=total
 budget.onsubmit=e=>e.preventDefault()
 budget.onreset=()=>setTimeout(total)
 total()
 function download(name,body,type){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([body],{type}))
   a.download=name
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 const mentions=(r,term)=>!term||(r.name+' '+r.summary).toLowerCase().includes(term.toLowerCase())
 function setup(records){
   const marker=$('marker'), review=$('review'), trial=$('trial-review'), facility=$('facility')
   for(const term of ['BRAF V600E','dMMR','HER2','IDH-mutant','KRAS G12D','MSI-high']){
     if(records.some(r=>mentions(r,term)))marker.add(new Option(term,term))
   }
   for(const r of records)trial.add(new Option(r.cancer+' · '+r.id+' · '+r.name,r.id))
   const row=()=>records.find(r=>r.id===trial.value)
   trial.onchange=()=>{
     facility.replaceChildren(new Option('Choose a listed site',''))
     row()?.sites.forEach((s,i)=>facility.add(new Option(s.name+' · '+s.state,i)))
   }
   trial.onchange()
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Australia/Sydney'}).format(new Date())
   $('review-day').max=today
   review.oninput=()=>$('review-feedback').textContent=''
   review.onsubmit=event=>{
     event.preventDefault()
     const r=row(), s=r.sites[facility.value]
     const draft={reviewRequired:true,trial_id:r.id,facility:s.name,state:s.state,status:$('site-review').value,
       source:$('authority').value,method:$('evidence').value,confirmed_at:$('review-day').value}
     download('site-review.json',JSON.stringify(draft,null,2),'application/json')
     $('review-feedback').textContent='Draft created. No data submitted. Independent review required.'
   }
   $('remind').onclick=()=>{
     const day=new Date(today+'T00:00:00Z')
     day.setUTCDate(day.getUTCDate()+14)
     const compact=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z')
     download('review.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Trialwise//Site review//EN','BEGIN:VEVENT',
       'UID:site-review-'+today+'@trialwise.com.au','DTSTAMP:'+compact(new Date()),'DTSTART;VALUE=DATE:'+compact(day).slice(0,8),
       'RRULE:FREQ=WEEKLY;INTERVAL=2','SUMMARY:Review study site availability','URL:https://trialwise.com.au/australian-clinical-trials-report/#coordinator',
       'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')
     $('review-feedback').textContent='Import the calendar file to schedule a review every two weeks. No invitations sent.'
   }
   review.hidden=false
   return marker
 }
 function enquiry(card,r,places){
   const details=add(card,'details','')
   details.className='ask'
   add(details,'summary','Ask about this study')
   details.ontoggle=()=>{
     if(!details.open||details.querySelector('select'))return
     const site=add(add(details,'label','Listed facility'),'select','')
     for(const [i,s] of places.entries())site.add(new Option(s.name+' · '+s.state,i))
     const draft=add(add(details,'label','Enquiry for the study coordinator'),'textarea','')
     draft.readOnly=true
     draft.rows=6
     const button=add(details,'button','Copy enquiry')
     const feedback=add(details,'small','')
     feedback.setAttribute('role','status')
     site.onchange=()=>{
       const s=places[site.value]
       draft.value='Hello, I’m asking about '+r.name+' ('+r.id+') at '+s.name+', '+s.state+'. Is the relevant group open at this site? Who handles referrals, what information is needed and how often would visits be required? Thank you.'
       feedback.textContent=''
     }
     site.onchange()
     button.onclick=()=>copy(draft.value,feedback)
     add(details,'p','Use the study source above to check current contact details. Nothing is sent here.')
     const helper=add(details,'details','')
     add(helper,'summary','Research assistant')
     add(helper,'p','Ask about this listing only. Keep personal details out. Answers use the published summary above.')
     const topics=['Research aim','Study status','Listed sites','Contact route']
     const answers=[r.summary,r.studyStatus+'. Local openings are unconfirmed.',r.sites.map(s=>s.name+' · '+s.state).join(' / '),'Check the original study source above for a current contact route.']
     const select=add(add(helper,'label','Question topic'),'select','')
     topics.forEach((name,i)=>select.add(new Option(name,i)))
     const answer=add(helper,'p',answers[0])
     answer.setAttribute('role','status')
     select.onchange=()=>answer.textContent=answers[select.value]
     add(helper,'small','Source: '+r.id+' · Listing checked '+r.listingChecked)
     // Optional device model routes questions to fixed source text. Never display generated clinical claims.
     const model=window.LanguageModel
     if(!model?.availability)return
     model.availability().then(state=>{
       if(state!=='available')return
       const question=add(add(helper,'label','Ask on this device (AI topic selection)'),'input','')
       question.autocomplete='off'
       question.maxLength=160
       const ask=add(helper,'button','Find relevant passage')
       ask.onclick=async()=>{
         if(!question.value.trim())return
         let session
         ask.disabled=true
         try{
           session=await model.create()
           const key=(await session.prompt('Classify this question. Reply only 0 research aim, 1 study status, 2 sites, 3 contact, or 4 other including eligibility and medical advice. Question: '+question.value)).trim()
           if(/^[0-3]$/.test(key)){select.value=key;select.onchange()}
           else answer.textContent='This listing cannot answer that question. Please ask the team.'
         }catch{answer.textContent='Device AI unavailable. Choose a topic above.'}
         finally{session?.destroy();ask.disabled=false}
       }
     }).catch(()=>{})
   }
 }
 return {setup,mentions,enquiry}
})()
