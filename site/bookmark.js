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

// Both public result views use the same progression. Never send filters to a registry.
function resultActions(card,study,save,expand,loadNext){
 const make=(root,tag,text,cls)=>{
   const e=document.createElement(tag)
   e.className=cls
   e.textContent=text
   root.append(e)
   if(tag==='button')e.type='button'
   return e
 }
 const row=make(card,'div','','row-actions study-choices')
 const find=make(row,'button','Find more results','find-more')
 const keep=make(row,'button','Save study','secondary')
 keep.setAttribute('aria-label','Save study '+study.name)
 keep.onclick=()=>save(study)
 find.onclick=()=>{
   const next=card.nextElementSibling
   if(next?.matches('article')){
     const title=next.querySelector('h3')
     title.tabIndex=-1
     title.focus({preventScroll:true})
     next.scrollIntoView({block:'start'})
     return
   }
   if(loadNext())return
   const existing=card.querySelector('.more-paths')
   if(existing){
     existing.hidden=!existing.hidden
     find.setAttribute('aria-expanded',String(!existing.hidden))
     return
   }
   const panel=make(card,'div','','more-paths')
   row.after(panel)
   const heading=make(panel,'strong','You’ve seen all studies for these filters.','')
   if(expand){
     const wide=make(panel,'button',expand.label,'widen')
     wide.onclick=expand.run
   }
   make(panel,'p','For other trials, search the Australian New Zealand Clinical Trials Registry using your cancer type.','')
   const a=make(panel,'a','Search ANZCTR ↗','')
   a.href='https://www.anzctr.org.au/TrialSearch.aspx'
   a.target='_blank'
   a.rel='noopener noreferrer'
   find.setAttribute('aria-expanded','true')
   heading.tabIndex=-1
   heading.focus()
 }
 return row
}
