export function bookingMode(pages){
 if(!Array.isArray(pages)||pages.length!==2)return null;
 const [resource,event]=pages,shape=p=>p.fields.map(f=>f.type).join(",");
 if(shape(resource)!=="text,text"||resource.fields[0].label.toLowerCase()!==event.fields[0]?.label.toLowerCase())return null;
 if(!["rezervime","takime","termine","qira"].includes(event.title.toLowerCase()))return null;
 const names=event.fields.slice(2).map(f=>f.label.toLowerCase()).join(",");
 if(shape(event)==="text,text,date,date"&&names==="hyrja,dalja")return "days";
 if(shape(event)==="text,text,date,text,text"&&names==="data,fillimi,mbarimi")return "hours";
 return null;
}
export function bookingBody(mode){return `private typealias Rows=List<List<String>>
private const val hourly=${mode==="hours"}
private fun period(row:List<String>):Pair<String,String>{
    fun day(s:String):String {
        require(s.length==10 && LocalDate.parse(s).year in 1..9999)
        return s
    }
    fun time(s:String):String {
        require(Regex("([01][0-9]|2[0-3]):[0-5][0-9]").matches(s))
        return s
    }
    val start=day(row[2])
    val interval=if(hourly) Pair(start+" "+time(row[3]),start+" "+time(row[4])) else Pair(start,day(row[3]))
    require(interval.first<interval.second)
    return interval
}
private fun current():String=if(hourly)java.time.LocalDateTime.now().toString().take(16).replace('T',' ') else LocalDate.now().toString()
private fun occupied(rows:Rows,range:Pair<String,String>):Set<String> =
    rows.filter { it.last().isEmpty() }.filter {
        val existing=period(it)
        existing.first<range.second && range.first<existing.second
    }.map { it[0] }.toSet()

private fun readCalendar(file:AtomicFile):List<Rows>{
    val data=try { JSONArray(file.readFully().toString(Charsets.UTF_8)) }
        catch(e:java.io.FileNotFoundException){
            if(file.baseFile.exists())throw e
            return listOf(emptyList(),emptyList())
        }
    require(data.length()==2)
    return sheets.indices.map { p ->
        val rows=data.getJSONArray(p)
        List(rows.length()){ i ->
            val json=rows.getJSONArray(i)
            require(json.length()==sheets[p].fields.size+p)
            val row=List(json.length()){ j -> json.getString(j) }
            if(p==1)period(row)
            row
        }
    }
}

@Composable
fun AppScreen(){
    val dir=LocalContext.current.filesDir
    val file=remember {
        val id=java.util.UUID.nameUUIDFromBytes(sheets.toString().toByteArray())
        AtomicFile(File(dir,"calendar-v1-"+id+".json"))
    }
    val loaded=remember { runCatching { readCalendar(file) } }
    if(loaded.isFailure){
        Text("Leximi dështoi. Ruajtja u bllokua për të mbrojtur kalendarin.",Modifier.padding(24.dp))
        return
    }
    var data by remember { mutableStateOf(loaded.getOrThrow()) }
    var page by rememberSaveable { mutableStateOf(0) }
    val resources=data[0]
    val bookings=data[1]
    Scaffold(bottomBar={
        NavigationBar {
            sheets.forEachIndexed { i,s ->
                NavigationBarItem(selected=page==i,onClick={page=i},icon={Text((i+1).toString())},label={Text(s.title)})
            }
        }
    }) { padding ->
        key(page){
            val rows=data[page]
            val fields=sheets[page].fields
            fun blank()=List(fields.size){""}
            var form by remember { mutableStateOf(blank()) }
            var status by remember { mutableStateOf("") }
            var menu by remember { mutableStateOf(false) }
            var pending by remember { mutableStateOf(-1) }
            var search by remember { mutableStateOf("") }
            val range=remember(form){ if(page==1)runCatching { period(form) }.getOrNull() else null }
            val busy=remember(range,bookings){ if(range==null)emptySet<String>() else occupied(bookings,range) }
            fun save(nextRows:Rows,message:String){
                if(nextRows.size>500){ status="Kufiri është 500 regjistrime për faqe.";return }
                val next=data.toMutableList()
                next[page]=nextRows
                try {
                    val bytes=JSONArray(next).toString().toByteArray()
                    val stream=file.startWrite()
                    try { stream.write(bytes);file.finishWrite(stream) }
                    catch(e:Exception){ file.failWrite(stream);throw e }
                    data=next;form=blank();search="";status=message
                }catch(e:Exception){status="Ruajtja dështoi."}
            }
            fun submit(){
                val v=form.map { it.trim() }
                if(v.any { it.isBlank() }){ status="Plotëso të gjitha fushat.";return }
                if(page==0){
                    if(resources.any { it[0].equals(v[0],true) }){status="Kodi ekziston.";return}
                    save(listOf(v)+rows,"U shtua.")
                }else{
                    val interval=runCatching { period(v) }.getOrNull()
                    if(interval==null || interval.first<current()){ status="Kontrollo fillimin dhe mbarimin.";return }
                    if(resources.none { it[0]==v[0] }){ status="Zgjidh nga lista.";return }
                    if(v[0] in occupied(bookings,interval)){status="Ky interval është i zënë.";return}
                    save(listOf(v+"")+rows,"Rezervimi u ruajt.")
                }
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)){
                item {
                    Text(sheets[page].title,style=MaterialTheme.typography.headlineMedium)
                    Text("Aktive ose të ardhshme: "+bookings.count { it.last().isEmpty() && period(it).second>current() }+" · Anuluar: "+bookings.count { it.last().isNotEmpty() })
                    if(page==1)Text(if(range==null)"Plotëso intervalin për të parë disponueshmërinë." else if(range.first<current())"Fillimi ka kaluar." else "Të lira: "+resources.count { it[0] !in busy }+" / "+resources.size)
                }
                val order=if(page==1) fields.indices.drop(2)+listOf(0,1) else fields.indices.toList()
                itemsIndexed(order){ _,j ->
                    val f=fields[j]
                    if(page==1 && j==0){
                        Box {
                            OutlinedButton(onClick={menu=true},modifier=Modifier.fillMaxWidth()){
                                Text(if(form[0].isBlank())"Zgjidh "+f.label else form[0]+if(form[0] in busy)" · Zënë" else "")
                            }
                            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                                if(resources.isEmpty())Text("Shto fillimisht te "+sheets[0].title,Modifier.padding(12.dp))
                                resources.forEach { resource ->
                                    val taken=resource[0] in busy
                                    DropdownMenuItem(text={Text(resource.joinToString(" · ")+if(taken)" · Zënë" else "")},enabled=!taken,onClick={
                                        form=form.toMutableList().apply { set(0,resource[0]) };menu=false
                                    })
                                }
                            }
                        }
                    } else OutlinedTextField(value=form[j],onValueChange={ v->
                        if(v.length<=160)form=form.toMutableList().apply { set(j,v) }
                    },label={Text(f.label+when{f.kind=="date"->" (YYYY-MM-DD)";hourly && j>=3->" (HH:mm)";else->""})},
                    singleLine=true,modifier=Modifier.fillMaxWidth())
                }
                item {
                    Row {
                        Button(onClick={submit()}){Text(if(page==0)"Shto" else "Rezervo")}
                        TextButton(onClick={form=blank();status=""}){Text("Pastro")}
                    }
                }
                item { Text(status) }
                item { OutlinedTextField(value=search,onValueChange={search=it},label={Text("Kërko")},modifier=Modifier.fillMaxWidth()) }
                itemsIndexed(rows){ i,row ->
                    if(row.any { it.contains(search,true) }) Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(12.dp)){
                            Text(row.take(2).joinToString(" · "),style=MaterialTheme.typography.titleMedium)
                            if(page==1){
                                val span=period(row)
                                Text(span.first+" → "+span.second)
                                if(row.last().isNotEmpty())Text("Anuluar: "+row.last())
                                else if(span.second<=current())Text("Përfunduar")
                                else TextButton(onClick={pending=i}){Text("Anulo rezervimin")}
                            }
                        }
                    }
                }
            }
            if(pending>=0) AlertDialog(onDismissRequest={pending=-1},
                title={Text("Konfirmo anulimin")},text={Text(rows[pending].joinToString(" · "))},
                confirmButton={TextButton(onClick={
                    val i=pending;pending=-1
                    if(rows[i].last().isEmpty() && period(rows[i]).second>current())
                        save(rows.toMutableList().apply { set(i,rows[i].dropLast(1)+current()) },"Rezervimi u anulua.")
                }){Text("Konfirmo")}},
                dismissButton={TextButton(onClick={pending=-1}){Text("Mbyll")}})
        }
    }
}
`;}
