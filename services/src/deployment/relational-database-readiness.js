export async function assertRelationalDatabaseReady(query){
 if(typeof query!=="function")throw new TypeError("Database query required");
 const result=await query(`SELECT current_user AS identity,
 has_table_privilege(current_user,'public.xsus_relational_snapshots','SELECT') AS snapshot_read,
 has_table_privilege(current_user,'public.xsus_relational_snapshots','INSERT') AS snapshot_insert,
 has_table_privilege(current_user,'public.xsus_relational_snapshots','UPDATE') AS snapshot_update,
 has_table_privilege(current_user,'public.xsus_relational_snapshots','DELETE') AS snapshot_delete,
 has_table_privilege(current_user,'public.xsus_relational_reviewed_specs','SELECT') AS spec_read,
 has_table_privilege(current_user,'public.xsus_relational_reviewed_specs','INSERT,UPDATE,DELETE') AS spec_write,
 (SELECT count(*)::int FROM pg_class WHERE oid IN ('public.xsus_relational_snapshots'::regclass,'public.xsus_relational_reviewed_specs'::regclass) AND relrowsecurity AND relforcerowsecurity) AS protected_tables,
 (SELECT NOT rolsuper AND NOT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS restricted_role`);
 const row=result.rows?.[0];
 if(!row||row.identity!=="xsus_relational_login"||row.snapshot_read!==true||row.snapshot_insert!==true||row.snapshot_update!==true||row.snapshot_delete!==false||row.spec_read!==true||row.spec_write!==false||row.protected_tables!==2||row.restricted_role!==true)throw new Error("Relational database readiness failed");
 return true;
}
