import {restyle,designRequest} from '../assets/js/xsus-app/business-design.js'
import {financePreview} from '../assets/js/xsus-app/finance-preview.js'
import {androidForms} from '../assets/js/xsus-app/android-forms.js'
import {unifiedAppFiles} from '../services/src/build-worker/unified-app-preview.js'
import fs from 'node:fs'
let i=0
for(let g of ["Krijo aplikacion Android për hotel me dhoma, rezervime, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për restorant me menu, porosi, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për klinikë me specialistë, termine, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për servis me shërbime, riparime, fatura, pagesa dhe shpenzime","Krijo aplikacion Android për dyqan me inventar, shitje, fatura, pagesa dhe shpenzime"]){
 const spec=androidForms(g),files=new Map(unifiedAppFiles(spec).map(f=>[f.path,f.content]))
 financePreview(files,'test'+i,spec.pages)
 const command=["Ndrysho dizajnin e hotelit në stil luksoz, me ngjyrë të zezë dhe të artë, menu anësore, tabelë dhe grafik financiar.","Stil klasik i kuq, navigim sipër, dy kolona, forma katrore, katalogu në fillim, kompakt","Tema blu e ndriçuar, listë, navigim sipër, grafik dhe karta të mëdha","Stil vjollcë i errët, mono, tabelë, navigim poshtë, kompakt","Tema e gjelbër e errët, dy kolona, menu anësore, katalogu në fillim"][i]
 const styled=restyle(Object.fromEntries(files),designRequest(command)[1])
 if(!styled||styled["main.js"]!==files.get("main.js")||styled["index.html"]!==files.get("index.html"))throw Error("Non-visual change")
 files.set("v1.css",files.get("styles.css"))
 files.set("styles.css",styled["styles.css"])
 const dir='design-shots/view'+i++;fs.mkdirSync(dir,{recursive:true})
 for(const [path,content] of files)fs.writeFileSync(dir+'/'+path,content)
}
