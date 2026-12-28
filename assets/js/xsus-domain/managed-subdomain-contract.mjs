export const managedBase='sites.xsusstudio.com';
export const validSubdomainLabel=v=>typeof v==='string'&&/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(v)&&!v.startsWith('xn--')&&!/^\d+$/.test(v);
export function suggestSubdomainLabel(value){
 const clean=String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40).replace(/-+$/,'');
 return validSubdomainLabel(clean)?clean:''
}
export function checkedManagedSubdomain(value){
 if(!value||value.version!==1||value.base!==managedBase||!['unbound','reserved','active'].includes(value.stage)||!Number.isSafeInteger(value.revision)||value.revision<0)throw Error('Invalid managed subdomain');
 if(value.stage==='unbound'){if(value.label!==null||value.domain!==null||value.activeUrl!==null)throw Error('Invalid managed subdomain')}
 else if(!validSubdomainLabel(value.label)||value.domain!==value.label+'.'+managedBase||!(value.activeUrl===null||value.stage==='active'&&value.activeUrl==='https://'+value.domain+'/'))throw Error('Invalid managed subdomain');
 if(!(value.verifiedAt===null||Number.isSafeInteger(value.verifiedAt)&&value.verifiedAt>=0)||!(value.hostingReason===null||['dns_unresolved','route_not_verified','tls_or_connection','connection_failed','timeout','invalid_response'].includes(value.hostingReason)))throw Error('Invalid managed subdomain evidence');
 if(value.stage==='unbound'&&(value.verifiedAt!==null||value.hostingReason!==null)||value.stage==='active'&&(!Number.isSafeInteger(value.verifiedAt)||value.hostingReason!==null))throw Error('Invalid managed subdomain evidence');
 checkedHostingRenewal(value.renewal);return value
}

// Optional V11.7 evidence; older engines deliberately show no renewal status.
export function checkedHostingRenewal(value){
 if(value===undefined)return null;
 const timestamp=v=>v===null||Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000;
 const reasons=['dns_unknown','txt_not_verified','dns_unresolved','route_not_verified','tls_or_connection','connection_failed','timeout','invalid_response'];
 if(!value||typeof value.approved!=='boolean'||!timestamp(value.validUntil)||!timestamp(value.nextCheckAt)||!timestamp(value.lastAttemptAt)||!Number.isSafeInteger(value.failures)||value.failures<0||value.failures>16||!(value.lastFailureReason===null||reasons.includes(value.lastFailureReason))||value.approved!==(value.nextCheckAt!==null))throw Error('Invalid hosting renewal evidence');
 return value
}
