const $=s=>document.querySelector(s),dlg=$('dialog')
$('#more')?.addEventListener('click',e=>{let open=$('.cards').classList.toggle('all');e.target.textContent=open?'Show fewer ↑':'View all 16 ↓';e.target.setAttribute('aria-expanded',open)})
$('.ask').onclick=()=>dlg.showModal()
document.querySelectorAll('.ask').forEach(b=>b.onclick=()=>dlg.showModal())
$('#close').onclick=()=>dlg.close()
for(const [label,answer] of [['Why consider a trial?','Some studies test new treatments. Others look at how to manage symptoms. Ask your doctor what you might gain, what could go wrong and what other options you have.'],
['Do I have to join?','No. You can ask questions, take time to decide and say no. Joining a trial is voluntary.'],
['Find a trial', $('.cta')?'<a href="'+$('.cta').href+'">Take the trial quiz →</a>':'<a href="./#types" onclick="this.closest(\'dialog\').close()">Choose your cancer type</a> to see relevant searches.'],['Prepare for my appointment','Ask your oncologist which studies fit your diagnosis, which tests the team would need and how joining could affect your current care.'],['Contact a hospital','Open a study and look under “Who do I contact?”.  You could ask “Is your hospital accepting referrals for this group? What information should my oncologist send, and how should they send it securely?”']]){let b=document.createElement('button');b.textContent=label;b.onclick=()=>$('#reply').innerHTML=answer;$('#actions').append(b)}


function startQuiz(){
 const choice=$('#pick').value
 if(!choice){$('#pick').focus();$('#pick').reportValidity();return}
 const slug=choice.includes('my-trials/')?'brain-cancer':choice.split('/')[1].replace('-clinical-trials','')
 location.href='./my-trials/#'+slug
}
