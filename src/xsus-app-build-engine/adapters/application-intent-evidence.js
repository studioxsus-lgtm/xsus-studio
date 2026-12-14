const vocabulary={
 actions:{create:["create","add","krijo","shto","créer","ajouter"],update:["edit","update","modifiko","përditëso","modifier"],delete:["delete","remove","fshi","hiq","supprimer"],view:["view","show","shfaq","voir","afficher"],search:["search","kërko","rechercher"],approve:["approve","mirato","approuver"],export:["export","eksporto","exporter"]},
 roles:{administrator:["admin","administrator","administrateur"],customer:["customer","client","klient","klientët"],employee:["employee","staff","punonjës","employé"],manager:["manager","menaxher","responsable"],guest:["guest","vizitor","invité"]}
};
export function reviewApplicationIntent(evidence){
 if(!Array.isArray(evidence?.evidence))throw new TypeError("Invalid intent evidence");
 const result={actions:[],roles:[]};
 for(const clause of evidence.evidence){
  const words=new Set(clause.text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]);
  const status=clause.signals.includes("exclusion")?"excluded-or-conflicting":clause.signals.includes("uncertainty")?"uncertain":"mentioned";
  for(const [category,entries] of Object.entries(vocabulary)){
   for(const [id,aliases] of Object.entries(entries)){
    const alias=aliases.find(word=>words.has(word));
    if(alias)result[category].push(Object.freeze({id,alias,clauseIndex:clause.index,status}));
   }
  }
 }
 return Object.freeze({version:"1.0.0",method:"lexical-evidence",advisory:true,actions:Object.freeze(result.actions),roles:Object.freeze(result.roles)});
}
