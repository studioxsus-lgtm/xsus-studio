import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
import {galleryScript,libraryArchiveGalleryScript} from '../gallery-runtime.mjs';
import {publicCsp,inspectPublicationSource} from '../publication.mjs';
test('the public renderer adds the exact trusted viewer for a generic gallery, including old saved sources',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-gallery-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:async input=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:input.name,pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Gallery QA'}]}]})}})});
 const {id}=(await runtime.generate('owner',{prompt:'QA gallery',name:'QA gallery',language:'en'})).job;
 const raw=await readFile(new URL('./media-library.test.mjs',import.meta.url),'utf8'),first=raw.match(/const first='([^']+)'/)[1],second=raw.match(/const second='([^']+)'/)[1];
 await runtime.mutateMedia('owner',id,{action:'upload',expectedRevision:0,data:first,alt:'Approved image'});await runtime.mutateMedia('owner',id,{action:'upload',expectedRevision:1,data:second,alt:'Private image'});
 const {files}=importArchive((await runtime.download('owner',id)).archive);files['index.html']=files['index.html'].replace('</main>','<section class="xs-library-gallery"><h2>Gallery</h2><div class="xs-library-grid"><figure><img src="'+first+'" alt="Approved image"></figure></div></section></main>');
 // Reproduce the actual Studio media-library path: the static ZIP keeps
 // the exact legacy library runtime. The public sanitizer strips the tag.
 files['index.html']=files['index.html'].replace('</body>','<script src="xs-gallery.js" defer></script></body>');
 files['xs-gallery.js']=libraryArchiveGalleryScript;
 assert(inspectPublicationSource(files,'index.html').ok);
 for(const source of [galleryScript,libraryArchiveGalleryScript])assert(inspectPublicationSource({...files,'xs-gallery.js':source},'index.html').ok);
 for(const source of ['alert(1)',libraryArchiveGalleryScript+';fetch("https://example.invalid")',''])assert.deepEqual(inspectPublicationSource({...files,'xs-gallery.js':source},'index.html'),{ok:false,reason:'unsafe_script'});
 assert.deepEqual(inspectPublicationSource({...files,'index.html':files['index.html'].replace('xs-library-gallery','not-gallery')},'index.html'),{ok:false,reason:'unsafe_script'});
 assert.deepEqual(inspectPublicationSource({...files,'index.html':files['index.html'].replace('</body>','<script src="xs-gallery.js" defer></script></body>')},'index.html'),{ok:false,reason:'unsafe_script'});
 await runtime.saveVersion('owner',id,files,0);
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert((await runtime.checkPublication('owner',id,input)).ready);
 const preview=await runtime.previewPublication('owner',id,{...input,path:'index.html'});assert(preview.html.includes(galleryScript));assert(!preview.html.includes(libraryArchiveGalleryScript));assert(!preview.html.includes('src="xs-gallery.js"'));assert(!preview.html.includes(second));assert(preview.html.includes('XSUS full image viewer'));
 assert(publicCsp.includes("'sha256-"+createHash('sha256').update(galleryScript).digest('base64')+"'"));
 assert(preview.html.includes('form-action \'none\''));
});
