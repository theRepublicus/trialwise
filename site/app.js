const $=s=>document.querySelector(s)
$('#more')?.addEventListener('click',e=>{let open=$('.cards').classList.toggle('all');e.target.textContent=open?'Show fewer ↑':'View all 16 ↓';e.target.setAttribute('aria-expanded',open)})
function startQuiz(){
 const choice=$('#pick').value
 if(!choice){$('#pick').focus();$('#pick').reportValidity();return}
 const slug=choice.includes('my-trials/')?'brain-cancer':choice.split('/')[1].replace('-clinical-trials','')
 location.href='./my-trials/#'+slug
}
