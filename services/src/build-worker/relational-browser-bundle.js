import {readFileSync} from "node:fs";
const modules=["unified-app-spec","dynamic-backend-contract","relational-records","relational-options","relational-integrity","relational-transactions","relational-storage","relational-runtime","relational-ui","relational-preview-port-client"];
export function relationalBrowserBundle(){
 const sources=modules.map(name=>{
  const source=readFileSync(new URL("./"+name+".js",import.meta.url),"utf8");
  return source.replace(/^import [^\n]+;\s*$/gm,"").replace(/^export /gm,"");
 });
 // Module-private identifiers remain isolated; exported functions are explicitly exposed.
 const exports=[["validateUnifiedAppSpec"],["compileBackendContract","validateBackendRecord"],["normalizeRecords","updateRecord","removeRecord"],["resolveRelationOptions","validateRelationSelection"],["validateRelationalSnapshot","deleteRelationalRecord"],["applyRelationalTransaction"],["createRelationalStorage"],["createRelationalRuntime"],["bindRelationSelect"],["createRelationalPreviewPortClient"]];
 return 'const randomUUID=()=>crypto.randomUUID();\n'+sources.map((source,i)=>'const {'+exports[i].join(",")+'}=(()=>{\n'+source+'\nreturn {'+exports[i].join(",")+'};\n})();').join("\n");
}
