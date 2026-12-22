import {financePreview} from '../assets/js/xsus-app/finance-preview.js'
import {androidForms} from '../assets/js/xsus-app/android-forms.js'
import {unifiedAppFiles} from '../services/src/build-worker/unified-app-preview.js'
import fs from 'node:fs'
let i=0
for(let g of ["Krijo aplikacion Android për hotel me dhoma, rezervime, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për restorant me menu, porosi, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për klinikë me specialistë, termine, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për servis me shërbime, riparime, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për dyqan me inventar, shitje, fatura, pagesa dhe shpenzime"]){
 const spec=androidForms(g),files=new Map(unifiedAppFiles(spec).map(f=>[f.path,f.content]))
 financePreview(files,'test'+i,spec.pages)
 const dir='design-shots/view'+i++;fs.mkdirSync(dir,{recursive:true})
 for(const [path,content] of files)fs.writeFileSync(dir+'/'+path,content)
}
