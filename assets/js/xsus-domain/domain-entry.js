import {supabase} from '../../../services/supabase-client.js';
import {mountDomainConnectionPanel} from './website-connections.mjs?v=18';
mountDomainConnectionPanel({document,auth:supabase.auth});
