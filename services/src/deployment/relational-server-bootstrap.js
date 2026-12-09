import {createRelationalPostgresPool} from "./relational-postgres-pool.js";
import {startStandaloneDeploymentServer} from "./standalone-server.js";
export async function startRelationalDeploymentServer({env=process.env,dependencies={},resolveOwnedProject,createUserClient,Pool}={}){
 if(env.XSUS_RELATIONAL_DATA_ENABLED!=="true")return startStandaloneDeploymentServer({env,dependencies});
 if(typeof resolveOwnedProject!=="function"||typeof createUserClient!=="function")throw new TypeError("Trusted project and authentication dependencies required");
 const database=await createRelationalPostgresPool({connectionString:env.XSUS_RELATIONAL_DATABASE_URL,Pool});
 try{
  const server=startStandaloneDeploymentServer({env,dependencies:{...dependencies,relationalDatabase:{query:database.query,resolveOwnedProject,createUserClient}}});
  let closing;
  const close=()=>closing??=(database.close().catch(()=>console.warn("[xsus-relational-pool-close-failed]")));
  server.once("close",close);
  server.once("error",close);
  return server;
 }catch(error){await database.close();throw error;}
}
