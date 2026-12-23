export const palettes={
 gold:["825B18","EBC671"],ocean:["194E99","9CC5FF"],jade:["086356","75DCC3"],
 plum:["653699","D5AEFF"],ruby:["9B2941","FFAEBB"],slate:["344155","CAD6EB"]
};
export function validDesign(value){
 return typeof value==="string"&&/^(gold|ocean|jade|plum|ruby|slate)\.(light|dark)\.(serif|sans|mono)\.(top|bottom|side)\.(grid|list|table)\.(round|flat)(?:\.(overview|insights|catalog)\.(normal|compact|large))?$/.test(value);
}
