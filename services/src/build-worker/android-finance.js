export const serviceProfiles=["forms_v1:Rezervime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Hyrja:date,Dalja:date,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Dhoma(Kodi:text,Emri:text,Çmimi për natë:number)","forms_v1:Porosi(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Tavolina:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Menu(Kodi:text,Emri:text,Çmimi:number)","forms_v1:Termine(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Dita:date,Fillimi:text,Mbarimi:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Specialistë(Kodi:text,Emri:text,Tarifa:number)","forms_v1:Riparime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Orë:number,Targa:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Shërbime(Kodi:text,Emri:text,Çmimi për orë:number)"];
export const shopProfile="forms_v1:Shitje(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Produkte(Kodi:text,Emri:text,Stok:number,Çmimi:number);Hyrje(Kodi:text,Sasia:number,Data:date)";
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
private val industry=sheets.size==4
private val kind=sheets[0].title.lowercase()
private val hotel=industry && kind=="rezervime"
private val clinic=industry && kind=="termine"
private val accent=androidx.compose.ui.graphics.Color(when(kind){
    "rezervime"->0xFF14665CL
    "porosi"->0xFFA34424L
    "termine"->0xFF2457A1L
    "riparime"->0xFF63429AL
    else->0xFF16445AL
})
private fun day(value:String):LocalDate {
    val parsed=runCatching { LocalDate.parse(value) }.getOrNull()
    require(parsed!=null && value.length==10 && parsed.year in 1..9999) { "Data duhet të jetë YYYY-MM-DD." }
    return parsed
}
private fun invoiceRows(events:Rows,resources:Rows):Rows {
    val catalog=resources.associateBy { it[0].lowercase() }
    require(catalog.size==resources.size && resources.size<=500) { "Kod i përsëritur ose katalog i plotë." }
    for(item in resources){
        require(item.size==3 && Regex("[a-zA-Z0-9_-]{1,24}").matches(item[0]) && item[1].isNotBlank() && item[1].length<=32) { "Kontrollo kodin dhe emrin (deri 32 karaktere)." }
        cents(item[2])
    }
    val spans=mutableMapOf<String,MutableList<Pair<String,String>>>()
    return events.map { row ->
        require(row.size==sheets[0].fields.size && row.all { it.isNotBlank() && it.length<=72 }) { "Plotëso të gjitha fushat." }
        val code=row[3].lowercase()
        val item=requireNotNull(catalog[code]) { "Zgjidh nga lista." }
        var qty=row[4]
        val detail=when {
            hotel || clinic->{
                val date=day(row[4])
                require(date>=day(row.last())) { "Data e faturës kalon ditën e rezervimit." }
                val start:String
                val end:String
                if(hotel){
                    qty=java.time.temporal.ChronoUnit.DAYS.between(date,day(row[5])).toString()
                    start=row[4];end=row[5]
                }else{
                    val clock=Regex("([01][0-9]|2[0-3]):[0-5][0-9]")
                    require(clock.matches(row[5]) && clock.matches(row[6])) { "Përdor orën HH:mm." }
                    qty="1";start=row[4]+" "+row[5];end=row[4]+" "+row[6]
                }
                require(start<end) { "Mbarimi duhet të jetë pas fillimit." }
                val entries=spans.getOrPut(code){mutableListOf()}
                require(entries.none { it.first<end && start<it.second }) { "Ky interval është i zënë." }
                entries.add(Pair(start,end))
                if(hotel)start+" / "+end else start+"-"+row[6]
            }
            else->{
                require(row[5].length<=18) { "Përdor deri 18 karaktere." }
                sheets[0].fields[5].label+" "+row[5]
            }
        }
        row.take(3)+listOf(item[1]+" · "+detail,qty,item[2],row.last())
    }
}
private fun ledger(data:List<Rows>):List<Rows> =
    if(industry)listOf(invoiceRows(data[0],data[3]),data[1],data[2]) else data
private val shop=sheets.size==5
private fun units(raw:String):Long {
    require(Regex("[0-9]{1,6}").matches(raw)) { "Stoku duhet të jetë numër i plotë deri 999999." }
    return raw.toLong()
}
private data class Report(val billed:Long,val paid:Long,val cost:Long,val dues:Map<String,Long>,val stock:Map<String,Long>)
private fun report(raw:List<Rows>):Report {
    val data=ledger(raw)
    val dues=mutableMapOf<String,Long>()
    val dates=mutableMapOf<String,String>()
    var billed=0L
    var paid=0L
    var cost=0L
    val stock=mutableMapOf<String,Long>()
    val prices=mutableMapOf<String,Long>()
    val order=if(shop)listOf(3,4,0,1,2) else listOf(0,1,2)
    for(p in order){
        val rows=data[p]
        require(rows.size<=500) { "Kufiri është 500 regjistrime për faqe." }
        for(r in rows){
            require(r.size==(if(industry && p==0)7 else sheets[p].fields.size) && r.all { it.isNotBlank() && it.length<=72 }) { "Plotëso të gjitha fushat." }
            if(p!=3)require(r.last().length==10 && runCatching { LocalDate.parse(r.last()).year in 1..9999 }.getOrDefault(false)) { "Përdor datën YYYY-MM-DD." }
            val key=r[0].lowercase()
            when(p){
                3->{
                    require(Regex("[A-Za-z0-9_-]{1,24}").matches(r[0]) && key !in stock) { "Kod i pavlefshëm ose i përsëritur." }
                    stock[key]=units(r[2])
                    prices[key]=cents(r[3])
                }
                4->{
                    val before=requireNotNull(stock[key]) { "Zgjidh produktin." }
                    val n=units(r[1])
                    require(n>0) { "Sasia duhet të jetë pozitive." }
                    stock[key]=before+n
                }
                0->{
                    require(Regex("[a-zA-Z0-9_-]{1,24}").matches(r[0])) { "Numri pranon 1–24 shkronja latine, shifra, - ose _." }
                    require(key !in dues) { "Numri i faturës ekziston." }
                    val n=total(r)
                    if(shop){
                        val code=r[3].lowercase()
                        val left=requireNotNull(stock[code]) { "Zgjidh produktin." }-r[4].toLong()
                        require(prices[code]==cents(r[5])) { "Çmimi nuk përputhet me produktin." }
                        require(left>=0) { "Stok i pamjaftueshëm." }
                        stock[code]=left
                    }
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
    return Report(billed,paid,cost,dues,stock)
}
private fun loadFinance(file:AtomicFile):List<Rows>{
    val data=try { JSONArray(file.readFully().toString(Charsets.UTF_8)) }
        catch(e:java.io.FileNotFoundException){
            if(file.baseFile.exists())throw e
            return sheets.map { emptyList<List<String>>() }
        }
    require(data.length()==sheets.size)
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
            line("Biznesi: "+r[1]);line("Klienti: "+r[2]);line((if(shop)"Kodi: " else "")+r[3])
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
    val file=remember { AtomicFile(File(context.filesDir,if(industry)"billing-"+kind+".json" else if(shop)"shop-ledger-v1.json" else "finance-v1.json")) }
    val loaded=remember { runCatching { loadFinance(file) } }
    if(loaded.isFailure){
        Text("Leximi dështoi. Ruajtja u bllokua për të mbrojtur të dhënat.",Modifier.padding(24.dp))
        return
    }
    var data by remember { mutableStateOf(loaded.getOrThrow()) }
    val invoices=remember(data){ledger(data)[0]}
    val summary=remember(data){report(data)}
    var page by rememberSaveable { mutableStateOf(if(shop||industry)3 else 0) }
    var pdfId by rememberSaveable { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    val exportPdf=androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.CreateDocument("application/pdf")
    ){ uri->
        if(uri!=null){
            status=try{
                val row=invoices.single { it[0]==pdfId }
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
            val rows=if(page==0)invoices else data[page]
            val fields=sheets[page].fields
            fun blank()=fields.map { if(it.kind=="date") LocalDate.now().toString() else "" }
            var form by remember { mutableStateOf(blank()) }
            var menu by remember { mutableStateOf(false) }
            var search by remember { mutableStateOf("") }
            fun save(){
                val row=form.map { it.trim() }
                if(page!=3 && row.last()>LocalDate.now().toString()){status="Data nuk mund të jetë në të ardhmen.";return}
                val next=data.toMutableList()
                next[page]=listOf(row)+data[page]
                if(page==0 && (hotel||clinic) && (row[4]<LocalDate.now().toString() || (clinic && row[4]==LocalDate.now().toString() && row[5]<java.time.LocalTime.now().toString().take(5)))){status="Fillimi ka kaluar.";return}
                try { report(next) }
                catch(e:IllegalArgumentException){status=e.message ?: "Kontrollo fushat.";return}
                try {
                    val bytes=JSONArray(next).toString().toByteArray()
                    val stream=file.startWrite()
                    try {stream.write(bytes);file.finishWrite(stream)}
                    catch(e:Exception){file.failWrite(stream);throw e}
                    data=next;form=blank();search="";status=if(shop && page==0)"Shitja dhe fatura u ruajtën." else "U ruajt në pajisje."
                }catch(e:Exception){status="Ruajtja dështoi."}
            }
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal=16.dp).imePadding(),verticalArrangement=Arrangement.spacedBy(10.dp)){
                item {
                    if(industry) Surface(color=accent,shape=MaterialTheme.shapes.medium,modifier=Modifier.fillMaxWidth()){
                        Text(sheets[3].title+"  /  "+sheets[0].title+"  ·  EUR",color=androidx.compose.ui.graphics.Color.White,modifier=Modifier.padding(16.dp))
                    }
                    Text(sheets[page].title,style=MaterialTheme.typography.headlineMedium)
                    Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(14.dp)){
                            if(shop)Text("Stoku aktual: "+summary.stock.values.sum()+" · Pa stok: "+summary.stock.values.count { it==0L })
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
                    if(industry && page==0 && j==3){
                        Box {
                            OutlinedButton(onClick={menu=true},modifier=Modifier.fillMaxWidth()){
                                Text(data[3].find { it[0]==form[3] }?.joinToString(" · ") ?: "Zgjidh nga lista")
                            }
                            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                                if(data[3].isEmpty())Text("Shto fillimisht te "+sheets[3].title,Modifier.padding(12.dp))
                                data[3].forEach { resource ->
                                    DropdownMenuItem(text={Text(resource.joinToString(" · ")+" EUR")},onClick={
                                        form=form.toMutableList().apply { set(3,resource[0]) };menu=false
                                    })
                                }
                            }
                        }
                    } else if(shop && ((page==0 && j==3)||(page==4 && j==0))){
                        Box {
                            OutlinedButton(onClick={menu=true},modifier=Modifier.fillMaxWidth()){
                                Text(form[j].ifBlank { "Zgjidh produktin" })
                            }
                            DropdownMenu(expanded=menu,onDismissRequest={menu=false}){
                                if(data[3].isEmpty()) Text("Shto produktin fillimisht.",Modifier.padding(12.dp))
                                data[3].forEach { product ->
                                    val available=summary.stock.getValue(product[0].lowercase())
                                    DropdownMenuItem(text={Text(product[0]+" · "+product[1]+" · Stok: "+available)},enabled=page==4||available>0,onClick={
                                        form=form.toMutableList().apply {
                                            set(j,product[0])
                                            if(page==0)set(5,product[3])
                                        }
                                        menu=false
                                    })
                                }
                            }
                        }
                    } else if(page==1 && j==0){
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
                    } else OutlinedTextField(readOnly=shop && page==0 && j==5,value=form[j],onValueChange={ v->
                        if(v.length<=72)form=form.toMutableList().apply { set(j,v) }
                    },label={Text(f.label+when{f.kind=="date"->" (YYYY-MM-DD)";clinic&&page==0&&j in 5..6->" (HH:mm)";f.kind=="number"&&j!=4&&page!=4&&!(shop&&page==3 && j==2)->" (EUR)";else->""})},
                    singleLine=true,modifier=Modifier.fillMaxWidth())
                }
                item {
                    if(page==0)Text("Totali: "+runCatching { eur(total(if(industry)invoiceRows(listOf(form),data[3]).first() else form)) }.getOrDefault("—"))
                    Row {
                        Button(onClick={save()}){Text(if(industry && page==0)"Regjistro dhe faturo" else if(shop && page==0)"Shit dhe faturo" else "Regjistro")}
                        TextButton(onClick={form=blank();status=""}){Text("Pastro")}
                    }
                    Text(status)
                }
                item { OutlinedTextField(value=search,onValueChange={search=it},label={Text("Kërko")},modifier=Modifier.fillMaxWidth()) }
                itemsIndexed(rows){ _,r ->
                    if(r.any { it.contains(search,true) }) Card(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(12.dp)){
                            Text(r[0]+" · "+if(page==3)r[1] else r.last(),style=MaterialTheme.typography.titleMedium)
                            if(page==0){
                                Text(r[2]+" · "+r[3])
                                Text("Totali: "+eur(total(r))+" · Mbeten: "+eur(summary.dues.getValue(r[0].lowercase())))
                                TextButton(onClick={pdfId=r[0];exportPdf.launch("Fatura-"+r[0]+".pdf")}){Text("Ruaj PDF")}
                            } else if(industry && page==3)Text(eur(cents(r[2])))\n                            else if(page==3)Text("Stok: "+summary.stock[r[0].lowercase()]+" · "+eur(cents(r[3])))
                            else if(page==4)Text("Hyrje: +"+r[1])
                            else Text(eur(cents(r[1])))
                        }
                    }
                }
            }
        }
    }
}
`;
