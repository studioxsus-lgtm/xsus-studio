import {readRelationalDatabaseConfig} from "./relational-database-config.js";
import {createRelationalPostgresPool} from "./relational-postgres-pool.js";
import {startStandaloneDeploymentServer} from "./standalone-server.js";
export async function startRelationalDeploymentServer({env=process.env,dependencies={},resolveOwnedProject,createUserClient,Pool}={}){
 const config=readRelationalDatabaseConfig(env);
 if(!config.enabled)return startStandaloneDeploymentServer({env,dependencies});
 if(typeof resolveOwnedProject!=="function"||typeof createUserClient!=="function")throw new TypeError("Trusted project and authentication dependencies required");
 const database=await createRelationalPostgresPool({connectionString:config.connectionString,Pool});
 try{
  const server=startStandaloneDeploymentServer({env,dependencies:{...dependencies,relationalDatabase:{query:database.query,resolveOwnedProject,createUserClient}}});
  let closing;
  const close=()=>closing??=(database.close().catch(()=>console.warn("[xsus-relational-pool-close-failed]")));
  server.once("close",close);
  server.once("error",close);
  return server;
 }catch(error){await database.close();throw error;}
}
