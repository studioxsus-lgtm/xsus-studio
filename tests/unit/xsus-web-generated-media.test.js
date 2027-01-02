// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {graphicSubject,generateGraphicCandidates,generateLogoCandidates} from '../../assets/js/xsus-web/workspace/generated-media.mjs';
import {createLogoClient} from '../../assets/xsus-logo/api-client.mjs';
const jpeg='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEoop0ssk8zzTSNJLIxZ3c5ZieSST1NeufFn//2Q==';
const vector={version:'1.0.0',width:512,height:512,layers:[{type:'circle',id:'mark',cx:256,cy:256,r:160,fill:'#23704e'}]};
const variants=Array.from({length:3},()=>({document:vector,svg:'<script>unsafe raw SVG</script>'}));
describe('original media boundaries',()=>{
 it.each([['Palestër','fitness'],['travel illustration','travel'],['arkitekturë','architecture'],['boutique','shop'],['restorant','restaurant'],['pastrim','cleaning'],['foto e palestrës','photo'],['photorealistic gym','photo'],['gym restaurant',null],['unknown',null]])('resolves %s without inventing image types',(input,subject)=>expect(graphicSubject(input)).toBe(subject));
 it('refuses photo or ambiguous subject instead of making a fake photo',()=>{expect(()=>generateGraphicCandidates({document,prompt:'photo of gym',language:'en'})).toThrow('photo_generation_unavailable');expect(()=>generateGraphicCandidates({document,prompt:'gym and restaurant',language:'en'})).toThrow('graphic_subject_required')});
 it('calls existing logo API with scoped session, re-renders validated document, does not render raw SVG',async()=>{
  const fetchImpl=vi.fn(async()=>new Response(JSON.stringify({version:'1.0.0',requestId:'qa',status:'generated',kit:{variants}}),{status:200}));
  const client=createLogoClient({getSession:async()=>({access_token:'session-token'}),fetchImpl});const render=vi.fn(async()=>new Blob(['raster'],{type:'image/png'})),encode=vi.fn(async()=>jpeg);
  const out=await generateLogoCandidates({client,document,prompt:'Logo for PULSE FITNESS',language:'sq',seed:123,render,encode});expect(out).toHaveLength(3);expect(out.every(c=>c.kind==='logo'&&c.alt.includes('XSUS Logo'))).toBe(true);expect(render).toHaveBeenCalledTimes(3);expect(render.mock.calls[0][0]).toEqual(vector);expect(render.mock.calls[0][1].scale).toBe(.375);
  const [url,opts]=fetchImpl.mock.calls[0];expect(url).toBe('https://future-xsus-logo-engine.onrender.com/v1/public/generate');expect(opts.headers.authorization).toBe('Bearer session-token');expect(opts.credentials).toBe('omit');expect(JSON.parse(opts.body)).toEqual({prompt:'Logo for PULSE FITNESS',language:'sq',creative:{version:'2.0.0',seed:123,count:3}});
 });
 it('refuses invalid responses, review required, and unsafe graphic document instead of saving',async()=>{
  const render=vi.fn(),base={document,prompt:'Logo',language:'en',seed:1,render};for(const result of [{status:'review_required'},{status:'generated',kit:{variants:[{document:{...vector,graphic:{}}},...variants.slice(1)]}},{status:'generated',kit:{variants:variants.slice(1)}}])await expect(generateLogoCandidates({...base,client:{generate:async()=>result}})).rejects.toThrow();expect(render).not.toHaveBeenCalled();
 });
});
