import {readFileSync} from "node:fs";
import {loadDeepTransformer} from "../src/runtime/native/deep-transformer.js";
import {evaluateGeneration,buildGenerationLexicon,generateWithQualityGate} from "../src/runtime/native/generative-intelligence.js";
const read=name=>JSON.parse(readFileSync(new URL("../data/"+name,import.meta.url),"utf8"));
const dataset=read("xsus-progressive-corpus.json"),model=loadDeepTransformer(read("xsus-progressive-checkpoint.json"));
const evaluation=evaluateGeneration(model,dataset),lexicon=buildGenerationLexicon(dataset);
console.log(JSON.stringify({evaluation,qualityGate:["sq","en","fr"].map(language=>({language,...generateWithQualityGate(model,{language,prompt:{sq:"Një plan",en:"A clear plan",fr:"Un plan clair"}[language],lexicon,candidates:3,maxTokens:40})}))},null,2));
