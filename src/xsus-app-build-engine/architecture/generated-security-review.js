import {generateStaticApp} from "../generator/code-generator.js";
export function reviewGeneratedSecurity(input,artifact){
 const expected=generateStaticApp(input.architecture,input.options);
 const candidate=artifact??expected;
 const issues=[];
 if(!Array.isArray(candidate.files)||candidate.files.length!==expected.files.length)issues.push({code:"unexpected-file-set"});
 const seen=new Set();
 for(const file of Array.isArray(candidate.files)?candidate.files.slice(0,100):[]){
  if(!file||typeof file.path!=="string"||typeof file.content!=="string"){issues.push({code:"invalid-file"});continue;}
  if(seen.has(file.path))issues.push({code:"duplicate-file"});
  seen.add(file.path);
  const original=expected.files.find(f=>f.path===file.path);
  if(!original){issues.push({code:"unexpected-file"});continue;}
  if(original.content!==file.content)issues.push({code:"artifact-content-mismatch",path:file.path});
 }
 for(const file of expected.files)if(!seen.has(file.path))issues.push({code:"missing-file",path:file.path});
 const requirements=["browser-xss-testing","content-security-policy","server-authorization","tenant-isolation","dependency-audit","secret-management"];
 return {issues,artifactIntegrityPassed:issues.length===0,requirements,securityVerified:false,productionReady:false,requiresReview:true};
}
