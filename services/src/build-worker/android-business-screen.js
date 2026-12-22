// Only generator-owned strings are interpolated in Kotlin source.
const profiles = {
 salon_appointments: {
  title:"Kalendari i sallonit", list:"Takimet", action:"Rezervo",
  fields:["Klienti","Specialisti","Data dhe ora (YYYY-MM-DD HH:MM)","Kohëzgjatja në minuta"],
  validate:'require(d.toLong() in 5L..480L && count in 0..2); LocalDateTime.parse(c)',
  properties:'val start get() = LocalDateTime.parse(c)\n    val finish get() = start.plusMinutes(d.toLong())',
  summary:'"Në pritje: " + rows.count { it.count == 0 } + " · Përfunduar: " + rows.count { it.count == 1 }',
  submit:`val start = LocalDateTime.parse(c.replace(' ','T'))
        val duration = d.toLongOrNull() ?: 0L
        require(duration in 5L..480L) { "Kohëzgjatja duhet të jetë 5–480 minuta." }
        require(start > LocalDateTime.now() && start.year <= 9999 && start.second == 0 && start.nano == 0) { "Zgjidh një orar të ardhshëm." }
        val finish = start.plusMinutes(duration)
        require(rows.none { it.count != 2 && it.b.equals(b,true) && start < it.finish && it.start < finish }) { "Specialisti është i zënë në këtë orar." }
        (rows + Entry(a,b,start.toString(),duration.toString())).sortedBy { it.start }`,
  detail:'row.b + " · " + row.c.replace(\'T\',\' \') + " · " + row.d + " min · " + listOf("Në pritje","Përfunduar","Anuluar")[row.count]',
  controls:`if (row.count == 0) Row {
                                TextButton(onClick = { update(i,row.copy(count=1)) }) { Text("Përfundo") }
                                TextButton(onClick = { update(i,row.copy(count=2)) }) { Text("Anulo") }
                            }`
 },
 garage_orders: {
  title:"Urdhrat e punës", list:"Servisi", action:"Hap urdhër",
  fields:["Klienti","Targa","Puna e kërkuar","Preventivi (€)"],
  validate:'require(count in 0..3 && d.toLong() in 0L..99999999L)',
  summary:'"Në punë: " + rows.count { it.count < 2 } + " · Vlera e punëve të dorëzuara: " + euro(rows.filter { it.count == 3 }.sumOf { it.d.toLong() })',
  submit:`val plate = b.uppercase(java.util.Locale.ROOT).filter { it.isLetterOrDigit() }
        require(plate.length in 2..16) { "Kontrollo targën." }
        require(rows.none { it.b == plate && it.count < 3 }) { "Ka një urdhër të hapur për këtë makinë." }
        require(Regex("[0-9]{1,6}([.,][0-9]{1,2})?").matches(d)) { "Shkruaj shumën me deri në dy shifra dhjetore." }
        val cents = d.replace(',','.').toBigDecimal().movePointRight(2).longValueExact()
        rows + Entry(a,plate,c,cents.toString())`,
  detail:'row.b + " · " + row.c + " · " + euro(row.d.toLong()) + " · " + listOf("Pranuar","Në riparim","Gati","Dorëzuar")[row.count]',
  controls:`if (row.count < 3) TextButton(onClick = { update(i,row.copy(count=row.count+1)) }) {
                                Text(listOf("Nis riparimin","Shëno gati","Dorëzo makinën")[row.count])
                            }`
 },
 hotel_bookings: {
  title:"Rezervimet", list:"Dhomat", action:"Rezervo", fields:["Klienti","Dhoma","Hyrja (YYYY-MM-DD)","Dalja (YYYY-MM-DD)"],
  summary:'"Rezervime aktive ose të ardhshme: " + rows.count { it.end > today }',
  submit:`val start = LocalDate.parse(c)
        val end = LocalDate.parse(d)
        require(start >= today && end > start) { "Kontrollo datat e qëndrimit." }
        require(rows.none { it.b.equals(b,true) && start < it.end && end > LocalDate.parse(it.c) }) { "Dhoma është e zënë për këto data." }
        rows + Entry(a,b,c,d)`,
  detail:'"Dhoma " + row.b + "  ·  " + row.c + " → " + row.d',
  controls:`if (row.end > today) TextButton(onClick = { persist(rows.filterIndexed { k,_ -> k != i }) }) { Text("Anulo rezervimin") }`
 },
 shop_inventory: {
  title:"Inventari", list:"Produktet", action:"Shto produkt", fields:["Produkti","Kodi","Sasia fillestare","Çmimi (€)"],
  summary:'"Shitje: " + rows.sumOf { it.count } + "  ·  " + euro(rows.sumOf { it.count.toLong() * it.d.toLong() })',
  submit:`require(rows.none { it.b.equals(b,true) }) { "Ky kod ekziston." }
        val stock = c.toIntOrNull() ?: -1
        require(stock in 0..999999) { "Sasia duhet të jetë 0–999999." }
        require(Regex("[0-9]{1,5}([.,][0-9]{1,2})?").matches(d)) { "Shkruaj çmimin me deri në dy shifra dhjetore." }
        val cents = d.replace(',','.').toBigDecimal().movePointRight(2).intValueExact()
        require(cents > 0) { "Çmimi duhet të jetë pozitiv." }
        rows + Entry(a,b,stock.toString(),cents.toString())`,
  detail:'row.b + " · " + euro(row.d.toLong()) + " · Stok: " + row.c + " · Shitur: " + row.count',
  controls:`val stock = row.c.toInt()
                            Row {
                                TextButton(enabled = stock > 0 && row.count < 999999, onClick = { update(i,row.copy(c=(stock-1).toString(),count=row.count+1)) }) { Text("Shit 1") }
                                TextButton(enabled = stock < 999999, onClick = { update(i,row.copy(c=(stock+1).toString())) }) { Text("Shto 1 në stok") }
                            }`
 },
 gym_memberships: {
  title:"Abonimet", list:"Anëtarët", action:"Regjistro", fields:["Anëtari","Kodi i anëtarit","Lloji i abonimit","Skadimi (YYYY-MM-DD)"],
  summary:'"Abonime aktive: " + rows.count { it.end >= today } + " · Hyrje: " + rows.sumOf { it.count }',
  submit:`require(rows.none { it.b.equals(b,true) }) { "Ky kod ekziston." }
        require(LocalDate.parse(d) >= today) { "Abonimi ka skaduar." }
        rows + Entry(a,b,c,d)`,
  detail:'row.b + " · " + row.c + " · " + row.d + (if (row.end < today) " · Skaduar" else " · Aktiv") + " · Hyrje: " + row.count',
  controls:`Row {
                                TextButton(enabled = row.end >= today && row.count < 999999, onClick = {
                                    if (row.end >= LocalDate.now()) update(i,row.copy(count=row.count+1))
                                }) { Text("Hyrje") }
                                TextButton(onClick = { update(i,row.copy(d=maxOf(LocalDate.now(),row.end).plusMonths(1).toString())) }) { Text("+1 muaj") }
                            }`
 }
};
export function businessScreen(pkg,profile) {
 if(!Object.hasOwn(profiles,profile)) throw Error("Unsupported business profile");
 const p=profiles[profile];
 return `package ${pkg}.ui

import android.util.AtomicFile
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime

private data class Entry(val a:String,val b:String,val c:String,val d:String,val count:Int=0) {
    init {
        require(a.isNotBlank() && b.isNotBlank() && c.isNotBlank() && d.isNotBlank() && count in 0..999999)
        ${p.validate ?? (profile==="shop_inventory"?'require(c.toInt() in 0..999999 && d.toInt() in 1..9999999)':profile==="hotel_bookings"?'require(LocalDate.parse(c) < LocalDate.parse(d))':'LocalDate.parse(d)')}
    }
    ${p.properties ?? (profile==="shop_inventory"?'':'val end get() = LocalDate.parse(d)')}
}
private fun euro(value:Long) = java.math.BigDecimal.valueOf(value,2).toPlainString() + " €"
private fun load(file:AtomicFile): List<Entry> {
    if (!file.baseFile.exists() && !File(file.baseFile.path+".bak").exists()) return emptyList()
    val data = JSONArray(file.openRead().bufferedReader().use { it.readText() })
    require(data.length() <= 1000)
    return (0 until data.length()).map {
        val x = data.getJSONArray(it)
        Entry(x.getString(0),x.getString(1),x.getString(2),x.getString(3),x.getInt(4))
    }
}
private fun add(rows:List<Entry>,fields:List<String>): List<Entry> {
        val (a,b,c,d) = fields.map { it.trim() }
        val today = LocalDate.now()
        require(rows.size < 1000) { "U arrit kufiri prej 1000 regjistrimesh." }
        require(fields.all { it.isNotBlank() }) { "Plotëso të gjitha fushat." }
        return run {
        ${p.submit}
        }
}
@Composable
fun AppScreen() {
    val context = LocalContext.current
    val file = remember { AtomicFile(File(context.filesDir,"${profile}-v1.json")) }
    val initial = remember { runCatching { load(file) } }
    var rows by remember { mutableStateOf(initial.getOrDefault(emptyList())) }
    var status by remember { mutableStateOf(if(initial.isFailure) "Leximi dështoi. Ruajtja është bllokuar." else "") }
    var page by rememberSaveable { mutableStateOf(0) }
    var search by rememberSaveable { mutableStateOf("") }
    val labels = listOf(${p.fields.map(f=>JSON.stringify(f)).join(',')})
    val fields = remember { mutableStateListOf("","","","") }
    val today = LocalDate.now()
    fun persist(next:List<Entry>):Boolean {
        if(initial.isFailure) return false
        return try {
            val data = JSONArray()
            next.forEach { data.put(JSONArray(listOf(it.a,it.b,it.c,it.d,it.count))) }
            val stream = file.startWrite()
            try { stream.write(data.toString().toByteArray()); file.finishWrite(stream) }
            catch(e:Exception) { file.failWrite(stream); throw e }
            rows = next; status = "U ruajt në këtë pajisje."; true
        } catch(e:Exception) { status = "Ruajtja dështoi."; false }
    }
    fun update(i:Int,entry:Entry) { persist(rows.toMutableList().apply { set(i,entry) }) }
    Scaffold(bottomBar = {
        NavigationBar {
            listOf("${p.list}","${p.action}").forEachIndexed { index,title ->
                NavigationBarItem(selected=page==index,onClick={page=index; if(initial.isSuccess) status=""},icon={Text(if(index==0) "☰" else "＋")},label={Text(title)})
            }
        }
    }) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding),contentPadding=PaddingValues(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
            item {
                Card(Modifier.fillMaxWidth(),colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.primaryContainer)) {
                    Column(Modifier.padding(20.dp)) {
                        Text("${p.title}",style=MaterialTheme.typography.headlineLarge)
                        Text(${p.summary})
                    }
                }
                if(status.isNotBlank()) Text(status,Modifier.padding(vertical=8.dp))
            }
            if(page==1) {
                item {
                    Column(verticalArrangement=Arrangement.spacedBy(10.dp)) {
                        labels.forEachIndexed { i,label ->
                            OutlinedTextField(fields[i],{ if(it.length<=80) fields[i]=it },Modifier.fillMaxWidth(),label={Text(label)},singleLine=true)
                        }
                        Button(enabled=initial.isSuccess,onClick={
                            try {
                                if(persist(add(rows,fields))) {
                                    fields.indices.forEach { fields[it]="" }; search=""; page=0
                                }
                            } catch(e:java.time.DateTimeException) { status="Kontrollo datën dhe formatin e kërkuar." }
                            catch(e:IllegalArgumentException) { status=e.message ?: "Të dhëna të pavlefshme." }
                        }) { Text("${p.action}") }
                    }
                }
            } else {
                item { OutlinedTextField(search,{ search=it.take(80) },Modifier.fillMaxWidth(),label={Text("Kërko sipas emrit ose kodit")},singleLine=true) }
                val matching = rows.indices${profile==="salon_appointments"?"":".reversed()"}.filter { (rows[it].a+" "+rows[it].b).contains(search.trim(),true) ${profile==="garage_orders"?'|| search.any { it.isLetterOrDigit() } && rows[it].b.contains(search.filter { it.isLetterOrDigit() },true)':''} }
                if(matching.isEmpty()) item { Text(if(rows.isEmpty()) "Shto regjistrimin e parë nga menuja poshtë." else "Nuk ka rezultate.") }
                items(matching) { i ->
                    val row=rows[i]
                    ElevatedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                            Text(row.a,style=MaterialTheme.typography.titleLarge)
                            Text(${p.detail})
                            ${p.controls}
                        }
                    }
                }
            }
        }
    }
}
`;
}
