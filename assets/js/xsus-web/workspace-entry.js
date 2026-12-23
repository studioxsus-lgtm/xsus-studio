import {supabase} from '../../../services/supabase-client.js';
import {mountPublicWorkspace} from './workspace/public-bootstrap.mjs?v=11';

const button=document.getElementById('xsus-ai-workspace-open');
const host=document.getElementById('xsus-ai-workspace');
const landing=document.getElementById('landing');
let mounted=null;

function openStudio(){
  if(!host)return;
  host.hidden=false;
  button?.setAttribute('aria-expanded','true');
  if(!mounted){
    try{
      mounted=mountPublicWorkspace({document,container:host,auth:supabase.auth});
    }catch(error){
      host.textContent='XSUS Web Studio could not open. Please refresh the page.';
      console.error('XSUS Web Studio startup failed',error);
      return;
    }
  }
  if(landing)landing.hidden=true;
}

button?.addEventListener('click',openStudio);
openStudio();


