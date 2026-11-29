export const sculptedDirections=['swept-axis','fluid-cross','swept-loop','open-wave','ascending-arc','ribbon-peak'];
export function sculptedBrief(prompt){return /avoid generic icons|éviter les icônes génériques|shmang ikonat gjenerike/iu.test(prompt)&&/premium|minimalist|elegant|élégant|elegantë/iu.test(prompt);}
export function sculptedOrder(prompt){
 const p=prompt.split(/\b(?:avoid|without|exclude|éviter|sans|shmang|pa)\s+/iu)[0];
 const preferred=/energy|énergie|energji/iu.test(p)?['fluid-cross','open-wave']: /innovation|inovacion/iu.test(p)?['swept-axis','ascending-arc']:[];
 return [...sculptedDirections].sort((a,b)=>Number(preferred.includes(b))-Number(preferred.includes(a)));
}
