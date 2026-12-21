function createBookmarkSaver(root){
 const by=id=>document.getElementById(id)
 const dialog=by('save-public')
 function bookmark(row){
   const frame=document.createElement('iframe')
   frame.title='Save study on this browser'
   frame.src=root+'my-trials/#save'
   frame.onload=()=>frame.contentWindow.postMessage({type:'bookmark',id:row.id},location.origin)
   dialog.append(frame);dialog.showModal()
 }
 dialog.onclose=()=>dialog.querySelector('iframe')?.remove()
 dialog.querySelector('button').onclick=()=>dialog.close()
 addEventListener('message',e=>{
   if(e.origin!==location.origin||!dialog.open||e.source!==dialog.querySelector('iframe')?.contentWindow)return
   if(e.data==='dismiss'){dialog.close()}
   if(e.data==='bookmarked'){
     dialog.close()
     const resume=document.createElement('a')
     resume.href=root+'my-trials/#resume'
     resume.textContent='Open saved trials →'
     by('save-status').replaceChildren('Saved on this browser. ',resume)
     by('save-status').focus()
   }
 })
 return bookmark
}


// Share the card controls and the single end-of-list action across both searches.
function studyControls(card, study, save, detail, onToggle){
 const row=document.createElement('div')
 row.className='row-actions study-choices'
 detail.id='details-'+study.id
 detail.hidden=true
 const view=document.createElement('button')
 const keep=document.createElement('button')
 view.type=keep.type='button'
 view.className='view-study'
 view.setAttribute('aria-controls',detail.id)
 function label(){
   view.textContent=detail.hidden?'View study':'Hide details'
   view.setAttribute('aria-label',view.textContent+' '+(window.studyBrief?.title(study)||study.name))
   view.setAttribute('aria-expanded',String(!detail.hidden))
 }
 label()
 view.onclick=()=>{
   detail.hidden=!detail.hidden
   label()
   onToggle?.(view,!detail.hidden)
   const copy=detail.querySelector('.copy-questions')
   const shortcuts=document.querySelector('.patient-nav')
   if(!detail.hidden && copy && copy.getBoundingClientRect().bottom>innerHeight-(shortcuts?.offsetHeight||0)){
     view.scrollIntoView({block:'start',behavior:'instant'})
   }
 }
 keep.className='secondary'
 keep.textContent='Save study'
 keep.setAttribute('aria-label','Save study '+(window.studyBrief?.title(study)||study.name))
 keep.onclick=()=>save(study)
 row.append(view,keep)
 card.insertBefore(row,detail)
}

function resultProgress(container,shown,total,expand,loadNext,refine,guide){
 container.replaceChildren()
 container.hidden=!total
 if(!total)return
 const make=(root,tag,text,cls='')=>{
   const e=document.createElement(tag)
   e.className=cls
   e.textContent=text
   root.append(e)
   if(tag==='button')e.type='button'
   return e
 }
 if(shown<total){
   make(container,'strong','Showing '+shown+' of '+total+' studies')
   make(container,'button','Show more studies','find-more').onclick=loadNext
 }else{
   make(container,'button','Find more results','find-more').onclick=guide
   if(expand)make(container,'button',expand.label,'widen').onclick=expand.run
 }
 if(refine)make(container,'button','Refine with optional questions','refine-results').onclick=refine
}
