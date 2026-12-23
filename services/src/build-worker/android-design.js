import {palettes,validDesign} from "./design-contract.js";

// Accept only known tokens. No user text is emitted into Kotlin.
export function styleBusiness(files,design){
 if(!validDesign(design))throw Error("Invalid design");
 const [palette,mode,font,nav,layout,shape,order,size]=design.split(".");
 const dark=mode==="dark",seed=palettes[palette][Number(dark)],ink=dark?"101116":"FFFFFF";
 const family={serif:"Serif",sans:"SansSerif",mono:"Monospace"}[font];
 const type=["headlineSmall","titleLarge","titleMedium","labelLarge","labelMedium","bodyLarge","bodyMedium","bodySmall"].map(key=>key+"=base."+key+".copy(fontFamily=family)").join(",\n        ");
 const radius=shape==="round"?20:4;
 files[1].content=files[1].content.replace("import androidx.compose.material3.*","import androidx.compose.material3.*\nimport androidx.compose.ui.unit.dp").replace(/    val seed =[\s\S]*?\n}/,`    val seed = Color(0xFF${seed})
    val family = androidx.compose.ui.text.font.FontFamily.${family}
    val base = Typography()
    val scheme = ${dark?"dark":"light"}ColorScheme(primary=seed,onPrimary=Color(0xFF${ink}),secondaryContainer=seed,onSecondaryContainer=Color(0xFF${ink}),background=Color(0xFF${dark?"101114":"F6F7F9"}),surface=Color(0xFF${dark?"1A1B1F":"FFFFFF"}))
    val edge = androidx.compose.foundation.shape.RoundedCornerShape(${radius}.dp)
    MaterialTheme(colorScheme=scheme,shapes=Shapes(medium=edge,large=edge),typography=Typography(
        ${type}
    ),content=content)
}`);
 const screen=files[2].content;
 if(!screen.includes("private fun Overview("))throw Error("Unsupported design target");
 files[2].content=arrange(screen,nav,layout,order,size)
  .replace('import androidx.compose.foundation.layout.*','import androidx.compose.foundation.layout.*\nimport androidx.compose.foundation.verticalScroll')
  .replace(/private val accent=[\s\S]*?\n}\)/,"private val accent=androidx.compose.ui.graphics.Color(0xFF"+seed+")")
  .replace("val white=androidx.compose.ui.graphics.Color.White","val white=MaterialTheme.colorScheme.onPrimary")
  .replace("chunked(if(hotel||dining)2 else 1)","chunked("+(layout==="grid"?2:1)+")")
  .replace("Scaffold(bottomBar={",nav==="top"?"Scaffold(topBar={":"Scaffold(bottomBar={")
  .replace("NavigationBar {",nav==="top"?"NavigationBar(windowInsets=WindowInsets.statusBars) {":"NavigationBar {");
}

// Reorder complete Compose blocks without changing record storage or actions.
function arrange(source,nav,layout,order,size){
 const start=source.indexOf("        if(hotel||clinic){",source.indexOf("private fun Overview("));
 const catalog=source.indexOf("        Text(sheets[3].title+",start);
 const end=source.indexOf("        if(maxOf(matches.size",catalog);
 if(start<0||catalog<start||end<catalog)throw Error("Missing dashboard sections");
 const schedule=source.slice(start,catalog);
 const cards=layout==="table"?source.slice(catalog,source.indexOf("        matches.take",catalog))+ `
        Row(Modifier.fillMaxWidth()) {
            Text("Emri",Modifier.weight(1.2f))
            Text("Gjendja",Modifier.weight(1f))
            Text("EUR",Modifier.weight(0.85f))
        }
        matches.take(limit).forEach { r ->
            val booked=scheduled.count { it[3].equals(r[0],true) }
            val stock=summary.stock[r[0].lowercase()]
            val state=when { hotel->if(booked>0)"Zënë" else "E lirë";clinic->booked.toString()+" termine";shop->"Stok "+stock;else->r[0] }
            OutlinedCard(onClick={pick(r[0])},enabled=(!hotel||booked==0)&&(!shop||stock!=0L)&&(!(hotel||clinic)||date>=today),modifier=Modifier.fillMaxWidth()){
                Row(Modifier.fillMaxWidth().padding(8.dp)){
                    Text(r[1],Modifier.weight(1.2f))
                    Text(state,Modifier.weight(1f))
                    Text(r.last(),Modifier.weight(0.85f))
                }
            }
        }
`:source.slice(catalog,end);
 const chart=`
        OutlinedCard(Modifier.fillMaxWidth()){
            Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                Text("Financat · Gjithë periudha",style=MaterialTheme.typography.titleMedium)
                val peak=maxOf(1L,maxOf(summary.billed,summary.paid,summary.cost))
                listOf("Faturuar" to summary.billed,"Arkëtuar" to summary.paid,"Shpenzime" to summary.cost).forEachIndexed { index,entry ->
                    Text(entry.first+"  ·  "+eur(entry.second))
                    Surface(color=MaterialTheme.colorScheme.surfaceVariant,modifier=Modifier.fillMaxWidth().height(9.dp)){
                        Box(Modifier.fillMaxWidth()){
                            Surface(color=accent.copy(alpha=1f-index*0.19f),modifier=Modifier.height(9.dp).fillMaxWidth(entry.second.toFloat()/peak.toFloat())){}
                        }
                    }
                }
            }
        }
`;
 const spacing=size==="compact"?6:size==="large"?18:10;
 let out=(source.slice(0,start)+(order==="catalog"?cards+schedule:order==="insights"?chart+schedule+cards:schedule+cards)+source.slice(end))
 .replaceAll("Arrangement.spacedBy(10.dp)","Arrangement.spacedBy("+spacing+".dp)")
 .replaceAll("Modifier.padding(12.dp)","Modifier.padding("+(spacing+2)+".dp)")
 .replace("Modifier.fillMaxWidth().padding(8.dp)","Modifier.fillMaxWidth().padding("+spacing+".dp)");
 if(nav!=="side")return out;
 const bar=out.indexOf("    Scaffold(bottomBar={");
 const content=out.indexOf("    }) { padding ->",bar);
 if(bar<0||content<0)throw Error("Missing Android navigation");
 return out.slice(0,bar)+`
    var menuOpen by rememberSaveable { mutableStateOf(false) }
    if(menuOpen)androidx.compose.ui.window.Dialog(onDismissRequest={menuOpen=false},properties=androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth=false)){
        Box(Modifier.fillMaxSize()){
            TextButton(onClick={menuOpen=false},modifier=Modifier.fillMaxSize()){Text("")}
            Surface(Modifier.fillMaxHeight().fillMaxWidth(0.78f),color=MaterialTheme.colorScheme.surface){
                Column(Modifier.statusBarsPadding().padding(16.dp).verticalScroll(androidx.compose.foundation.rememberScrollState())) {
                    Text(brand,style=MaterialTheme.typography.headlineSmall)
                    sheets.forEachIndexed { i,s ->
                        NavigationDrawerItem(label={Text(s.title)},selected=page==i,onClick={if(page!=i)selected="";page=i;status="";menuOpen=false})
                    }
                    TextButton(onClick={menuOpen=false}){Text("Mbyll")}
                }
            }
        }
    }
    Scaffold(topBar={
        Surface(Modifier.fillMaxWidth()){
            Row(Modifier.statusBarsPadding().padding(6.dp),verticalAlignment=androidx.compose.ui.Alignment.CenterVertically){
                TextButton(onClick={menuOpen=true}){Text("☰  Menu")}
                Text(sheets[page].title,style=MaterialTheme.typography.titleMedium)
            }
        }
`+out.slice(content);
}
