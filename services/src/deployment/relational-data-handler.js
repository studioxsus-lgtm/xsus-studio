export function createRelationalDataHandler({createUserClient,execute}){
 if(typeof createUserClient!=="function"||typeof execute!=="function")throw new TypeError("Required dependencies");
 const reply=(status,body)=>({status,body});
 return async ({authorization,body})=>{
  if(typeof authorization!=="string"||authorization.length>8200||!/^Bearer [A-Za-z0-9._~+/-]+=*$/.test(authorization))return reply(401,{error:"authentication_required"});
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["projectId","operation","command"].includes(k))||!["snapshot.read","transaction.commit"].includes(body.operation)||typeof body.projectId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.projectId))return reply(400,{error:"invalid_request"});
  if(body.operation==="snapshot.read"&&body.command!==undefined)return reply(400,{error:"invalid_request"});
  if(body.operation==="transaction.commit"&&(!body.command||typeof body.command!=="object"||Array.isArray(body.command)))return reply(400,{error:"invalid_request"});
  try{
   const token=authorization.slice(7),client=createUserClient(token);
   const verified=await client.auth.getUser(token);
   const ownerId=verified?.data?.user?.id;
   if(verified?.error||!ownerId)return reply(401,{error:"authentication_required"});
   const snapshot=await execute({ownerId,projectId:body.projectId.toLowerCase(),operation:body.operation,command:body.command,requestClient:client});
   return reply(200,{snapshot});
  }catch(error){
   if(error?.code==="relational_revision_conflict")return reply(409,{error:"revision_conflict"});
   if(error instanceof TypeError)return reply(400,{error:"invalid_request"});
   return reply(503,{error:"relational_data_unavailable"});
  }
 };
}
