// The active saved project belongs to this tab's URL, not a global preference.
// IDs are only navigation hints: the unified Studio still checks the signed-in
// user's completed-project list before opening any project.
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validPage=path=>typeof path==='string'&&path.length<=180&&/^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.html$/i.test(path);
export function createProjectLocation(document){
 const win=document.defaultView;
 function read(){
  try{const u=new URL(win.location.href),id=u.searchParams.get('project'),page=u.searchParams.get('preview');return {id:uuid.test(id??'')?id:null,page:validPage(page)?page:null}}
  catch{return {id:null,page:null}}
 }
 function change(update){
  try{const u=new URL(win.location.href),before=u.href;update(u.searchParams);if(u.href!==before)win.history.replaceState(win.history.state,'',u.href)}
  catch{/* A blocked history API must not prevent a saved project from opening. */}
 }
 return Object.freeze({
  read,
  remember(id,page){
   if(typeof id!=='string'||!uuid.test(id))return;
   change(params=>{
    if(params.get('project')!==id)params.delete('preview');
    params.set('project',id);
    if(validPage(page))params.set('preview',page);
    else if(page===null)params.delete('preview');
   });
  },
  clear(){change(params=>{params.delete('project');params.delete('preview')})}
 });
}
