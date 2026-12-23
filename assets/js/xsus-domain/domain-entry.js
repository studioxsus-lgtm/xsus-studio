import {supabase} from '../../../services/supabase-client.js';
import {mountDomainConnections} from './website-connections.mjs?v=15';
const host=document.getElementById('connect-website');
if(host){const project=new URL(location.href).searchParams.get('project');try{mountDomainConnections({document,container:host,auth:supabase.auth,initialProject:project})}catch{host.textContent='XSUS Domain connection service could not open.'}}
