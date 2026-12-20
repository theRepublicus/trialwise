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
 }
 keep.className='secondary'
 keep.textContent='Save study'
 keep.setAttribute('aria-label','Save study '+(window.studyBrief?.title(study)||study.name))
 keep.onclick=()=>save(study)
 row.append(view,keep)
 card.insertBefore(row,detail)
}

function resultProgress(container,shown,total,expand,loadNext,refine){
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
 make(container,'strong',shown<total?'Showing '+shown+' of '+total+' studies':'All results for this search')
 const find=make(container,'button','Find more results','find-more')
 if(shown<total)find.onclick=loadNext
 else {
   const panel=make(container,'div','','more-paths')
   panel.hidden=true
   panel.id='other-searches'
   find.setAttribute('aria-controls',panel.id)
   find.setAttribute('aria-expanded','false')
   find.onclick=()=>{
     panel.hidden=!panel.hidden
     find.setAttribute('aria-expanded',String(!panel.hidden))
   }
   if(expand)make(panel,'button',expand.label,'widen').onclick=expand.run
   make(panel,'p','You can also search the Australian New Zealand Clinical Trials Registry for other studies.')
   const a=make(panel,'a','Search ANZCTR ↗')
   a.href='https://www.anzctr.org.au/TrialSearch.aspx'
   a.target='_blank'
   a.rel='noopener noreferrer'
 }
 if(refine)make(container,'button','Refine with optional questions','refine-results').onclick=refine
}
