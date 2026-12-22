export const financeProfile="forms_v1:Fatura(Numri:text,Biznesi:text,Klienti:text,Përshkrimi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date)";
export const financeBody=`private typealias Rows=List<List<String>>
private fun cents(raw:String):Long {
    require(Regex("[0-9]{1,8}([.,][0-9]{1,2})?").matches(raw)) { "Shuma kërkon deri 8 shifra dhe 2 dhjetore." }
    val amount=raw.replace(',','.').toBigDecimal().movePointRight(2).longValueExact()
    require(amount>0) { "Shuma duhet të jetë pozitive." }
    return amount
}
private fun eur(n:Long)=java.math.BigDecimal.valueOf(n,2).toPlainString()+" EUR"
private fun total(r:List<String>):Long {
    require(Regex("[1-9][0-9]{0,2}").matches(r[4])) { "Sasia duhet të jetë 1–999." }
    return r[4].toLong()*cents(r[5])
}
private data class Report(val billed:Long,val paid:Long,val cost:Long,val dues:Map<String,Long>)
private fun report(data:List<Rows>):Report {
    val dues=mutableMapOf<String,Long>()
    val dates=mutableMapOf<String,String>()
    var billed=0L
    var paid=0L
    var cost=0L
    for((p,rows) in data.withIndex()){
        require(rows.size<=500) { "Kufiri është 500 regjistrime për faqe." }
        for(r in rows){
            require(r.size==sheets[p].fields.size && r.all { it.isNotBlank() && it.length<=72 }) { "Plotëso të gjitha fushat." }
            require(r.last().length==10 && runCatching { LocalDate.parse(r.last()).year in 1..9999 }.getOrDefault(false)) { "Përdor datën YYYY-MM-DD." }
            val key=r[0].lowercase()
            when(p){
                0->{
                    require(Regex("[a-zA-Z0-9_-]{1,24}").matches(r[0])) { "Numri pranon 1–24 shkronja latine, shifra, - ose _." }
                    require(key !in dues) { "Numri i faturës ekziston." }
                    val n=total(r)
                    dues[key]=n;dates[key]=r.last();billed+=n
                }
                1->{
                    val balance=requireNotNull(dues[key]) { "Zgjidh faturën." }
                    require(r.last()>=dates.getValue(key)) { "Pagesa është para faturës." }
                    val n=cents(r[1])
                    require(n<=balance) { "Pagesa tejkalon detyrimin." }
                    dues[key]=balance-n;paid+=n
                }
                2->cost+=cents(r[1])
            }
        }
    }
    return Report(billed,paid,cost,dues)
}
private fun loadFinance(file:AtomicFile):List<Rows>{
    val data=try { JSONArray(file.readFully().toString(Charsets.UTF_8)) }
        catch(e:java.io.FileNotFoundException){
            if(file.baseFile.exists())throw e
            return sheets.map { emptyList<List<String>>() }
        }
    require(data.length()==3)
    return sheets.indices.map { p ->
        val rows=data.getJSONArray(p)
        List(rows.length()){ i ->
            val json=rows.getJSONArray(i)
            List(json.length()){ j->json.getString(j) }
        }
    }.also { report(it) }
}

private fun invoicePdf(out:java.io.OutputStream,r:List<String>,due:Long){
    val pdf=android.graphics.pdf.PdfDocument()
    try {
        val page=pdf.startPage(android.graphics.pdf.PdfDocument.PageInfo.Builder(595,842,1).create())
        val canvas=page.canvas
        val paint=android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
        paint.color=android.graphics.Color.rgb(24,56,94)
        var y=65f
        fun line(text:String,size:Float=14f){
            paint.textSize=size
            var tail=text
            while(tail.isNotEmpty()){
                val end=paint.breakText(tail,true,500f,null).coerceAtLeast(1)
                canvas.drawText(tail.take(end),46f,y,paint)
                tail=tail.drop(end);y+=size+9f
            }
            y+=7f
        }
        try {
            line("FATURA  "+r[0],22f);line(r[6])
            line("Biznesi: "+r[1]);line("Klienti: "+r[2]);line(r[3])
            line(r[4]+" × "+eur(cents(r[5])))
            line("Totali: "+eur(total(r)),18f)
            line("Paguar: "+eur(total(r)-due))
            line("Detyrimi: "+eur(due),18f)
            line("Dokument i brendshëm · Pa TVSH · I pafiskalizuar",11f)
        }finally{pdf.finishPage(page)}
        pdf.writeTo(out)
    }finally{pdf.close()}
}

@Composable
fun AppScreen(){
    val context=LocalContext.current
    val file=remember { AtomicFile(File(context.filesDir,"finance-v1.json")) }
    val loaded=remember { runCatching { loadFinance(file) } }
    if(loaded.isFailure){
        Text("Leximi dështoi. Ruajtja u bllokua për të mbrojtur të dhënat.",Modifier.padding(24.dp))
        return
    }
    var data by remember { mutableStateOf(loaded.getOrThrow()) }
    val summary=remember(data){report(data)}
    var page by rememberSaveable { mutableStateOf(0) }
    var pdfId by rememberSaveable { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    val exportPdf=androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.CreateDocument("application/pdf")
    ){ uri->
        if(uri!=null){
            status=try{
                val row=data[0].single { it[0]==pdfId }
                requireNotNull(context.contentResolver.openOutputStream(uri)).use { invoicePdf(it,row,summary.dues.getValue(pdfId.lowercase())) }
                "PDF u ruajt."
            }catch(e:Exception){"Ruajtja e PDF dështoi."}
            android.widget.Toast.makeText(context,status,android.widget.Toast.LENGTH_SHORT).show()
        }
    }
    Scaffold(bottomBar={
        NavigationBar {
            sheets.forEachIndexed { i,s ->
                NavigationBarItem(selected=page==i,onClick={page=i;status=""},icon={Text((i+1).toString())},label={Text(s.title)})
            }
        }
    }) { padding ->
        key(page){
            val rows=data[page]
            val fields=sheets[page].fields
            fun blank()=fields.map { if(it.kind=="date") LocalDate.now().toString() else "" }
            var form by remember { mutableStateOf(blank()) }
            var menu by remember { mutableStateOf(false) }
            var search by remember { mutableStateOf("") }
            fun save(){
                val row=form.map { it.trim() }
                if(row.last()>LocalDate.now().toString()){status="Data nuk mund të jetë në të ardhmen.";return}
                val next=data.toMutableList()
                next[page]=listOf(row)+rows
                try { report(next) }
                catch(e:IllegalArgumentException){status=e.message ?: "Kontrollo fushat.";return}
                try {
                    val bytes=JSONArray(next).toString().toByteArray()
                    val stream=file.startWrite()
                    try {stream.write(bytes);file.finishWrite(stream)}
                    catch(e:Exception){file.failWrite(stream);throw e}
                    data=next;form=blank();search="";status="U ruajt në pajisje."
                }catch(e:Exception){status="Ruajtja dështoi."}
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)){
                item {
                    Text(sheets[page].title,style=MaterialTheme.typography.headlineMedium)
                    Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(14.dp)){
                            Text("Faturuar: "+eur(summary.billed))
                            Text("Arkëtuar: "+eur(summary.paid))
                            Text("Pa arkëtuar: "+eur(summary.billed-summary.paid))
                            Text("Shpenzime: "+eur(summary.cost))
                            Text("Rezultat para tatimit: "+eur(summary.billed-summary.cost))
                            Text("Bilanci i arkës: "+eur(summary.paid-summary.cost))
                        }
                    }
                }
                itemsIndexed(fields){ j,f ->
                    if(page==1 && j==0){
                        Box {
                            OutlinedButton(onClick={menu=true},modifier=Modifier.fillMaxWidth()){
                                Text(if(form[0].isBlank())"Zgjidh faturën" else form[0]+" · "+eur(summary.dues.getValue(form[0].lowercase())))
                            }
                            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                                val open=data[0].filter { summary.dues.getValue(it[0].lowercase())>0 }
                                if(open.isEmpty())Text("Nuk ka fatura të hapura.",Modifier.padding(12.dp))
                                open.forEach { r ->
                                    DropdownMenuItem(text={Text(r[0]+" · "+r[2]+" · "+eur(summary.dues.getValue(r[0].lowercase())))},onClick={
                                        form=form.toMutableList().apply { set(0,r[0]) };menu=false
                                    })
                                }
                            }
                        }
                    } else OutlinedTextField(value=form[j],onValueChange={ v->
                        if(v.length<=72)form=form.toMutableList().apply { set(j,v) }
                    },label={Text(f.label+when{f.kind=="date"->" (YYYY-MM-DD)";f.kind=="number"&&j!=4->" (EUR)";else->""})},
                    singleLine=true,modifier=Modifier.fillMaxWidth())
                }
                item {
                    if(page==0)Text("Totali: "+runCatching { eur(total(form)) }.getOrDefault("—"))
                    Row {
                        Button(onClick={save()}){Text("Regjistro")}
                        TextButton(onClick={form=blank();status=""}){Text("Pastro")}
                    }
                    Text(status)
                }
                item { OutlinedTextField(value=search,onValueChange={search=it},label={Text("Kërko")},modifier=Modifier.fillMaxWidth()) }
                itemsIndexed(rows){ _,r ->
                    if(r.any { it.contains(search,true) }) Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(12.dp)){
                            Text(r[0]+" · "+r.last(),style=MaterialTheme.typography.titleMedium)
                            if(page==0){
                                Text(r[2]+" · "+r[3])
                                Text("Totali: "+eur(total(r))+" · Mbeten: "+eur(summary.dues.getValue(r[0].lowercase())))
                                TextButton(onClick={pdfId=r[0];exportPdf.launch("Fatura-"+r[0]+".pdf")}){Text("Ruaj PDF")}
                            } else Text(eur(cents(r[1])))
                        }
                    }
                }
            }
        }
    }
}
`;
