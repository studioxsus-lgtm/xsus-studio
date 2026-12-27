import {supabase} from '../../../services/supabase-client.js';
import {mountDomainConnectionPanel} from './website-connections.mjs?v=19';
mountDomainConnectionPanel({document,auth:supabase.auth});
