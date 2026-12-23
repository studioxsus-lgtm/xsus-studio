export const workProfile="forms_v1:Punëtorë(Kodi:text,Emri:text,Tarifa:number);Projekte(Kodi:text,Emri:text);Materiale(Projekte:text,Materiali:text,Sasia:number,Çmimi:number,Data:date);Orë pune(Punëtorë:text,Projekte:text,Orë:number,Data:date);Paga(Punëtorë:text,Shuma:number,Data:date)";
export function references(pages){
 return pages.map((p,i)=>p.fields.map(f=>f.type==="text"&&f.label.toLowerCase()!=="kodi"?pages.findIndex((q,j)=>j<i&&q.title.toLowerCase()===f.label.toLowerCase()&&q.fields[0].label.toLowerCase()==="kodi"&&q.fields[0].type==="text"):-1));
}
export function linkedBody(pages,work){
 const links=references(pages);
 const tickets=pages.findIndex(p=>/^Bileta [1-9][0-9]{0,4}$/.test(p.title)&&p.fields.map(f=>f.label+":"+f.type).join(",")==="Çmimi:number,Sasia:number,Data:date");
 const capacity=tickets<0?0:Number(pages[tickets].title.split(" ")[1]);
 return `
private val ticketPage=${tickets}
private val capacity=${capacity}
private val work=${work}
private val refs=listOf(${links.map(a=>"listOf("+a.join(",")+")").join(",")})
private typealias Rows=List<List<String>>
private fun decimal(raw:String):Long {
    require(Regex("[0-9]{1,6}([.,][0-9]{1,2})?").matches(raw)){"Vendos deri në dy shifra dhjetore."}
    return raw.replace(',','.').toBigDecimal().movePointRight(2).longValueExact().also{require(it>0){"Vlera duhet të jetë pozitive."}}
}
private fun fmt(n:Long)=java.math.BigDecimal.valueOf(n,2).toPlainString()
private fun ticketTotal(r:List<String>):Long {
    require(Regex("[1-9][0-9]{0,4}").matches(r[1])){"Sasia duhet të jetë numër i plotë pozitiv."}
    return decimal(r[0])*r[1].toLong()
}
private fun checkData(all:List<Rows>){
    val sold=mutableMapOf<String,Int>()
    val daily=mutableMapOf<Pair<String,String>,Long>()
    all.forEachIndexed { i,rows ->
        val keys=mutableSetOf<String>()
        require(rows.size<=500){"Kufiri është 500 regjistrime për faqe."}
        rows.forEach { r ->
            require(r.size==sheets[i].fields.size)
            r.forEachIndexed { j,v ->
                require(v.isNotBlank()&&v.length<=160){"Plotëso të gjitha fushat."}
                when(sheets[i].fields[j].kind){
                    "number"->if(work)decimal(v) else require(Regex("-?[0-9]{1,12}([.,][0-9]{1,6})?").matches(v)){"Numër i pavlefshëm."}
                    "date"->require(v.length==10 && runCatching{ LocalDate.parse(v).year>0 }.getOrDefault(false)){"Data duhet të jetë YYYY-MM-DD."}
                    "email"->require(android.util.Patterns.EMAIL_ADDRESS.matcher(v).matches()){"Email i pavlefshëm."}
                }
                val parent=refs[i][j]
                if(parent>=0)require(all[parent].any{it[0]==v}){"Zgjidh një regjistrim ekzistues. Kodi në përdorim nuk mund të hiqet."}
            }
            if(sheets[i].fields[0].label.equals("Kodi",true))require(keys.add(r[0].lowercase())){"Kodi ekziston."}
            if(i==ticketPage){
                ticketTotal(r)
                val n=(sold[r[2]]?:0)+r[1].toInt()
                require(n<=capacity){"Kufiri ditor është "+capacity+" bileta."}
                sold[r[2]]=n
            }
            if(work&&i==3){
                val k=r[0] to r[3]
                daily[k]=(daily[k]?:0L)+decimal(r[2])
                require(daily.getValue(k)<=2400L){"Maksimumi 24 orë në ditë për punëtor."}
            }
        }
    }
}
@Composable
private fun Monthly(all:List<Rows>){
    var offset by rememberSaveable { mutableStateOf(0) }
    val month=java.time.YearMonth.now().plusMonths(offset.toLong()).toString()
    val hours=all[3].filter{it.last().startsWith(month+"-")}
    val materials=all[2].filter{it.last().startsWith(month+"-")}
    val payments=all[4].filter{it.last().startsWith(month+"-")}
    val rates=all[0].associate{it[0] to decimal(it[2])}
    fun labor(r:List<String>)=(decimal(r[2])*rates.getValue(r[0])+50L)/100L
    fun cost(r:List<String>)=(decimal(r[2])*decimal(r[3])+50L)/100L
    val earned=hours.sumOf{labor(it)}
    val spent=materials.sumOf{cost(it)}
    val paid=payments.sumOf{decimal(it[1])}
    var detail by rememberSaveable { mutableStateOf(false) }
    Card(Modifier.fillMaxWidth()){
        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
            Text("Raporti mujor",style=MaterialTheme.typography.titleLarge)
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){
                TextButton(onClick={offset--}){Text("‹ Muaji")}
                Text(month)
                TextButton(onClick={offset++}){Text("Muaji ›")}
            }
            Text("Orë pune · "+fmt(hours.sumOf{decimal(it[2])}))
            Text("Paga të llogaritura · "+fmt(earned)+" EUR")
            Text("Paguar · "+fmt(paid)+" EUR")
            Text("Diferenca · "+fmt(earned-paid)+" EUR")
            Text("Materiale · "+fmt(spent)+" EUR")
            Text("Kosto gjithsej · "+fmt(earned+spent)+" EUR")
            TextButton(onClick={detail=!detail}){Text(if(detail)"Mbyll" else "Punëtorët dhe projektet")}
            if(detail){
                all[0].forEach { w ->
                    val rows=hours.filter{it[0]==w[0]}
                    val pay=payments.filter{it[0]==w[0]}.sumOf{decimal(it[1])}
                    Text(w[1]+" · "+fmt(rows.sumOf{decimal(it[2])})+" orë · Diferenca "+fmt(rows.sumOf{labor(it)}-pay)+" EUR")
                }
                all[1].forEach { p ->
                    Text(p[1]+" · Kosto "+fmt(hours.filter{it[1]==p[0]}.sumOf{labor(it)}+materials.filter{it[0]==p[0]}.sumOf{cost(it)})+" EUR")
                }
            }
        }
    }
}
@Composable
fun AppScreen(){
    val dir=LocalContext.current.filesDir
    val files=remember { sheets.map{AtomicFile(File(dir,"forms-"+java.util.UUID.nameUUIDFromBytes(it.toString().toByteArray())+".json"))} }
    val loaded=remember { runCatching {
        files.map { f ->
            val arr=try{JSONArray(f.readFully().toString(Charsets.UTF_8))}catch(e:java.io.FileNotFoundException){if(f.baseFile.exists())throw e;JSONArray()}
            List(arr.length()){i->val row=arr.getJSONArray(i);List(row.length()){j->row.getString(j)}}
        }.also{checkData(it)}
    } }
    if(loaded.isFailure){Text("Gabim në të dhëna. Ruajtja u bllokua.",Modifier.padding(20.dp));return}
    var all by remember { mutableStateOf(loaded.getOrThrow()) }
    var page by rememberSaveable { mutableStateOf(0) }
    Scaffold(bottomBar={NavigationBar{
        sheets.forEachIndexed { i,s -> NavigationBarItem(selected=page==i,onClick={page=i},icon={Text((i+1).toString())},label={Text(if(i==ticketPage)"Bileta" else s.title,maxLines=2)}) }
    }}){padding->
        key(page){
            val sheet=sheets[page]
            val rows=all[page]
            fun blank()=sheet.fields.map{if(it.kind=="date")LocalDate.now().toString() else ""}
            var form by remember { mutableStateOf(blank()) }
            var status by remember { mutableStateOf("") }
            var editing by remember { mutableStateOf(-1) }
            var deleting by remember { mutableStateOf(-1) }
            var query by remember { mutableStateOf("") }
            fun save(next:Rows){
                try{
                    val updated=all.toMutableList().apply{set(page,next)}
                    checkData(updated)
                    if(work&&page==0&&editing>=0&&next.size==rows.size&&rows[editing][2]!=next[editing][2])
                        require(all[3].none{it[0]==rows[editing][0]}){"Tarifa përdoret në orët ekzistuese."}
                    val file=files[page]
                    val out=file.startWrite()
                    try{out.write(JSONArray(next).toString().toByteArray());file.finishWrite(out)}catch(e:Exception){file.failWrite(out);throw e}
                    all=updated;editing=-1;form=blank();status="U ruajt.";query=""
                }catch(e:IllegalArgumentException){status=e.message?:"Kontrollo të dhënat."}
                catch(e:Exception){status="Ruajtja dështoi."}
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)){
                item { Text(sheet.title,style=MaterialTheme.typography.headlineMedium) }
                if(page==ticketPage)item{
                    val day=form[2]
                    val validDay=runCatching{ LocalDate.parse(day) }.isSuccess
                    Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
                            Text("Shitja e biletave",style=MaterialTheme.typography.titleLarge)
                            if(validDay){
                                val daily=rows.filter{it[2]==day}
                                val issued=daily.sumOf{it[1].toInt()}
                                Text("Shitur: "+issued+" / "+capacity+" · Të lira: "+(capacity-issued))
                                Text("Të ardhura ditore: "+fmt(daily.sumOf{ticketTotal(it)})+" EUR")
                                Text("Të ardhura mujore: "+fmt(rows.filter{it[2].take(7)==day.take(7)}.sumOf{ticketTotal(it)})+" EUR")
                            }else Text("Kontrollo datën.")
                            Text("Totali: "+runCatching{fmt(ticketTotal(form))+" EUR"}.getOrDefault("—"))
                            Text("1 biletë = 1 vizitor. Vizitat mbahen veçmas.")
                        }
                    }
                }
                if(work&&page==0)item { Monthly(all) }
                itemsIndexed(sheet.fields){j,field->
                    val parent=refs[page][j]
                    if(parent>=0){
                        var open by remember{mutableStateOf(false)}
                        Box {
                            OutlinedButton(onClick={open=true},enabled=all[parent].isNotEmpty()){
                                Text(field.label+" · "+if(all[parent].isEmpty())"Shto fillimisht" else form[j].ifEmpty{"Zgjidh"})
                            }
                            DropdownMenu(expanded=open,onDismissRequest={open=false}){
                                all[parent].forEach{r-> DropdownMenuItem(text={Text(r.take(2).joinToString(" · "))},onClick={form=form.toMutableList().apply{set(j,r[0])};open=false}) }
                            }
                        }
                    }else OutlinedTextField(value=form[j],onValueChange={v->if(v.length<=160)form=form.toMutableList().apply{set(j,v)}},label={Text(field.label+if(field.kind=="date")" (YYYY-MM-DD)" else "")},singleLine=true,modifier=Modifier.fillMaxWidth())
                }
                item {
                    Row {
                        Button(onClick={val r=form.map{it.trim()};save(if(editing<0)listOf(r)+rows else rows.toMutableList().apply{set(editing,r)})}){Text(if(editing<0)"Shto" else "Ruaj")}
                        if(editing>=0)TextButton(onClick={editing=-1;form=blank()}){Text("Anulo")}
                    }
                    Text(status)
                    OutlinedTextField(query,{query=it},label={Text("Kërko")})
                }
                itemsIndexed(rows){i,r->if(r.any{it.contains(query,true)})Card(Modifier.fillMaxWidth()){
                    Column(Modifier.padding(12.dp)){
                        Text(r.joinToString(" · ")+if(page==ticketPage)" · "+fmt(ticketTotal(r))+" EUR" else "")
                        Row {
                            TextButton(onClick={editing=i;form=r;status="Ndrysho më sipër"}){Text("Modifiko")}
                            TextButton(onClick={deleting=i}){Text("Fshi")}
                        }
                    }
                }}
            }
            if(deleting>=0)AlertDialog(onDismissRequest={deleting=-1},title={Text("Fshi regjistrimin?")},confirmButton={TextButton(onClick={val i=deleting;deleting=-1;save(rows.filterIndexed{j,_->i!=j})}){Text("Fshi")}})
        }
    }
}
`;
}
