const form=document.querySelector('form'),{day,until}=form.elements
const now=new Date()
day.min=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
form.oninput=()=>{document.querySelector('output').textContent='';if(until)until.setCustomValidity(until.value && until.value<=day.value?'Zgjidh datën pas mbërritjes.':'')}
form.onsubmit=e=>{
 e.preventDefault()
 document.querySelector('output').textContent='Kërkesë për '+document.querySelector('strong').textContent+' · '+Array.from(form.querySelectorAll('label'),l=>l.firstChild.textContent+' '+l.lastElementChild.value).join(' · ')+' — Shembull, nuk është dërguar.'
}