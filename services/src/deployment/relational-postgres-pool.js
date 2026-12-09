export async function createRelationalPostgresPool({connectionString,Pool}={}){
 if(typeof connectionString!=="string")throw new TypeError("Database connection required");
 let url;try{url=new URL(connectionString)}catch{throw new TypeError("Invalid database connection")}
 if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname||!url.username||!url.password||url.pathname.length<2||url.search||url.hash)throw new TypeError("Invalid database connection");
 const Constructor=Pool??(await import("pg")).Pool;
 const pool=new Constructor({connectionString,max:4,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,statement_timeout:10000,ssl:{rejectUnauthorized:true}});
 pool.on("error",()=>console.warn("[xsus-relational-pool-error]"));
 try{await pool.query("SELECT 1");}catch{await pool.end();throw new Error("Relational database unavailable");}
 return Object.freeze({query:(sql,params)=>pool.query(sql,params),close:()=>pool.end()});
}
