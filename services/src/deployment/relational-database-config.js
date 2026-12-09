export function readRelationalDatabaseConfig(env=process.env){
 if(env.XSUS_RELATIONAL_DATA_ENABLED!=="true")return Object.freeze({enabled:false});
 let url;try{url=new URL(env.XSUS_RELATIONAL_DATABASE_URL)}catch{throw new Error("Relational database configuration missing or invalid")}
 const user=decodeURIComponent(url.username);
 if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname||!url.password||url.pathname!=="/postgres"||url.search||url.hash||!(user==="xsus_relational_login"||/^xsus_relational_login\.[a-z0-9]{20}$/.test(user)))throw new Error("Dedicated relational database identity required");
 return Object.freeze({enabled:true,connectionString:env.XSUS_RELATIONAL_DATABASE_URL});
}
