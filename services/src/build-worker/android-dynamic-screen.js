import {linkedBody,references,workProfile} from "./android-linked-forms.js";
import {serviceProfiles,financeBody,financeProfile,shopProfile} from "./android-finance.js";
import {bookingMode,bookingBody} from "./android-calendar.js";
import {stockRules,stockBody} from "./android-stock.js";
import {libraryBody} from "./android-library.js";
import {parseForms} from "./android-business-modules.js";
export function dynamicScreen(pkg,profile) {
 const pages=parseForms(profile);
 if(!pages)throw Error("Invalid forms");
 const signs=stockRules(pages);
 const mode=bookingMode(pages);
 const schema=pages.map(p=>'Sheet("'+p.title+'", listOf('+p.fields.map(f=>'Field("'+f.label+'","'+f.type+'")').join(",")+'))').join(",\n");
 return `package ${pkg}.ui

import android.util.AtomicFile
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import java.io.File
import java.time.LocalDate

private data class Field(val label:String,val kind:String)
private data class Sheet(val title:String,val fields:List<Field>)
private val sheets = listOf(${schema})

` + ([financeProfile,shopProfile,...serviceProfiles].some(id=>profile.toLowerCase()===id.toLowerCase()) ? financeBody : mode ? bookingBody(mode) : signs ? stockBody(signs) : profile==="forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)" ? libraryBody : references(pages).flat().some(i=>i>=0)?linkedBody(pages,profile.toLowerCase()===workProfile.toLowerCase()) : `private fun valid(field:Field, value:String):Boolean {
    if(value.isBlank() || value.length>160) return false
    return when(field.kind){
        "number" -> value.replace(',','.').toBigDecimalOrNull()?.let { it.scale() in 0..12 && it.precision() <= 24 } == true
        "date" -> value.length==10 && runCatching { LocalDate.parse(value) }.isSuccess
        "email" -> android.util.Patterns.EMAIL_ADDRESS.matcher(value).matches()
        else -> true
    }
}
@Composable
fun AppScreen() {
    var page by rememberSaveable { mutableStateOf(0) }
    val sheet = sheets[page]
    val dir = LocalContext.current.filesDir
    Scaffold(bottomBar = {
        NavigationBar {
            sheets.forEachIndexed { i, item ->
                NavigationBarItem(selected=page==i,onClick={page=i},
                    icon={Text((i+1).toString())},label={Text(item.title,maxLines=2)})
            }
        }
    }) { padding ->
        key(page) {
            val file = remember {
                val id=java.util.UUID.nameUUIDFromBytes(sheet.toString().toByteArray())
                AtomicFile(File(dir,"forms-"+id+".json"))
            }
            val loaded=remember { runCatching {
                val a=try { JSONArray(file.readFully().toString(Charsets.UTF_8)) }
                      catch(e:java.io.FileNotFoundException) {
                          if(file.baseFile.exists()) throw e
                          JSONArray()
                      }
                List(a.length()){ i ->
                    val row=a.getJSONArray(i)
                    require(row.length()==sheet.fields.size)
                    List(row.length()){ j -> row.getString(j) }
                }
            } }
            var rows by remember { mutableStateOf(loaded.getOrDefault(emptyList())) }
            var form by remember { mutableStateOf(List(sheet.fields.size){""}) }
            var editing by remember { mutableStateOf(-1) }
            var deleting by remember { mutableStateOf(-1) }
            var query by remember { mutableStateOf("") }
            var status by remember { mutableStateOf("") }
            fun reset() { editing=-1; form=List(sheet.fields.size){""} }
            fun save(next:List<List<String>>) {
                if(next.size>500){ status="Lejohen deri në 500 regjistrime për faqe."; return }
                try {
                    val bytes=JSONArray(next).toString().toByteArray()
                    val out=file.startWrite()
                    try { out.write(bytes); file.finishWrite(out) }
                    catch(e:Exception){ file.failWrite(out); throw e }
                    rows=next
                    reset()
                    query=""
                    status="U ruajt në pajisje."
                } catch(e:Exception){ status="Ruajtja dështoi." }
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)) {
                item { Text(sheet.title+" · "+rows.size,style=MaterialTheme.typography.headlineMedium) }
                if(loaded.isFailure) {
                    item { Text("Leximi dështoi. Ruajtja është bllokuar për të mbrojtur të dhënat.") }
                } else {
                    itemsIndexed(sheet.fields){ j,f ->
                        OutlinedTextField(value=form[j],onValueChange={ v ->
                            if(v.length<=160)form=form.toMutableList().apply { set(j,v) }
                        },label={Text(f.label+when(f.kind){"date"->" (YYYY-MM-DD)";"number"->" (numër)";else->""})},
                        singleLine=true,modifier=Modifier.fillMaxWidth())
                    }
                    item {
                        Row {
                            Button(onClick={
                                val entry=form.map { it.trim() }
                                val bad=sheet.fields.indices.firstOrNull { !valid(sheet.fields[it],entry[it]) }
                                if(bad!=null) status="Kontrollo fushën "+sheet.fields[bad].label
                                else save(if(editing<0) listOf(entry)+rows else rows.toMutableList().apply { set(editing,entry) })
                            }){ Text(if(editing<0)"Shto" else "Ruaj ndryshimet") }
                            if(editing>=0) TextButton(onClick={reset();status=""}){ Text("Anulo") }
                        }
                    }
                    item { Text(status) }
                    item { OutlinedTextField(value=query,onValueChange={query=it},label={Text("Kërko")},singleLine=true,modifier=Modifier.fillMaxWidth()) }
                    itemsIndexed(rows){ i,row ->
                        if(row.any { it.contains(query,true) }) Card(Modifier.fillMaxWidth()){
                            Column(Modifier.padding(12.dp)){
                                row.forEachIndexed { j,v -> Text(sheet.fields[j].label+": "+v) }
                                Row {
                                    TextButton(onClick={editing=i;form=row;status="Ndrysho fushat sipër"}){Text("Modifiko")}
                                    TextButton(onClick={deleting=i}){Text("Fshi")}
                                }
                            }
                        }
                    }
                }
            }
            if(deleting>=0) AlertDialog(onDismissRequest={deleting=-1},
                title={Text("Fshi regjistrimin?")},text={Text(rows[deleting].first())},
                confirmButton={TextButton(onClick={val i=deleting;deleting=-1;save(rows.filterIndexed { j,_ -> i!=j })}){Text("Fshi")}},
                dismissButton={TextButton(onClick={deleting=-1}){Text("Anulo")}})
        }
    }
}
`);
}
