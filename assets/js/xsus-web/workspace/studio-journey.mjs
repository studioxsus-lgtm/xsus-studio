// V20.1: one compact, truthful workbench overview. Actions navigate to
// existing controls only; they do not save, approve, publish or generate.
export function mountStudioJourney({document,t,onEdit,onReview,onPreview,onPublish,onProjects}){
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy)e.dataset.copy=copy;return e};
 const root=make('section');root.className='studio-journey';root.hidden=true;root.dataset.labelKey='Current project';
 const identity=make('div'),title=make('span','Current project'),name=make('strong'),state=make('p'),note=make('p','Saving a version does not publish it.'),actions=make('nav');
 identity.className='studio-journey-identity';title.className='studio-journey-eyebrow';name.className='studio-journey-name';state.className='studio-journey-state';state.setAttribute('role','status');note.className='studio-journey-note';actions.className='studio-journey-actions';actions.dataset.labelKey='Project shortcuts';
 identity.append(title,name,state);root.append(identity,actions,note);
 let reviewing=false;
 const entries=[['Edit with AI',()=>reviewing?onReview():onEdit()],['Go to preview',onPreview],['Publication options',onPublish],['Find my projects',onProjects]];
 const buttons=entries.map(([key,fn])=>{const b=make('button',key);b.type='button';b.addEventListener('click',()=>{if(!b.disabled)fn()});actions.append(b);return b});
 const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 return {root,render(snapshot,{projectName,working=false,draft=false,canPreview=true,canPublish=true}={}){
  const hasSource=!!snapshot.id&&Object.keys(snapshot.source?.files??{}).length>0;root.hidden=!hasSource;
  if(!hasSource){setText(name,'');setText(state,'');return}
  setText(name,projectName||t('Current project'));reviewing=!!snapshot.proposal;buttons[0].dataset.copy=reviewing?'Review AI proposal':'Edit with AI';setText(buttons[0],t(buttons[0].dataset.copy));
  // An accepted, persisted revision is different from a proposal, a
  // source/visual draft, or a request still running.
  const key=working||snapshot.busy?'Working…':snapshot.proposal?'Proposal awaiting approval':draft||snapshot.dirty?'Unsaved changes':Number.isSafeInteger(snapshot.revision)&&snapshot.revision>0?'Saved · Version':'Source ready';
  setText(state,t(key)+(key==='Saved · Version'?' '+snapshot.revision:''));state.dataset.state=key;
  // Navigation is nondestructive; do not imply that publication is enabled.
  buttons[1].disabled=!canPreview;buttons[2].disabled=!canPublish;
 }};
}
