import {readFileSync,writeFileSync,mkdirSync,renameSync,openSync,closeSync,fsyncSync,existsSync,statSync,unlinkSync} from "node:fs";
import {resolve} from "node:path";
import {createHash,randomBytes} from "node:crypto";
import {prepareTrainingDataset} from "../src/runtime/native/dataset-intelligence.js";
import {trainProgressiveDeepTransformer,loadDeepTransformer,evaluateDeepTransformer} from "../src/runtime/native/deep-transformer.js";
const hash=s=>createHash("sha256").update(s,"utf8").digest("hex");
const args=process.argv.slice(2),resume=args.includes("--resume"),paths=args.filter(x=>x!=="--resume");
if(paths.length>1||paths.some(x=>x.startsWith("--")))throw new Error("Usage: node scripts/train-xsus-progressive.mjs [output-directory] [--resume]");
const destination=resolve(paths[0]??"artifacts/progressive-model");mkdirSync(destination,{recursive:true});
const corpus=JSON.parse(readFileSync(new URL("../data/xsus-progressive-corpus.json",import.meta.url),"utf8")),data=prepareTrainingDataset(corpus);
const statePath=resolve(destination,"state.json");
function atomic(path,content){
 const temp=path+"."+randomBytes(8).toString("hex")+".tmp";
 let fd;
 try{fd=openSync(temp,"wx",0o600);writeFileSync(fd,content,"utf8");fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(temp,path)}
 finally{if(fd!==undefined)closeSync(fd);if(existsSync(temp))unlinkSync(temp)}
}
function readState(){
 if(statSync(statePath).size>5000000)throw new Error("State size limit");
 const envelope=JSON.parse(readFileSync(statePath,"utf8"));
 if(typeof envelope.payload!=="string"||hash(envelope.payload)!==envelope.sha256||envelope.datasetSha256!==data.manifest.datasetSha256)throw new Error("State checksum or dataset mismatch");
 return JSON.parse(envelope.payload);
}
if(resume&&!existsSync(statePath))throw new Error("No saved training state");
if(!resume&&existsSync(statePath))throw new Error("State already exists; use --resume or a new output directory");
let state=resume?readState():null;
while(!state?.complete){
 state=trainProgressiveDeepTransformer(data.training,{resume:state,epochsToRun:1});
 const payload=JSON.stringify(state);
 atomic(statePath,JSON.stringify({datasetSha256:data.manifest.datasetSha256,sha256:hash(payload),payload})+"\n");
 console.log(JSON.stringify({epoch:state.completedEpochs,total:state.plan.epochs,loss:state.checkpoint.training.finalCrossEntropy,steps:state.optimizer.step}));
}
const model=loadDeepTransformer(state.checkpoint),payload=JSON.stringify(state.checkpoint),report={experimental:true,productionReady:false,backend:"cpu-js",gpuExecuted:false,dataset:data.manifest,training:state.checkpoint.training,evaluation:evaluateDeepTransformer(model,data.evaluation),untrainedEvaluation:evaluateDeepTransformer(model,data.evaluation,{untrained:true}),checkpointSha256:hash(payload)};
atomic(resolve(destination,"checkpoint.json"),payload+"\n");atomic(resolve(destination,"report.json"),JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report,null,2));
