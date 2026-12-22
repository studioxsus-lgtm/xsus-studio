const menu = [
  {name:"Margherita", detail:"Domate, mocarela dhe borzilok", cents:850},
  {name:"Penne al pesto", detail:"Pesto borziloku dhe parmixhan", cents:1050},
  {name:"Sallatë greke", detail:"Feta, ullinj dhe kastravec", cents:650},
  {name:"Tiramisu", detail:"Maskarpone, kafe dhe kakao", cents:450}
];

export function restaurantPreview() {
  const html = `<!doctype html><html lang="sq"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Restoranti</title><link rel="stylesheet" href="./styles.css"></head><body><main>
<section id="menu"><h1>Menuja</h1><div id="dishes" class="grid"></div></section>
<section id="cart" hidden><h1>Porosia</h1><div id="lines"></div><p id="total"></p><button id="confirm">Konfirmo porosinë</button></section>
<section id="history" hidden><h1>Historiku</h1><div id="orders"></div></section>
<section id="bookings" hidden><h1>Rezervimet</h1>
<p>Vetëm në këtë pajisje · 90 minuta për tavolinë · 2, 4 ose 6 vende</p>
<form id="booking"><label>Emri i klientit<input id="guest" required maxlength="60"></label>
<label>Data dhe ora<input id="when" type="datetime-local" required></label>
<label>Persona<input id="party" type="number" min="1" max="6" required value="2"></label>
<button id="reserve">Rezervo tavolinë</button></form><p id="feedback" role="status"></p><div id="schedule"></div></section>
<p id="status" role="status"></p><nav aria-label="Faqet"><button data-page="menu">Menuja</button><button data-page="cart">Porosia</button><button data-page="history">Historiku</button><button data-page="bookings">Rezervimet</button></nav>
</main><script src="./main.js"></script></body></html>`;
  const css = `:root{font:16px/1.5 system-ui,sans-serif;color:#232e27;background:#f8f6ef;--green:#20503c}*{box-sizing:border-box}body{margin:0}main{max-width:50rem;margin:auto;padding:1.25rem 1.15rem 7rem}h1,h2{font-family:Georgia,serif}h1{font-size:clamp(2.5rem,8vw,4.8rem);line-height:1.05;margin:1.5rem 0}h2{margin:0;font-size:1.5rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));gap:.85rem}article{background:#fffdf7;border:1px solid #d7d8c8;border-radius:1.25rem;padding:1.2rem;margin-bottom:.6rem}article p{color:#48554a}.row,nav{display:flex;align-items:center;gap:.65rem;flex-wrap:wrap}.row{justify-content:space-between}button{min-height:44px;min-width:44px;padding:.55rem 1rem;border:0;border-radius:2rem;background:var(--green);color:white;font:inherit;font-weight:600;cursor:pointer}button:disabled{opacity:.5}nav{position:fixed;left:50%;bottom:max(.75rem,env(safe-area-inset-bottom));transform:translateX(-50%);background:#fffdf7;border:1px solid #c8cbbe;padding:.35rem;flex-wrap:nowrap;border-radius:2rem;box-shadow:0 4px 20px #21372822}nav button{color:#284234;background:transparent;padding:.55rem .8rem}form,label{display:grid;gap:.45rem;min-width:0}form{gap:1rem;margin-bottom:1rem}input{font:inherit;padding:.75rem;min-width:0;border-radius:.6rem;border:1px solid #879887;background:white}nav{max-width:96vw;box-sizing:border-box;gap:0}nav button{font-size:clamp(.7rem,3.35vw,1rem);padding:.5rem .35rem;flex:1}@media(max-width:350px){nav{display:grid;grid-template-columns:1fr 1fr;border-radius:1rem}main{padding-bottom:9rem}}nav [aria-current=page]{color:white;background:var(--green)}#total{font-size:1.35rem;font-weight:700}[hidden]{display:none!important}:focus-visible{outline:3px solid #ae691e;outline-offset:2px}`;
  return [{path:"index.html",content:html},{path:"styles.css",content:css},{path:"main.js",content:"("+runRestaurant.toString()+")("+JSON.stringify(menu)+");"}];
}

function runRestaurant(menu) {
  const el = id => document.getElementById(id);
  const make = (tag,text) => { const node=document.createElement(tag); node.textContent=text; return node; };
  const money = cents => (cents / 100).toFixed(2) + " €";
  const key = "xsus-restaurant-v1:" + location.pathname;
  let state = {cart:menu.map(()=>0),orders:[],bookings:[]}, ready = true;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved !== null) {
      if (!Array.isArray(saved.cart) || saved.cart.length !== menu.length || !saved.cart.every(n=>Number.isInteger(n)&&n>=0&&n<=99) || !Array.isArray(saved.orders) || !saved.orders.every(o=>typeof o==="string")) throw Error();
      if (!("bookings" in saved)) saved.bookings=[];
      if(!Array.isArray(saved.bookings)||saved.bookings.length>100||!saved.bookings.every(b=>typeof b.guest==="string"&&b.guest.trim()&&b.guest.length<=60&&Number.isSafeInteger(b.start)&&b.start>0&&b.start<8640000000000000&&[2,4,6].includes(b.table)&&Number.isInteger(b.party)&&b.party>=1&&b.party<=b.table))throw Error();
      state=saved;
    }
  } catch { ready=false; el("status").textContent="Të dhënat lokale nuk u lexuan."; }
  function save(next) {
    if (!ready) return false;
    try { localStorage.setItem(key,JSON.stringify(next)); state=next; render(); return true; }
    catch { el("status").textContent="Ndryshimi nuk u ruajt. Provo përsëri."; return false; }
  }
  function change(index,delta) {
    const cart=state.cart.slice(); cart[index]=Math.max(0,Math.min(99,cart[index]+delta));
    if(save({...state,cart})) el("status").textContent=menu[index].name+" × "+cart[index];
  }
  function button(text,label,action,disabled=false) {
    const b=make("button",text); b.type="button"; b.setAttribute("aria-label",label); b.onclick=action; b.disabled=disabled||!ready; return b;
  }
  function show(page) {
    for(const id of ["menu","cart","history","bookings"]) el(id).hidden=id!==page;
    document.querySelectorAll("[data-page]").forEach(b=>{if(b.dataset.page===page)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
    const heading=el(page).querySelector("h1");heading.tabIndex=-1;heading.focus();
  }
  const total=()=>menu.reduce((sum,d,i)=>sum+d.cents*state.cart[i],0);
  const duration=90*60000;
  el("booking").onsubmit=event=>{
    event.preventDefault();
    const guest=el("guest").value.trim(), party=Number(el("party").value);
    const start=new Date(el("when").value).getTime(), now=Date.now();
    const feedback=el("feedback");
    if(!guest||guest.length>60||!Number.isInteger(party)||party<1||party>6||!Number.isFinite(start)||start<=now){
      feedback.textContent="Kontrollo emrin, orarin e ardhshëm dhe numrin e personave.";return;
    }
    const active=state.bookings.filter(b=>b.start+duration>now);
    const table=[2,4,6].find(n=>party<=n&&!active.some(b=>b.table===n&&Math.abs(start-b.start)<duration));
    if(!table||active.length>=100){feedback.textContent="Nuk ka vend për këtë rezervim.";return;}
    const bookings=[...active,{guest,party,start,table}].sort((a,b)=>a.start-b.start);
    if(save({...state,bookings})){feedback.textContent="U rezervua tavolina me "+table+" vende.";el("booking").reset();}
    else feedback.textContent="Rezervimi nuk u ruajt.";
  };
  function render() {
    el("reserve").disabled=!ready;
    const schedule=el("schedule");schedule.replaceChildren();
    for(const b of state.bookings){
      if(b.start+duration<=Date.now())continue;
      const card=make("article","");
      card.append(make("h2",b.guest),make("p",new Date(b.start).toLocaleString("sq-AL")+" · Persona: "+b.party+" · Tavolina me "+b.table+" vende"),
        button("Anulo","Anulo rezervimin për "+b.guest,()=>{
          el("feedback").textContent=save({...state,bookings:state.bookings.filter(x=>x!==b)})?"Rezervimi u anulua.":"Anulimi dështoi.";
        }));
      schedule.append(card);
    }
    if(!schedule.childElementCount)schedule.append(make("p","Nuk ka rezervime aktive."));
    const dishes=el("dishes"),lines=el("lines"),history=el("orders");
    dishes.replaceChildren();lines.replaceChildren();history.replaceChildren();
    menu.forEach((d,i)=>{
      const card=make("article",""),row=make("div","");row.className="row";
      row.append(make("strong",money(d.cents)),button("Shto","Shto "+d.name,()=>change(i,1),state.cart[i]>=99));
      card.append(make("h2",d.name),make("p",d.detail),row);dishes.append(card);
      if(!state.cart[i])return;
      const line=make("article",""),controls=make("div","");controls.className="row";
      controls.append(button("−","Hiq një "+d.name,()=>change(i,-1)),make("span","Sasia: "+state.cart[i]),button("+","Shto një "+d.name,()=>change(i,1),state.cart[i]>=99));
      line.append(make("h2",d.name),make("p",money(d.cents*state.cart[i])),controls);lines.append(line);
    });
    if(!total())lines.append(make("p","Porosia është bosh."));
    el("total").textContent="Totali: "+money(total());el("confirm").disabled=!ready||!total();
    if(!state.orders.length)history.append(make("p","Ende nuk ka porosi të konfirmuara."));
    else state.orders.slice().reverse().forEach(order=>history.append(make("article",order)));
  }
  el("confirm").onclick=()=>{
    if(!total())return;
    const receipt=menu.flatMap((d,i)=>state.cart[i]?[d.name+" × "+state.cart[i]]:[]).join(", ")+" · "+money(total());
    if(save({...state,cart:menu.map(()=>0),orders:[...state.orders.slice(-99),receipt]})){show("history");el("status").textContent="Porosia u ruajt.";}
  };
  document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>show(b.dataset.page));
  render();show("menu");
}

export function restaurantScreen(pkg) {
  const dishes = menu.map(d=>"Dish("+JSON.stringify(d.name)+", "+JSON.stringify(d.detail)+", "+d.cents+")").join(",\n    ");
  return `package ${pkg}.ui

import android.util.AtomicFile
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import java.io.File
import java.util.Locale
import java.util.Calendar
import org.json.JSONArray
import org.json.JSONObject

private data class Dish(val name: String, val detail: String, val cents: Int, val photo: String = "",
    val category: String = "Të tjera", val units: Long = 0, val value: Long = 0)
private val groups = listOf("Pica", "Pasta", "Sallata", "Ëmbëlsira")
private val defaults = listOf(
    ${dishes}
).mapIndexed { i,d -> d.copy(category = groups.getOrElse(i) { "Të tjera" }) }
private fun money(cents: Number) = java.math.BigDecimal.valueOf(cents.toLong(),2).toPlainString() + " €"
private const val durationMs = 5400000L
private val capacities = listOf(2, 4, 6)
private data class Booking(val guest: String, val party: Int, val start: Long, val table: Int) {
    init { require(guest.isNotBlank() && guest.length <= 60 && table in capacities && party in 1..table && start in 1L..8640000000000000L) }
    fun json() = JSONObject().put("guest",guest).put("party",party).put("start",start).put("table",table)
}
private data class Orders(val cart: List<Int> = defaults.map { 0 }, val history: List<String> = emptyList(), val bookings: List<Booking> = emptyList(),
    val menu: List<Dish> = defaults, val clients: List<String> = emptyList(), val confirmed: Long = 0) {
    fun totalCents() = menu.indices.sumOf { menu[it].cents.toLong() * cart[it] }
    fun checkout(): Orders {
        require(totalCents() > 0)
        val receipt = menu.indices.filter { cart[it] > 0 }.joinToString(", ") { menu[it].name + " × " + cart[it] } + " · " + money(totalCents())
        val sold = menu.mapIndexed { i,d ->
            d.copy(units = d.units + cart[i], value = d.value + d.cents.toLong() * cart[i])
        }
        return copy(menu = sold, cart = menu.map { 0 }, history = history.takeLast(99) + receipt, confirmed = confirmed + 1)
    }
}
private fun readMenu(json: JSONObject): List<Dish> {
    if (!json.has("menu")) return defaults
    val entries = json.getJSONArray("menu")
    require(entries.length() in 1..100)
    return (0 until entries.length()).map { i ->
        val d = entries.getJSONObject(i)
        val dish = Dish(d.getString("name"), d.getString("detail"), d.getInt("cents"), d.optString("photo"),
            d.optString("category",groups.getOrElse(i) { "Të tjera" }), d.optLong("units"), d.optLong("value"))
        require(dish.category.isNotBlank() && dish.category.length <= 32 && dish.units >= 0 && dish.value >= 0)
        require(dish.name.isNotBlank() && dish.name.length <= 60 && dish.detail.length <= 180 && dish.cents in 1..999999)
        require(dish.photo.isEmpty() || dish.photo.matches(Regex("dish-[a-zA-Z0-9-]+[.]jpg")))
        dish
    }
}
private suspend fun importPhoto(context: android.content.Context, uri: android.net.Uri): File = withContext(Dispatchers.IO) {
    require(uri.scheme == "content")
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it,null,options) }
    require(options.outWidth in 1..16000 && options.outHeight in 1..16000)
    options.inJustDecodeBounds = false
    while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize.coerceAtLeast(1) > 1024)
        options.inSampleSize = options.inSampleSize.coerceAtLeast(1) * 2
    val bitmap = requireNotNull(context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it,null,options) })
    val target = File.createTempFile("dish-", ".jpg", context.filesDir)
    try {
        target.outputStream().use { check(bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 86, it)) }
        target
    } catch (e: Exception) { target.delete(); throw e }
    finally { bitmap.recycle() }
}
@Composable
private fun DishImage(d: Dish) {
    if (d.photo.isEmpty()) return
    val dir = LocalContext.current.filesDir
    val image by produceState<android.graphics.Bitmap?>(null, d.photo) {
        value = withContext(Dispatchers.IO) { BitmapFactory.decodeFile(File(dir,d.photo).path) }
    }
    image?.let { Image(it.asImageBitmap(), d.name, Modifier.fillMaxWidth().height(170.dp), contentScale = ContentScale.Crop) }
}
private class OrderStore(private val file: AtomicFile) {
    fun load(): Orders {
        if (!file.baseFile.exists() && !File(file.baseFile.path + ".bak").exists()) return Orders()
        val json = JSONObject(file.openRead().bufferedReader().use { it.readText() })
        val cart = json.getJSONArray("cart")
        val orders = json.getJSONArray("history")
        val dishes = readMenu(json)
        val names = if (json.has("clients")) json.getJSONArray("clients") else JSONArray()
        require(names.length() <= 200)
        val clients = (0 until names.length()).map { names.getString(it).also { name -> require(name.isNotBlank() && name.length <= 60) } }
        require(cart.length() == dishes.size && orders.length() <= 100)
        val bookings = if (json.has("bookings")) json.getJSONArray("bookings") else JSONArray()
        require(bookings.length() <= 100)
        return Orders(dishes.indices.map { cart.getInt(it).also { n -> require(n in 0..99) } },
            (0 until orders.length()).map { orders.getString(it) },
            (0 until bookings.length()).map {
                val b = bookings.getJSONObject(it)
                Booking(b.getString("guest"), b.getInt("party"), b.getLong("start"), b.getInt("table"))
            }, dishes, clients, json.optLong("confirmed").also { require(it >= 0) })
    }
    fun save(state: Orders) {
        val menu = JSONArray(state.menu.map { JSONObject().put("name",it.name).put("detail",it.detail).put("cents",it.cents).put("photo",it.photo)
            .put("category",it.category).put("units",it.units).put("value",it.value) })
        val bytes = JSONObject().put("confirmed",state.confirmed).put("menu",menu).put("clients",JSONArray(state.clients)).put("cart", JSONArray(state.cart)).put("history", JSONArray(state.history)).put("bookings", JSONArray(state.bookings.map { it.json() })).toString().toByteArray()
        val stream = file.startWrite()
        try { stream.write(bytes); file.finishWrite(stream) }
        catch (e: Exception) { file.failWrite(stream); throw e }
    }
}

@Composable
fun AppScreen() {
    val context = LocalContext.current
    val store = remember(context) { OrderStore(AtomicFile(File(context.filesDir, "restaurant-v1.json"))) }
    val loaded = remember(store) { runCatching { store.load() } }
    var state by remember(store) { mutableStateOf(loaded.getOrDefault(Orders())) }
    var status by remember { mutableStateOf(if (loaded.isFailure) "Të dhënat lokale nuk u lexuan." else "") }
    var page by rememberSaveable { mutableStateOf(0) }
    val pages = listOf("Menuja", "Porosia", "Historiku", "Rezervime")
    var guest by rememberSaveable { mutableStateOf("") }
    var party by rememberSaveable { mutableStateOf("2") }
    var start by rememberSaveable { mutableStateOf(0L) }
    val format = java.text.SimpleDateFormat("dd.MM.yyyy HH:mm", Locale.ROOT)
    val dishes = state.menu
    val total = state.totalCents()
    var filter by rememberSaveable { mutableStateOf("") }
    var query by rememberSaveable { mutableStateOf("") }
    val categories = dishes.map { it.category }.distinct()
    val activeGroup = filter.takeIf { it in categories } ?: ""
    fun save(next: Orders): Boolean {
        if (loaded.isFailure) return false
        return runCatching { store.save(next) }.fold({ state = next; true }, { status = "Ndryshimi nuk u ruajt."; false })
    }
    fun change(i: Int, delta: Int) {
        val cart = state.cart.toMutableList()
        cart[i] = (cart[i] + delta).coerceIn(0, 99)
        if (save(state.copy(cart = cart))) status = dishes[i].name + " × " + cart[i]
    }
    var manage by remember { mutableStateOf(false) }
    var client by remember { mutableStateOf("") }
    var selected by rememberSaveable { mutableStateOf(-1) }
    val scope = rememberCoroutineScope()
    val unlock = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        manage = it.resultCode == android.app.Activity.RESULT_OK
        status = if (manage) "" else "Hyrja u anulua."
    }
    fun changePhoto(i: Int, file: File?) {
        val old = state.menu[i].photo
        val updated = state.menu.toMutableList()
        updated[i] = updated[i].copy(photo = file?.name ?: "")
        if (save(state.copy(menu = updated))) {
            if (old.isNotEmpty()) File(context.filesDir,old).delete()
            status = "Fotografia u përditësua."
        } else file?.delete()
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        val i = selected
        if (uri == null || i !in dishes.indices) selected = -1
        else scope.launch {
            try { changePhoto(i, importPhoto(context,uri)) }
            catch (e: Exception) { status = "Fotografia nuk u lexua." }
            finally { selected = -1 }
        }
    }
    BackHandler(enabled = manage || page != 0) { manage = false; page = 0; client = "" }
    Scaffold(bottomBar = {
        NavigationBar {
            pages.forEachIndexed { i, label -> NavigationBarItem(
                selected = page == i, onClick = { manage = false; client = ""; page = i; status = "" }, icon = { Text(listOf("☰","＋","◷","▦")[i]) }, label = { Text(label) }) }
        }
    }) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding),contentPadding = PaddingValues(20.dp),verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item {
                Text(if (manage) "Administrimi" else pages[page], style = MaterialTheme.typography.headlineLarge)
                if (page == 0) TextButton(enabled = loaded.isSuccess, onClick = {
                    if (manage) { manage = false; client = "" }
                    else {
                        val lock = context.getSystemService(android.app.KeyguardManager::class.java)
                        val intent = lock?.createConfirmDeviceCredentialIntent("Administrimi", "Konfirmo kyçjen e pajisjes")
                        if (intent != null) unlock.launch(intent)
                        else status = "Aktivizo kyçjen e telefonit për të administruar menunë."
                    }
                }) { Text(if (manage) "Kthehu te menuja" else "Administro") }
            }
            if (status.isNotEmpty()) item { Text(status, style = MaterialTheme.typography.bodySmall) }
            if (manage) {
                item {
                    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
                        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("VLERA E POROSIVE TË KONFIRMUARA", style = MaterialTheme.typography.labelMedium)
                            Text(money(dishes.sumOf { it.value }),style = MaterialTheme.typography.headlineLarge)
                            Text("Porosi: " + state.confirmed + "   ·   Artikuj: " + dishes.sumOf { it.units })
                            Text("Në këtë pajisje, që nga aktivizimi i statistikave. Pagesat nuk verifikohen.", style = MaterialTheme.typography.bodySmall)
                            if (state.confirmed > 0) {
                                Text("Më të porositurat", style = MaterialTheme.typography.titleMedium)
                                dishes.filter { it.units > 0 }.sortedByDescending { it.units }.take(5).forEach {
                                    Text(it.name + " × " + it.units + "  ·  " + money(it.value))
                                }
                            }
                        }
                    }
                }
                item {
                    ElevatedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("Klientët · " + state.clients.size, style = MaterialTheme.typography.titleLarge)
                            Text("Porosi të ruajtura: " + state.history.size + " · Rezervime aktive: " + state.bookings.count { it.start + durationMs > System.currentTimeMillis() })
                            OutlinedTextField(client, { if (it.length <= 60) client = it }, singleLine = true, label = { Text("Kërko ose shto emrin") })
                            Button(enabled = client.isNotBlank() && state.clients.size < 200 && state.clients.none { it.equals(client.trim(),true) },
                                onClick = { if (save(state.copy(clients = (state.clients + client.trim()).sorted()))) client = "" }) { Text("Shto klient") }
                        }
                    }
                }
                items(state.clients.filter { it.contains(client.trim(),true) }) { name ->
                    Column {
                        Text(name,style = MaterialTheme.typography.titleMedium)
                        Row {
                            TextButton(onClick = { guest = name; manage = false; client = ""; page = 3 }) { Text("Rezervo") }
                            TextButton(onClick = { save(state.copy(clients = state.clients - name)) }) { Text("Hiq nga lista") }
                        }
                    }
                }
                item { Text("Produktet · " + dishes.size + "/100",style = MaterialTheme.typography.headlineSmall) }
                val editors = (if (dishes.size < 100) listOf(-1) else emptyList<Int>()) + dishes.indices
                items(editors, key = { "editor-" + it }) { i ->
                    val fresh = i == -1
                    val d = if (fresh) Dish("","",0) else dishes[i]
                    var group by rememberSaveable(d.category) { mutableStateOf(d.category) }
                    var name by rememberSaveable(d.name) { mutableStateOf(d.name) }
                    var detail by rememberSaveable(d.detail) { mutableStateOf(d.detail) }
                    var price by rememberSaveable(d.cents) { mutableStateOf(if (fresh) "" else money(d.cents).substringBefore(" ")) }
                    val cents = runCatching { price.replace(',','.').toBigDecimal().movePointRight(2).intValueExact() }.getOrNull() ?: 0
                    ElevatedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp),verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (fresh) Text("Produkt i ri",style = MaterialTheme.typography.titleLarge)
                            else {
                                DishImage(d)
                                Text("Sasia e porositur: " + d.units + " · " + money(d.value))
                            }
                            OutlinedTextField(group,{ if (it.length <= 32) group = it },label = { Text("Kategoria") }, singleLine = true)
                            OutlinedTextField(name,{ if (it.length <= 60) name = it },label = { Text("Emri") }, singleLine = true)
                            OutlinedTextField(detail,{ if (it.length <= 180) detail = it },label = { Text("Përshkrimi") })
                            OutlinedTextField(price,{ if (it.length <= 7 && it.all { c -> c in '0'..'9' || c == '.' || c == ',' }) price = it },label = { Text("Çmimi (€)") },singleLine = true, isError = cents !in 1..999999)
                            if (!fresh) OutlinedButton(enabled = selected == -1, onClick = { selected = i; picker.launch("image/*") }) { Text("Zgjidh foto") }
                            if (d.photo.isNotEmpty()) TextButton(enabled = selected == -1, onClick = { changePhoto(i,null) }) { Text("Hiq foton") }
                            if (!fresh && state.cart[i] > 0) Text("Hiqe produktin nga shporta para ndryshimit.")
                            val unique = dishes.indices.none { it != i && dishes[it].name.equals(name.trim(),true) }
                            if (!unique) Text("Ky emër ekziston.")
                            Button(enabled = unique && name.isNotBlank() && group.isNotBlank() && cents in 1..999999 && (fresh || state.cart[i] == 0), onClick = {
                                val category = categories.firstOrNull { it.equals(group.trim(),true) } ?: group.trim()
                                if (fresh && state.menu.size < 100) {
                                    val product = Dish(name.trim(),detail.trim(),cents,category = category)
                                    if (save(state.copy(menu = state.menu + product,cart = state.cart + 0))) {
                                        name = ""; detail = ""; price = ""; filter = ""; query = ""
                                        status = "Produkti u shtua."
                                    }
                                } else if (!fresh) {
                                    val updated = state.menu.toMutableList()
                                    updated[i] = updated[i].copy(name = name.trim(), detail = detail.trim(), cents = cents, category = category)
                                    if (save(state.copy(menu = updated))) status = "Menuja u ruajt."
                                }
                            }) { Text(if (fresh) "Shto produkt" else "Ruaj produktin") }
                        }
                    }
                }
            } else if (page == 0 || page == 1) {
                if (page == 0) item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Surface(color = MaterialTheme.colorScheme.primary,shape = RoundedCornerShape(24.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(20.dp)) {
                                Text("NË SHPORTË  ·  " + state.cart.sum() + " ARTIKUJ", style = MaterialTheme.typography.labelLarge)
                                Text(money(total), style = MaterialTheme.typography.headlineLarge)
                                if (total > 0) FilledTonalButton(onClick = { page = 1 }) { Text("Shiko porosinë") }
                            }
                        }
                        OutlinedTextField(query,{ if (it.length <= 80) query = it },modifier = Modifier.fillMaxWidth(),singleLine = true,label = { Text("Kërko në menu") })
                        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            (listOf("") + categories).forEach { group ->
                                FilterChip(selected = group == activeGroup,onClick = { filter = group }, label = { Text(group.ifEmpty { "Të gjitha" }) })
                            }
                        }
                    }
                }
                val visible = dishes.indices.filter { i ->
                    val d = dishes[i]
                    if (page == 1) state.cart[i] > 0 else
                        (activeGroup.isEmpty() || d.category == activeGroup) && (d.name + " " + d.detail + " " + d.category).contains(query.trim(),true)
                }
                if (page == 0 && visible.isEmpty()) item {
                    TextButton(onClick = { filter = ""; query = "" }) { Text("Nuk ka rezultate · Pastro filtrat") }
                }
                items(visible, key = { "meal-" + it }) { i ->
                    val d = dishes[i]
                    ElevatedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(18.dp),verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (page == 0) {
                                DishImage(d)
                                Text(d.category.uppercase(Locale.ROOT),color = MaterialTheme.colorScheme.primary,style = MaterialTheme.typography.labelLarge)
                            }
                            Text(d.name, style = MaterialTheme.typography.titleLarge)
                            Text(if (page == 0) d.detail else "Sasia: " + state.cart[i])
                            Text(money(d.cents * if (page == 0) 1 else state.cart[i]),style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (state.cart[i] > 0) OutlinedButton(enabled = loaded.isSuccess,onClick = { change(i,-1) }) { Text("Hiq") }
                                Button(enabled = loaded.isSuccess && state.cart[i] < 99,onClick = { change(i,1) }) { Text(if (state.cart[i] == 0) "Shto" else "Shto · " + state.cart[i]) }
                            }
                        }
                    }
                }
            }
            if (page == 1) item {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (total == 0L) Text("Porosia është bosh.")
                    Text("Totali: " + money(total),style = MaterialTheme.typography.titleLarge)
                    Button(enabled = loaded.isSuccess && total > 0, onClick = {
                        if (save(state.checkout())) { page = 2; status = "Porosia u ruajt." }
                    }) { Text("Konfirmo porosinë") }
                }
            }
            if (page == 3) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Vetëm në këtë pajisje · 90 minuta për tavolinë · 2, 4 ose 6 vende")
                        OutlinedTextField(value = guest, onValueChange = { if (it.length <= 60) guest = it },
                            singleLine = true, label = { Text("Emri i klientit") })
                        OutlinedTextField(value = party, onValueChange = { if (it.isEmpty() || (it.length == 1 && it[0] in '1'..'6')) party = it },
                            singleLine = true, label = { Text("Persona (1–6)") })
                        OutlinedButton(onClick = {
                            val cal = Calendar.getInstance()
                            if (start > 0) cal.timeInMillis = start
                            android.app.DatePickerDialog(context, { _, y, m, d ->
                                android.app.TimePickerDialog(context, { _, hour, minute ->
                                    cal.clear()
                                    cal.set(y,m,d,hour,minute)
                                    start = cal.timeInMillis
                                }, cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), true).show()
                            }, cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH)).apply {
                                datePicker.minDate = System.currentTimeMillis()
                            }.show()
                        }) { Text(if (start == 0L) "Zgjidh datën dhe orën" else format.format(java.util.Date(start))) }
                        Button(enabled = loaded.isSuccess, onClick = {
                            val now = System.currentTimeMillis()
                            val count = party.toIntOrNull() ?: 0
                            val active = state.bookings.filter { it.start + durationMs > now }
                            val table = capacities.firstOrNull { seats ->
                                count <= seats && active.none { it.table == seats && kotlin.math.abs(it.start - start) < durationMs }
                            }
                            if (guest.isBlank() || count !in 1..6 || start <= now) {
                                status = "Kontrollo emrin, orarin e ardhshëm dhe numrin e personave."
                            } else if (table == null || active.size >= 100) {
                                status = "Nuk ka vend për këtë rezervim."
                            } else if (save(state.copy(bookings = (active + Booking(guest.trim(), count, start, table)).sortedBy { it.start }))) {
                                guest = ""; party = "2"; start = 0L
                                status = "U rezervua tavolina me " + table + " vende."
                            }
                        }) { Text("Rezervo tavolinë") }
                    }
                }
                val upcoming = state.bookings.filter { it.start + durationMs > System.currentTimeMillis() }
                if (upcoming.isEmpty()) item { Text("Nuk ka rezervime aktive.") }
                items(upcoming) { b ->
                    ElevatedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp)) {
                            Text(b.guest, style = MaterialTheme.typography.titleLarge)
                            Text(format.format(java.util.Date(b.start)) + " · Persona: " + b.party + " · Tavolina me " + b.table + " vende")
                            TextButton(onClick = {
                                if (save(state.copy(bookings = state.bookings - b))) status = "Rezervimi u anulua."
                            }) { Text("Anulo") }
                        }
                    }
                }
            }
            if (page == 2) {
                if (state.history.isEmpty()) item { Text("Ende nuk ka porosi të konfirmuara.") }
                items(state.history.asReversed()) { receipt ->
                    ElevatedCard(Modifier.fillMaxWidth()) { Text(receipt,Modifier.padding(18.dp)) }
                }
            }
        }
    }
}
`;
}
