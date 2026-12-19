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
     dialog.close();by('save-status').textContent='Saved on this browser. Open Saved trials to return to your list.'
     by('save-status').focus()
   }
 })
 return bookmark
}
