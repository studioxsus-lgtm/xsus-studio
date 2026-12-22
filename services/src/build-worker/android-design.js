import {palettes,validDesign} from "./design-contract.js";

// Accept only known tokens. No user text is emitted into Kotlin.
export function styleBusiness(files,design){
 if(!validDesign(design))throw Error("Invalid design");
 const [palette,mode,font,nav,layout,shape]=design.split(".");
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
 files[2].content=screen
  .replace(/private val accent=[\s\S]*?\n}\)/,"private val accent=androidx.compose.ui.graphics.Color(0xFF"+seed+")")
  .replace("val white=androidx.compose.ui.graphics.Color.White","val white=MaterialTheme.colorScheme.onPrimary")
  .replace("chunked(if(hotel||dining)2 else 1)","chunked("+(layout==="grid"?2:1)+")")
  .replace("Scaffold(bottomBar={",nav==="top"?"Scaffold(topBar={":"Scaffold(bottomBar={")
  .replace("NavigationBar {",nav==="top"?"NavigationBar(windowInsets=WindowInsets.statusBars) {":"NavigationBar {");
}
