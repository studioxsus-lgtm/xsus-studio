import {generateStaticApp} from "../generator/code-generator.js";
import {createProjectArchitecture} from "./project-architect.js";
export function reviewApplicationPerformance(input,{maxTotalBytes=200000,maxFileBytes=100000,maxRoutes=50,maxComponents=500}={}){
 const limits={maxTotalBytes,maxFileBytes,maxRoutes,maxComponents};
 for(const value of Object.values(limits))if(!Number.isSafeInteger(value)||value<1)throw new TypeError("Invalid performance budget");
 const architecture=createProjectArchitecture(input.architecture);
 const artifact=generateStaticApp(architecture,input.options);
 const files=artifact.files.map(f=>({path:f.path,bytes:Buffer.byteLength(f.content,"utf8")}));
 const totalBytes=files.reduce((sum,f)=>sum+f.bytes,0);
 const routeCount=architecture.routes.length;
 const componentCount=Object.values(input.options?.components??{}).reduce((sum,list)=>sum+list.length,0);
 const issues=[];
 const check=(code,actual,limit,path)=>{if(actual>limit)issues.push({code,actual,limit,...(path?{path}:{})});};
 check("total-size",totalBytes,maxTotalBytes);
 for(const file of files)check("file-size",file.bytes,maxFileBytes,file.path);
 check("route-count",routeCount,maxRoutes);
 check("component-count",componentCount,maxComponents);
 const recommendations=[...new Set(issues.map(i=>({"total-size":"Reduce generated payload","file-size":"Review oversized file and consider splitting","route-count":"Review navigation structure","component-count":"Review component density"})[i.code]))];
 return {files,totalBytes,routeCount,componentCount,limits,issues,recommendations,budgetPassed:issues.length===0,runtimeMeasured:false,optimizationApplied:false,productionReady:false};
}
