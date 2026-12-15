import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {fineTuneInstructions,checkInstructionMaskGradients} from "../src/runtime/native/deep-transformer.js";
const read=name=>JSON.parse(readFileSync(new URL("../data/"+name,import.meta.url),"utf8"));
const gradients=checkInstructionMaskGradients();if(gradients.maxError>=1e-6)throw new Error("Gradient check failed");
const {checkpoint,report}=fineTuneInstructions(read("xsus-progressive-checkpoint.json"),read("xsus-instruction-corpus.json"),{epochs:4,batchSize:8,learningRate:0.003,seed:123});
const dest=resolve(process.argv[2]??"artifacts/instruction-model");mkdirSync(dest,{recursive:true});writeFileSync(resolve(dest,"checkpoint.json"),JSON.stringify(checkpoint)+"\n");writeFileSync(resolve(dest,"report.json"),JSON.stringify({...report,gradientCheck:gradients},null,2)+"\n");console.log(JSON.stringify(report,null,2));
