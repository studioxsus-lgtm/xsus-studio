import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {fineTuneDialogues,evaluateDialogueContext} from "../src/runtime/native/deep-transformer.js";
const read=name=>JSON.parse(readFileSync(new URL("../data/"+name,import.meta.url),"utf8"));
const base=read("xsus-instruction-checkpoint.json"),dataset=read("xsus-dialogue-corpus.json");
const {checkpoint,report}=fineTuneDialogues(base,dataset,{epochs:6,batchSize:8,learningRate:0.003,seed:321});
const complete={...report,baselineContext:evaluateDialogueContext(base,dataset),tunedContext:evaluateDialogueContext(checkpoint,dataset)};
const dest=resolve(process.argv[2]??"artifacts/dialogue-model");mkdirSync(dest,{recursive:true});writeFileSync(resolve(dest,"checkpoint.json"),JSON.stringify(checkpoint)+"\n");writeFileSync(resolve(dest,"report.json"),JSON.stringify(complete,null,2)+"\n");console.log(JSON.stringify(complete,null,2));
