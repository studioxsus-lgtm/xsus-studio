// Build a deterministic integrity manifest ONLY from files supplied by a trusted server-side builder.
// This does not authenticate the source, extract browser snapshots, or deploy anything.
import {createHash} from 'node:crypto';
const namesFor=files=>['index.html','styles.css',Object.hasOwn(files,'main.js')?'main.js':'app.js'];
const MAX_FILE=1024*1024;
const MAX_TOTAL=2*1024*1024;
export function createTrustedArtifactManifest(files) {
 if(!files || typeof files!=='object' || Array.isArray(files) ||
    Object.keys(files).length!==3 ||
    !namesFor(files).every(name=>Object.hasOwn(files,name) && typeof files[name]==='string'))
   throw new TypeError('Exactly three server-generated text artifacts are required');
 let total=0;
 const records=namesFor(files).map(name=>{
  const bytes=Buffer.from(files[name],'utf8');
  total+=bytes.length;
  if(bytes.length>MAX_FILE || total>MAX_TOTAL) throw new RangeError('Trusted artifact size limit exceeded');
  return Object.freeze({name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 });
 return Object.freeze({schemaVersion:1,verifiedSource:false,deployable:false,
   files:Object.freeze(records)});
}
