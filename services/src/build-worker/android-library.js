// Derive availability from the loan ledger. A return only writes one file.
export const libraryBody = `private typealias Records = List<List<String>>
private fun recordFile(dir:File, index:Int):AtomicFile {
    val id=java.util.UUID.nameUUIDFromBytes(sheets[index].toString().toByteArray())
    return AtomicFile(File(dir,"forms-"+id+".json"))
}
private fun readRecords(file:AtomicFile, loans:Boolean):Records {
    val a=try { JSONArray(file.readFully().toString(Charsets.UTF_8)) }
        catch(e:java.io.FileNotFoundException) {
            if(file.baseFile.exists()) throw e
            JSONArray()
        }
    return List(a.length()){ i ->
        val row=a.getJSONArray(i)
        require(row.length()==3 || (loans && row.length()==4))
        List(row.length()){ j -> row.getString(j) }
    }
}
private fun same(a:String,b:String)=a.trim().equals(b.trim(),true)
private fun active(loans:Records,title:String)=loans.count { it.size==3 && same(it[1],title) }
private fun free(book:List<String>,loans:Records)=(book[2].toIntOrNull() ?: 0)-active(loans,book[0])

@Composable
fun AppScreen() {
    val dir=LocalContext.current.filesDir
    val loaded=remember { runCatching { List(2){ readRecords(recordFile(dir,it),it==1) } } }
    if(loaded.isFailure) {
        Text("Leximi dështoi. Ruajtja është bllokuar.",Modifier.padding(24.dp))
        return
    }
    var data by remember { mutableStateOf(loaded.getOrThrow()) }
    val books=data[0]
    val loans=data[1]
    val today=LocalDate.now().toString()
    val open=loans.filter { it.size==3 }
    val available=books.sumOf { free(it,loans).coerceIn(0,999999) }
    var page by rememberSaveable { mutableStateOf(0) }
    Scaffold(bottomBar={
        NavigationBar {
            sheets.forEachIndexed { i,s ->
                NavigationBarItem(selected=page==i,onClick={page=i},icon={Text((i+1).toString())},label={Text(s.title)})
            }
        }
    }) { padding ->
        key(page) {
            val rows=data[page]
            var form by remember { mutableStateOf(listOf("","","")) }
            var edit by remember { mutableStateOf(-1) }
            var pending by remember { mutableStateOf(-1) }
            var query by remember { mutableStateOf("") }
            var status by remember { mutableStateOf("") }
            var menu by remember { mutableStateOf(false) }
            val scroll=androidx.compose.foundation.lazy.rememberLazyListState()
            LaunchedEffect(edit){ if(edit>=0) scroll.scrollToItem(0) }
            fun reset(){ edit=-1;form=listOf("","","") }
            fun save(next:Records){
                if(next.size>500){ status="Kufiri është 500 regjistrime për faqe.";return }
                try {
                    val file=recordFile(dir,page)
                    val bytes=JSONArray(next).toString().toByteArray()
                    val out=file.startWrite()
                    try { out.write(bytes);file.finishWrite(out) }
                    catch(e:Exception){ file.failWrite(out);throw e }
                    data=data.toMutableList().apply { set(page,next) }
                    reset();query="";status="U ruajt në pajisje."
                } catch(e:Exception){status="Ruajtja dështoi."}
            }
            fun submit(){
                val v=form.map { it.trim() }
                if(v.any { it.isBlank() }){ status="Plotëso të gjitha fushat.";return }
                if(page==0){
                    val copies=v[2].toIntOrNull() ?: -1
                    if(copies !in 0..999999){ status="Kopjet duhet të jenë numër i plotë nga 0 deri në 999999.";return }
                    if(books.indices.any { it!=edit && same(books[it][0],v[0]) }){status="Titulli ekziston.";return}
                    if(edit>=0 && books[edit][0]!=v[0] && loans.any { same(it[1],books[edit][0]) }){
                        status="Titulli është i lidhur me historikun.";return
                    }
                    if(copies<active(loans,v[0])){status="Ka më shumë huazime aktive.";return}
                } else {
                    val book=books.singleOrNull { same(it[0],v[1]) }
                    if(book==null || free(book,loans)<=0){status="Nuk ka kopje të lira.";return}
                    if(v[2].length!=10 || runCatching { LocalDate.parse(v[2]) }.isFailure || v[2]<today){
                        status="Afati duhet të jetë sot ose më vonë (YYYY-MM-DD).";return
                    }
                }
                save(if(edit<0) listOf(v)+rows else rows.toMutableList().apply { set(edit,v) })
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),state=scroll,verticalArrangement=Arrangement.spacedBy(10.dp)) {
                item {
                    Text(sheets[page].title,style=MaterialTheme.typography.headlineMedium)
                    Text("Kopje të lira: "+available+" · Në huazim: "+open.size)
                    Text("Me vonesë: "+open.count { it[2]<today }+" · Kthyer: "+(loans.size-open.size))
                }
                itemsIndexed(sheets[page].fields){ j,f ->
                    if(page==1 && j==1){
                        Box {
                            OutlinedButton(onClick={menu=true},modifier=Modifier.fillMaxWidth()){
                                Text(form[1].ifBlank { "Zgjidh librin" })
                            }
                            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                                val choices=books.filter { free(it,loans)>0 }
                                if(choices.isEmpty()) Text("Nuk ka kopje të lira.",Modifier.padding(12.dp))
                                choices.forEach { book ->
                                    DropdownMenuItem(text={Text(book[0]+" · "+free(book,loans)+" të lira")},onClick={
                                        form=form.toMutableList().apply { set(1,book[0]) };menu=false
                                    })
                                }
                            }
                        }
                    } else OutlinedTextField(value=form[j],onValueChange={ v ->
                        if(v.length<=160)form=form.toMutableList().apply { set(j,v) }
                    },label={Text(f.label+when(f.kind){"date"->" (YYYY-MM-DD)";"number"->" gjithsej";else->""})},
                    singleLine=true,modifier=Modifier.fillMaxWidth())
                }
                item {
                    Row {
                        Button(onClick={submit()}){Text(if(page==1)"Huazo" else if(edit<0)"Shto librin" else "Ruaj")}
                        TextButton(onClick={reset();status=""}){Text("Anulo")}
                    }
                }
                item { Text(status) }
                item { OutlinedTextField(value=query,onValueChange={query=it},label={Text("Kërko")},singleLine=true,modifier=Modifier.fillMaxWidth()) }
                itemsIndexed(rows){ i,row ->
                    if(row.any { it.contains(query,true) }) Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(12.dp)){
                            Text(row[0],style=MaterialTheme.typography.titleMedium)
                            Text(row[1])
                            if(page==0){
                                Text("Të lira: "+free(row,loans)+" / "+row[2])
                                Row {
                                    TextButton(onClick={edit=i;form=row;status=""}){Text("Modifiko")}
                                    if(loans.none { same(it[1],row[0]) }) TextButton(onClick={pending=i}){Text("Fshi")}
                                }
                            } else {
                                Text("Afati: "+row[2])
                                if(row.size==4) Text("Kthyer: "+row[3])
                                else {
                                    Text(if(row[2]<today)"Me vonesë" else "Aktiv")
                                    TextButton(onClick={pending=i}){Text("Kthe librin")}
                                }
                            }
                        }
                    }
                }
            }
            if(pending>=0) AlertDialog(onDismissRequest={pending=-1},
                title={Text(if(page==0)"Fshi librin?" else "Konfirmo kthimin")},
                text={Text(rows[pending].take(2).joinToString(" · "))},
                confirmButton={TextButton(onClick={
                    val i=pending;pending=-1
                    if(page==0 && loans.none { same(it[1],rows[i][0]) })save(rows.filterIndexed { j,_ -> i!=j })
                    if(page==1 && rows[i].size==3)save(rows.toMutableList().apply { set(i,rows[i]+LocalDate.now().toString()) })
                }){Text("Konfirmo")}},
                dismissButton={TextButton(onClick={pending=-1}){Text("Anulo")}})
        }
    }
}
`;
