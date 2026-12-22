import {styleBusiness} from "./android-design.js";
import {dynamicScreen} from "./android-dynamic-screen.js";
import {isBusinessList} from "./android-business-modules.js";
import {businessScreen} from "./android-business-screen.js";
import { taskPages } from "./task-pages.js";
import { restaurantScreen } from "./restaurant-app.js";
import { generateAndroidUI } from "./android-ui-generator.js";
import { generateAndroidTasks } from "./android-task-generator.js";

// Separate opt-in generator preserves the existing in-memory template.
export function generatePersistentAndroidTasks(input, options = {}) {
  if (typeof options.profile==="string" && options.profile.startsWith("forms_v1:")) {
    if(options.navigation!=="bottom_bar" || (options.minSdk??26)<26)throw Error("Invalid forms target");
    const files=generateAndroidUI(input,options);
    files[2].content=dynamicScreen(input.applicationId,options.profile);
    if(options.design)styleBusiness(files,options.design);
    return files;
  }
  if (typeof options.profile === "string" && options.profile.includes("+")) {
    const modules = options.profile.split("+");
    if (!isBusinessList(modules) || options.navigation !== "bottom_bar" || (options.minSdk ?? 26) < 26) throw Error("Invalid module combination");
    const files = generateAndroidUI(input,options);
    const pkg = input.applicationId;
    const root = "app/src/main/java/"+pkg.replaceAll(".","/");
    const labels = {hotel_bookings:"Dhoma",shop_inventory:"Inventar",gym_memberships:"Abonime",salon_appointments:"Takime",garage_orders:"Servis"};
    for (const id of modules) {
      files.push({path:root+"/"+id+"/ui/AppScreen.kt",content:businessScreen(pkg+"."+id,id)});
    }
    const imports = modules.map((id,i)=>"import "+pkg+"."+id+".ui.AppScreen as Module"+i).join("\n");
    files[2].content = `package ${pkg}.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
${imports}

@Composable
fun AppScreen() {
    var selected by rememberSaveable { mutableStateOf(0) }
    val holder = rememberSaveableStateHolder()
    val pages = listOf(${modules.map(id=>JSON.stringify(labels[id])).join(", ")})
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal=16.dp),
            horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            pages.forEachIndexed { index,title ->
                FilterChip(selected=selected==index,onClick={selected=index},label={Text(title)})
            }
        }
        Box(Modifier.weight(1f)) {
            holder.SaveableStateProvider(selected) {
                when(selected) {
${modules.map((id,i)=>"                    "+i+" -> Module"+i+"()").join("\n")}
                    else -> Module0()
                }
            }
        }
    }
}
`;
    return files;
  }
  if (["hotel_bookings","shop_inventory","gym_memberships","salon_appointments","garage_orders"].includes(options.profile)) {
    if (options.navigation !== "bottom_bar" || (options.minSdk ?? 26) < 26) throw Error("Business profile requires bottom navigation and SDK 26");
    const files = generateAndroidUI(input, options);
    files[2].content = businessScreen(input.applicationId,options.profile);
    return files;
  }
  if (options.profile === "restaurant_orders") {
    if (options.navigation !== "bottom_bar") throw new Error("Restaurant requires bottom navigation");
    const files = generateAndroidUI(input, options);
    files[2].content = restaurantScreen(input.applicationId);
    return files;
  }
  const multiPage = options.navigation === "bottom_bar";
  const files = generateAndroidTasks(input, multiPage ? {...options, navigation:"single_screen"} : options);
  const pkg = input.applicationId;
  const root = "app/src/main/java/" + pkg.replaceAll(".", "/");
  files.push({path:root+"/data/TaskStore.kt",content:`package ${pkg}.data

import android.content.Context
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class TaskStore(context: Context) {
    private val file = AtomicFile(File(context.filesDir, "tasks.json"))

    fun load(): List<Task> {
        if (!file.baseFile.exists() && !File(file.baseFile.path + ".bak").exists()) return emptyList()
        val bytes = file.openRead().use { it.readNBytes(2000001) }
        require(bytes.size <= 2000000)
        val array = JSONArray(bytes.toString(Charsets.UTF_8))
        require(array.length() <= 1000)
        val tasks = (0 until array.length()).map { index ->
            val item = array.getJSONObject(index)
            Task(item.getLong("id"), item.getString("title"), item.getBoolean("done"))
        }
        require(tasks.all { it.id in 1 until Long.MAX_VALUE && it.title.isNotBlank() && it.title.length <= 200 })
        require(tasks.map { it.id }.distinct().size == tasks.size)
        return tasks
    }

    fun save(tasks: List<Task>) {
        val array = JSONArray()
        tasks.forEach { task ->
            array.put(JSONObject().put("id", task.id).put("title", task.title).put("done", task.done))
        }
        val bytes = array.toString().toByteArray(Charsets.UTF_8)
        require(bytes.size <= 2000000)
        val stream = file.startWrite()
        try {
            stream.write(bytes)
            file.finishWrite(stream)
        } catch (error: Exception) {
            file.failWrite(stream)
            throw error
        }
    }
}
`.replace("it.readNBytes(2000001)", "it.readBytesBounded()") + `
private fun java.io.InputStream.readBytesBounded(): ByteArray {
    val output = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (true) {
        val count = read(buffer)
        if (count == -1) break
        require(output.size() + count <= 2000000)
        output.write(buffer, 0, count)
    }
    return output.toByteArray()
}
`});
  if (multiPage) {
    files[2].content = taskPages(pkg);
    return files;
  }
  let screen = files[2].content;
  const replace = (from,to) => {
    if (!screen.includes(from)) throw new Error("Task template contract changed");
    screen = screen.replace(from,to);
  };
  replace("import "+pkg+".data.Task", "import "+pkg+".data.Task\nimport "+pkg+".data.TaskStore\nimport androidx.compose.ui.platform.LocalContext");
  replace("var tasks by remember { mutableStateOf(emptyList<Task>()) }\n    var nextId by remember { mutableStateOf(1L) }", `val context = LocalContext.current
    val store = remember(context) { TaskStore(context.applicationContext) }
    val loaded = remember(store) { runCatching { store.load() } }
    var tasks by remember(store) { mutableStateOf(loaded.getOrDefault(emptyList())) }
    var storageError by remember(store) { mutableStateOf(if (loaded.isFailure) "Unable to read saved tasks" else "") }
    fun persist(updated: List<Task>): Boolean {
        if (loaded.isFailure) return false
        return try {
            store.save(updated)
            tasks = updated
            storageError = ""
            true
        } catch (error: Exception) {
            storageError = "Unable to save tasks"
            false
        }
    }`);
  replace('Text("Tasks", style = MaterialTheme.typography.headlineMedium)', 'Text("Tasks", style = MaterialTheme.typography.headlineMedium)\n            if (storageError.isNotEmpty()) Text(storageError, color = MaterialTheme.colorScheme.error)');
  replace('if (id == null) { tasks = tasks + Task(nextId++, title.trim()) }\n                    else { tasks = tasks.map { if (it.id == id) it.copy(title = title.trim()) else it } }\n                    title = ""; editing = null', `val nextId = (tasks.maxOfOrNull { it.id } ?: 0L) + 1L
                    val updated = if (id == null) {
                        if (nextId == Long.MAX_VALUE) return@Button
                        tasks + Task(nextId, title.trim())
                    } else tasks.map { if (it.id == id) it.copy(title = title.trim()) else it }
                    if (persist(updated)) { title = ""; editing = null }`);
  replace("tasks = tasks.map { if (it.id == task.id) it.copy(done = checked) else it }","persist(tasks.map { if (it.id == task.id) it.copy(done = checked) else it })");
  replace("tasks = tasks.filterNot { it.id == task.id }\n                                    if (editing == task.id)","if (persist(tasks.filterNot { it.id == task.id }) && editing == task.id)");
  files[2].content = screen;
  return files;
}
