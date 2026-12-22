// A named stock column and a shared text key opt the whole schema into quantity tracking.
export function stockRules(pages){
 if(!Array.isArray(pages)||pages.length<2)return null;
 const shape=p=>p.fields.map(f=>f.type).join(",");
 const name=f=>f.label.trim().toLowerCase();
 const [base,...events]=pages;
 if(shape(base)!=="text,text,number"||!["stok","stoku","stok fillestar"].includes(name(base.fields[2])))return null;
 const signs=[0];
 for(const p of events){
  if(shape(p)!=="text,number,date"||name(p.fields[0])!==name(base.fields[0])||!["sasi","sasia"].includes(name(p.fields[1])))return null;
  const verb=p.title.toLowerCase().split(" ")[0];
  if(["hyrje","furnizime","blerje"].includes(verb))signs.push(1);
  else if(["dalje","shitje","konsum"].includes(verb))signs.push(-1);
  else return null;
 }
 return signs;
}
export function stockBody(signs){return `private typealias Rows=List<List<String>>
private val signs=listOf(${signs.join(",")})
private fun quantity(row:List<String>,page:Int):Long {
    val raw=row[if(page==0)2 else 1]
    require(raw.matches(Regex("[0-9]{1,6}"))) { "Përdor numër të plotë deri në 999999." }
    val amount=raw.toLong()
    require(page==0 || amount>0) { "Sasia duhet të jetë pozitive." }
    return amount
}
private fun balances(data:List<Rows>):Map<String,Long>{
    val stock=mutableMapOf<String,Long>()
    for((p,rows) in data.withIndex()){
        require(rows.size<=500) { "Kufiri është 500 regjistrime për faqe." }
        for(row in rows){
            require(row.size==3 && row.all { it.isNotBlank() && it.length<=160 }) { "Plotëso të gjitha fushat." }
            val key=row[0].trim().lowercase()
            val n=quantity(row,p)
            if(p==0){
                require(key !in stock) { "Kodi ekziston." }
                stock[key]=n
            } else {
                val before=requireNotNull(stock[key]) { "Zgjidh artikullin." }
                require(row[2].length==10 && runCatching { LocalDate.parse(row[2]).year>0 }.getOrDefault(false)) { "Data duhet të jetë YYYY-MM-DD." }
                stock[key]=before+signs[p]*n
            }
        }
    }
    require(stock.values.all { it>=0 }) { "Stok i pamjaftueshëm." }
    return stock
}
private fun readStock(file:AtomicFile):List<Rows>{
    val json=try { JSONArray(file.readFully().toString(Charsets.UTF_8)) }
        catch(e:java.io.FileNotFoundException){
            if(file.baseFile.exists())throw e
            return sheets.map { emptyList<List<String>>() }
        }
    require(json.length()==sheets.size)
    return sheets.indices.map { p ->
        val rows=json.getJSONArray(p)
        List(rows.length()){ i ->
            val row=rows.getJSONArray(i)
            List(row.length()){ j->row.getString(j) }
        }
    }.also { balances(it) }
}

@Composable
fun AppScreen(){
    val dir=LocalContext.current.filesDir
    val file=remember {
        val key=java.util.UUID.nameUUIDFromBytes(sheets.toString().toByteArray())
        AtomicFile(File(dir,"stock-v1-"+key+".json"))
    }
    val loaded=remember { runCatching { readStock(file) } }
    if(loaded.isFailure){
        Text("Leximi dështoi. Ruajtja u bllokua për të mbrojtur historikun.",Modifier.padding(24.dp))
        return
    }
    var data by remember { mutableStateOf(loaded.getOrThrow()) }
    val stock=remember(data){ balances(data) }
    var page by rememberSaveable { mutableStateOf(0) }
    Scaffold(bottomBar={
        NavigationBar {
            sheets.forEachIndexed { i,s ->
                NavigationBarItem(selected=page==i,onClick={page=i},icon={Text((i+1).toString())},label={Text(s.title)})
            }
        }
    }) { padding ->
        key(page){
            val rows=data[page]
            var form by remember { mutableStateOf(listOf("","",if(page==0)"" else LocalDate.now().toString())) }
            var status by remember { mutableStateOf("") }
            var menu by remember { mutableStateOf(false) }
            var search by remember { mutableStateOf("") }
            var editing by remember { mutableStateOf(-1) }
            val scroll=androidx.compose.foundation.lazy.rememberLazyListState()
            LaunchedEffect(editing){ if(editing>=0)scroll.scrollToItem(0) }
            fun reset(){
                form=listOf("","",if(page==0)"" else LocalDate.now().toString())
                editing=-1
            }
            fun submit(){
                val row=form.map { it.trim() }
                val next=data.toMutableList()
                if(page!=0 && row[2]>LocalDate.now().toString()){ status="Data nuk mund të jetë në të ardhmen.";return }
                if(editing<0)next[page]=listOf(row)+rows
                else next[page]=rows.toMutableList().apply { set(editing,row) }
                try { balances(next) }
                catch(e:IllegalArgumentException){ status=e.message ?: "Kontrollo fushat.";return }
                try {
                    val bytes=JSONArray(next).toString().toByteArray()
                    val stream=file.startWrite()
                    try { stream.write(bytes);file.finishWrite(stream) }
                    catch(e:Exception){ file.failWrite(stream);throw e }
                    data=next; reset();search="";status="U ruajt në pajisje."
                }catch(e:Exception){status="Ruajtja dështoi."}
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),state=scroll,verticalArrangement=Arrangement.spacedBy(10.dp)){
                item {
                    Text(sheets[page].title,style=MaterialTheme.typography.headlineMedium)
                    Text("Stoku aktual: "+stock.values.sum()+" · Pa stok: "+stock.values.count { it==0L })
                    Text(data.indices.drop(1).joinToString(" · "){ p -> sheets[p].title+": "+data[p].sumOf { it[1].toLong() } })
                }
                itemsIndexed(sheets[page].fields){ j,f ->
                    if(page>0 && j==0){
                        Box {
                            OutlinedButton(onClick={menu=true},modifier=Modifier.fillMaxWidth()){
                                Text(if(form[0].isBlank())"Zgjidh artikullin" else form[0]+" · Stok: "+stock[form[0].lowercase()])
                            }
                            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                                if(data[0].isEmpty())Text("Shto fillimisht një artikull.",Modifier.padding(12.dp))
                                data[0].forEach { product ->
                                    val n=stock.getValue(product[0].lowercase())
                                    DropdownMenuItem(text={Text(product[0]+" · "+product[1]+" · "+n)},enabled=signs[page]>0||n>0,onClick={
                                        form=form.toMutableList().apply { set(0,product[0]) };menu=false
                                    })
                                }
                            }
                        }
                    } else OutlinedTextField(value=form[j],onValueChange={ v->
                        if(v.length<=160)form=form.toMutableList().apply { set(j,v) }
                    },label={Text(if(page==0&&j==2)"Stok fillestar" else f.label+if(f.kind=="date")" (YYYY-MM-DD)" else "")},
                    readOnly=editing>=0 && j!=1,singleLine=true,modifier=Modifier.fillMaxWidth())
                }
                item {
                    Row {
                        Button(onClick={submit()}){Text(if(editing>=0)"Ruaj" else if(page==0)"Shto artikullin" else "Regjistro lëvizjen")}
                        TextButton(onClick={reset();status=""}){Text("Anulo")}
                    }
                }
                item { Text(status) }
                item { OutlinedTextField(value=search,onValueChange={search=it},label={Text("Kërko")},modifier=Modifier.fillMaxWidth()) }
                itemsIndexed(rows){ i,row ->
                    if(row.any { it.contains(search,true) }) Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(12.dp)){
                            if(page==0){
                                Text(row[0]+" · "+row[1],style=MaterialTheme.typography.titleMedium)
                                Text("Stok fillestar: "+row[2]+" · Gjendja: "+stock[row[0].lowercase()])
                                TextButton(onClick={editing=i;form=row;status=""}){Text("Ndrysho emrin")}
                            } else {
                                Text(row[0]+" · "+row[2])
                                Text("Sasia: "+(if(signs[page]>0)"+" else "−")+row[1])
                            }
                        }
                    }
                }
            }
        }
    }
}
`;}
