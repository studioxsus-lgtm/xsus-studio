import {createRelationalProjectResolver} from "./relational-project-resolver.js";
import {createReviewedSpecRepository} from "./relational-reviewed-spec-repository.js";
import {createSupabaseRestReviewClient} from "./supabase-rest-review-client.js";
import {readRelationalDatabaseConfig} from "./relational-database-config.js";
import {createRelationalPostgresPool} from "./relational-postgres-pool.js";
import {startStandaloneDeploymentServer} from "./standalone-server.js";
export async function startRelationalDeploymentServer({env=process.env,dependencies={},resolveOwnedProject,createUserClient,Pool}={}){
 const config=readRelationalDatabaseConfig(env);
 if(!config.enabled)return startStandaloneDeploymentServer({env,dependencies});
 if(!createUserClient&&(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(env.XSUS_APP_SUPABASE_URL??"")||!env.XSUS_APP_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")))throw new TypeError("Trusted authentication configuration required");
 const database=await createRelationalPostgresPool({connectionString:config.connectionString,Pool});
 try{
  const reviewed=createReviewedSpecRepository({query:database.query});
  const resolver=resolveOwnedProject??createRelationalProjectResolver({
   async readOwnedProject({ownerId,projectId}){
    const result=await database.query("SELECT id, owner_id FROM public.xsus_builder_projects WHERE id=$1 AND owner_id=$2",[projectId,ownerId]);
    if(result.rows.length!==1)return null;
    return {projectId:result.rows[0].id,ownerId:result.rows[0].owner_id};
   },
   readReviewedSpec:reviewed.readReviewedSpec
  });
  const auth=createUserClient??(token=>createSupabaseRestReviewClient({url:env.XSUS_APP_SUPABASE_URL,publishableKey:env.XSUS_APP_SUPABASE_PUBLISHABLE_KEY,accessToken:token}));
  const server=startStandaloneDeploymentServer({env,dependencies:{...dependencies,relationalDatabase:{query:database.query,resolveOwnedProject:resolver,createUserClient:auth}}});
  let closing;
  const close=()=>closing??=(database.close().catch(()=>console.warn("[xsus-relational-pool-close-failed]")));
  server.once("close",close);
  server.once("error",close);
  return server;
 }catch(error){await database.close();throw error;}
}
