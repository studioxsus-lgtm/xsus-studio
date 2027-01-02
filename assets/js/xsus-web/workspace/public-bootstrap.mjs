import {createLogoClient} from '../../../xsus-logo/api-client.mjs?v=intelligent4';
import {createProjectLocation} from './project-location.mjs?v=183';
import {mountBusinessAccess} from './business-access-view.mjs?v=116';
import {mountProjectAccess} from './project-access-view.mjs?v=162';
import {studioText} from './studio-language.mjs?v=175';
import {createPromptDrafts,clearOtherPromptDrafts} from './prompt-drafts.mjs?v=175';
import {projectPreferences} from './project-preferences.mjs?v=44';
import {createSessionAdapter} from './auth-session.mjs';
import {createUnifiedWorkspace} from './unified-workspace.mjs?v=187';
import {mountUnifiedView} from './unified-view.mjs?v=197';
export function mountPublicWorkspace({document,container,auth,baseUrl='https://future-xsus-web-build-engine.onrender.com',fetchImpl}={}){
 if(!document||!container)throw TypeError('Invalid host');
 let app=null,view=null,accessView=null,businessView=null,session=null,disposed=false,identity=null,drafts=null;
 const navigation=createProjectLocation(document);
 const status=document.createElement('p');status.setAttribute('role','status');container.append(status);
 function clear(){businessView?.dispose();businessView=null;accessView?.dispose();accessView=null;view?.dispose();app?.reset();view=null;app=null}
 function render(id){if(disposed)return;if(identity&&identity!==id){drafts?.clear();navigation.clear()}identity=id;clear();drafts=null;status.textContent=id?'':studioText(document,'Sign in to generate and save websites.');if(!id||!session)return;
 const owner=id;
 const getToken=async()=>{if(disposed||identity!==owner)throw Error('Session changed');const token=await session.getToken();if(disposed||identity!==owner)throw Error('Session changed');return token};
 app=createUnifiedWorkspace({baseUrl,fetchImpl,requireProposalVerification:true,getToken});
 const logoClient=createLogoClient({getSession:async()=>({access_token:await getToken()})});
 let storage,tabStorage;try{storage=document.defaultView.localStorage}catch{}try{tabStorage=document.defaultView.sessionStorage}catch{}
 clearOtherPromptDrafts(tabStorage,owner);drafts=createPromptDrafts(tabStorage,owner);
 view=mountUnifiedView({document,container,app,preferences:projectPreferences(storage,owner),promptDrafts:drafts,navigation,logoClient});
 accessView=mountProjectAccess({document,container:container.querySelector('.studio-projects')??container,app,accountId:owner});
 businessView=mountBusinessAccess({document,container:container.querySelector('.studio-project-access')??container,app});
 setTimeout(()=>{if(!disposed&&identity===owner)view?.refresh()});
 }
 session=createSessionAdapter({auth,onIdentityChange:render});
 if(identity)render(identity);
 if(!identity)status.textContent=studioText(document,'Sign in to generate and save websites.');
 const ready=session.getToken().then(()=>true,()=>false);
 return Object.freeze({ready,dispose(){if(disposed)return;disposed=true;clear();session.dispose();status.remove()}});
}
