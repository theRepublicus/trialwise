// Public guided search uses the same listing records as the home results.
// No profiles, URL parameters, saved answers or eligibility scoring.
;(() => {
 const base=new URL('.',document.currentScript.src)
 const trigger=document.querySelector('[data-finder]')
 // Keep the original linked record usable when the reading aids cannot load.
 const readingAids=()=>window.studyBrief || import(new URL('study-briefs.js',base).href).catch(()=>null)
 async function guideTitles(){
   await readingAids()
   if(!window.studyBrief)return
   for(const card of document.querySelectorAll('.exampleTrial')){
     const id=card.querySelector('.panelhead span:last-child')?.textContent
     const heading=card.querySelector('h3'), original=card.querySelector('h3 + p')
     const title=studyBrief.title({id})
     if(!title||!heading||!original)continue
     const reference=document.createElement('details')
     reference.className='study-reference'
     const summary=document.createElement('summary')
     summary.textContent='Study name and details for your doctor'
     const name=document.createElement('strong')
     name.textContent=heading.textContent
     heading.textContent=title
     const points=document.createDocumentFragment()
     studyBrief.summary(points,{id})
     original.before(points,reference)
     reference.append(summary,name,original)
     const link=card.querySelector('.refline a')
     if(link)link.setAttribute('aria-label','View study listing · '+title+' (opens in new tab)')
   }
 }
 if(trigger){
   guideTitles()
   trigger.hidden=false
   trigger.onclick=()=>openStudyFinder(trigger.dataset.finder)
 }
 window.openStudyFinder=async(slug,initial='')=>{
   const dialog=document.createElement('dialog')
   dialog.className='tw-finder'
   dialog.setAttribute('aria-labelledby','finder-heading')
   dialog.innerHTML=`<style>
   dialog.tw-finder{box-sizing:border-box;margin:auto;position:fixed;inset:0;width:min(92vw,550px);max-height:85dvh;overflow:auto;background:#fffaf5;color:#32231f;border:0;border-radius:20px;padding:22px;font:16px/1.5 Arial;text-align:left;overflow-wrap:anywhere}
   .tw-finder::backdrop{background:#20191188}
   .tw-finder h2{font:30px/1.1 Georgia;margin:12px 0}
   .tw-finder p,.tw-finder label,.tw-finder a{display:block;font:inherit;color:inherit;margin:10px 0}
   .tw-finder a{text-decoration:underline;color:#135950}
   .tw-finder select,.tw-finder button{display:block;font:inherit;min-height:44px;border:1px solid #977;border-radius:12px;padding:8px;background:white;color:#32231f;width:100%;margin:8px 0;cursor:pointer}
   .tw-finder button:last-child{background:#135950;color:white}
   .tw-finder summary{cursor:pointer;color:#843452;font-weight:600;padding:12px 0}
   .tw-finder h4{margin:12px 0 6px}
   .tw-finder .brief-points{margin:8px 0;padding-left:20px}
   .tw-finder article{border-top:1px solid #ccb;padding:12px 0}
   </style><form method="dialog"><button>Close</button></form><h2 id="finder-heading" tabindex="-1">Find studies</h2><div role="status">Loading listings…</div>`
   document.body.append(dialog)
   dialog.onclose=()=>dialog.remove()
   dialog.showModal()
   const heading=dialog.querySelector('h2'), panel=dialog.querySelector('[role=status]')
   try{
     const [response]=await Promise.all([
       fetch(new URL('study-index.json',base)),
       readingAids()
     ])
     if(!response.ok)throw Error()
     const rows=(await response.json()).studies.filter(r=>r.slug===slug)
     if(!rows.length)throw Error()
     let state=initial, recruiting=false
     function filters(){
       heading.textContent=rows[0].cancer+' studies'
       panel.innerHTML=`<p>Choose where to look. Your filters stay in this window.</p>
       <label>Which state or territory?<select><option value="">All Australia</option></select></label>
       <label>Which study listings?<select><option>All study statuses</option><option>Listed as recruiting</option></select></label><button>Show studies</button>`
       const [area,status]=panel.querySelectorAll('select')
       for(const code of ['ACT','NSW','NT','QLD','SA','TAS','VIC','WA'])area.add(new Option(code,code))
       area.value=state
       status.selectedIndex=Number(recruiting)
       panel.querySelector('button').onclick=()=>{
         state=area.value
         recruiting=status.selectedIndex===1
         results()
       }
       heading.focus()
     }
     function results(){
       const matches=rows.filter(r=>(!recruiting||r.studyStatus==='Listed as recruiting')&&r.sites.some(s=>!state||s.state===state))
       heading.textContent=matches.length+' '+(matches.length===1?'study':'studies')+' · '+(state||'Australia')
       panel.innerHTML='<button>Change filters</button><p>Selected listings only. Ask the study team about local openings and eligibility.</p>'
       panel.querySelector('button').onclick=filters
       if(!matches.length){
         panel.querySelector('p').textContent='No matches in this sample. Other studies may exist.'
         const reset=document.createElement('button')
         reset.textContent='See all Australian listings for '+rows[0].cancer.toLowerCase()
         reset.onclick=()=>{state='';recruiting=false;results()}
         panel.append(reset)
       }
       for(const r of matches){
         const card=document.createElement('article')
         function add(tag,value){const node=document.createElement(tag);node.textContent=value;card.append(node);return node}
         add('strong',window.studyBrief?.title(r)||r.name)
         if(window.studyBrief){
           studyBrief.summary(card,r)
           studyBrief.steps(card,r)
         }else add('p',r.summary)
         add('p',r.studyStatus+' · Listing checked '+r.listingChecked)
         add('p',r.sites.filter(s=>!state||s.state===state).map(s=>s.name+' ('+s.state+')').join(' · '))
         const a=add('a','Original study record · '+r.id)
         a.href=r.sourceURL
         a.rel='noreferrer'
         panel.append(card)
       }
       heading.focus()
     }
     filters()
   }catch{
     panel.textContent='Study listings could not load. Browse the published cancer guides below or try again later.'
   }
 }
})()
