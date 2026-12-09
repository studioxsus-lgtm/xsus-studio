export function createRelationalPostgresRepository({query}){
 if(typeof query!=="function")throw new TypeError("Database query required");
 return Object.freeze({
  async initializeOwnedSnapshot({ownerId,projectId,snapshot}){
   if(snapshot?.revision!==0||!snapshot.records||Object.values(snapshot.records).some(rows=>!Array.isArray(rows)||rows.length!==0))throw new TypeError("Invalid initial snapshot");
   const result=await query("INSERT INTO public.xsus_relational_snapshots (owner_id,project_id,revision,snapshot) VALUES ($1,$2,0,$3::jsonb) ON CONFLICT (owner_id,project_id) DO NOTHING RETURNING revision",[ownerId,projectId,JSON.stringify(snapshot)]);
   return result.rowCount===1;
  },
  async readOwnedSnapshot({ownerId,projectId}){
   const result=await query("SELECT owner_id, project_id, revision, snapshot FROM public.xsus_relational_snapshots WHERE owner_id=$1 AND project_id=$2",[ownerId,projectId]);
   const row=result.rows[0];if(!row)return null;
   if(row.snapshot?.revision!==Number(row.revision))throw new Error("Corrupt snapshot revision");
   return {ownerId:row.owner_id,projectId:row.project_id,snapshot:row.snapshot};
  },
  async compareAndSwapOwnedSnapshot({ownerId,projectId,expectedRevision,snapshot}){
   if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||snapshot?.revision!==expectedRevision+1)throw new TypeError("Invalid revision");
   const result=await query("UPDATE public.xsus_relational_snapshots SET snapshot=$1::jsonb, revision=$2, updated_at=now() WHERE owner_id=$3 AND project_id=$4 AND revision=$5 RETURNING revision",[JSON.stringify(snapshot),snapshot.revision,ownerId,projectId,expectedRevision]);
   return result.rowCount===1;
  }
 });
}
