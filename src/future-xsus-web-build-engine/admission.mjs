export function createAdmission({limit=60,windowMs=60000,maxSubjects=10000,maxActive=8,maxActivePerSubject=maxActive,maxRssBytes=536870912,clock=Date.now,memory=()=>process.memoryUsage().rss}={}){
 for(const n of [limit,windowMs,maxSubjects,maxActive,maxActivePerSubject,maxRssBytes])if(!Number.isSafeInteger(n)||n<1)throw TypeError('Invalid admission configuration');
 const subjects=new Map(),activeBySubject=new Map();let active=0,nextExpiry=Infinity;
 return Object.freeze({
 acquire(subject){if(typeof subject!=='string'||!subject||subject.length>200)throw TypeError('Invalid subject');
 const now=clock();if(!Number.isFinite(now))throw Error('Invalid clock');
 if(now>=nextExpiry){nextExpiry=Infinity;for(const [key,value] of subjects){if(now>=value.until)subjects.delete(key);else nextExpiry=Math.min(nextExpiry,value.until)}}
 if(active>=maxActive||memory()>=maxRssBytes)throw Error('Service capacity exceeded');
 if((activeBySubject.get(subject)??0)>=maxActivePerSubject)throw Error('Account concurrency exceeded');
 let entry=subjects.get(subject);
 if(!entry){if(subjects.size>=maxSubjects)throw Error('Rate capacity exceeded');entry={count:0,until:now+windowMs};subjects.set(subject,entry);nextExpiry=Math.min(nextExpiry,entry.until)}
 if(entry.count>=limit)throw Error('Rate limit exceeded');
 entry.count++;active++;activeBySubject.set(subject,(activeBySubject.get(subject)??0)+1);let released=false;
 return ()=>{if(!released){released=true;active--;const n=activeBySubject.get(subject)-1;if(n)activeBySubject.set(subject,n);else activeBySubject.delete(subject)}};
 },
 diagnostics:()=>({active,subjects:subjects.size,maxActive,maxSubjects})
 });
}
