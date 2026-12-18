const $=s=>document.querySelector(s),dlg=$('dialog')
$('#more')?.addEventListener('click',e=>{let open=$('.cards').classList.toggle('all');e.target.textContent=open?'Show fewer ↑':'View all 16 ↓';e.target.setAttribute('aria-expanded',open)})
$('.ask').onclick=()=>dlg.showModal()
document.querySelectorAll('.ask').forEach(b=>b.onclick=()=>dlg.showModal())
$('#close').onclick=()=>dlg.close()
for(const [label,answer] of [['Find a trial', $('.cta')?'<a href="'+$('.cta').href+'">Take the trial quiz →</a>':'<a href="./#types" onclick="this.closest(\'dialog\').close()">Choose your cancer type</a> to see relevant searches.'],['Prepare for my appointment','Ask your oncologist which studies fit your diagnosis, which tests the team would need and how joining could affect your current care.'],['Contact a hospital','Use the study contact on the registry. You could ask “Is your hospital accepting referrals for this group? What information should my oncologist send, and how should they send it securely?”']]){let b=document.createElement('button');b.textContent=label;b.onclick=()=>$('#reply').innerHTML=answer;$('#actions').append(b)}

try{let last=localStorage.getItem('tw.last');if(!document.querySelector(".detail")&&last&&/^[a-z-]+$/.test(last))$('.resume').href='./my-trials/#'+last+':resume'}catch{}
