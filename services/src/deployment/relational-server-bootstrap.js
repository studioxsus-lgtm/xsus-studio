import {assertRelationalDatabaseReady} from "./relational-database-readiness.js";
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
  await assertRelationalDatabaseReady(database.query);
  const reviewed=createReviewedSpecRepository({query:database.query});
  const resolver=resolveOwnedProject??createRelationalProjectResolver({
   async readOwnedProject({ownerId,projectId},client){
    if(typeof client?.from!=="function")return null;
    const result=await client.from("xsus_builder_projects").select("id,owner_id").eq("id",projectId).eq("owner_id",ownerId).maybeSingle();
    if(result.error||!result.data)return null;
    return {projectId:result.data.id,ownerId:result.data.owner_id};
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
