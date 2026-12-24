// Device-local navigation metadata. Context is only an exact accepted block
// reference, bound to the owner's saved project revision; no prompt history.
export function projectPreferences(storage, owner) {
  const key = 'xsus.web.projects.v2.' + owner;
  function read() {
    try { return JSON.parse(storage.getItem(key)) || {}; }
    catch { return {}; }
  }
  function write(value){try{storage.setItem(key,JSON.stringify(value))}catch{/* Server projects still work. */}}
  return {
    read,
    remember(id, details) {
      const previous = read();
      const projects = {...previous.projects, [id]: details};
      write({active:id,projects,...(previous.focuses?{focuses:previous.focuses}:{})});
    },
    rememberFocus(id,revision,focus){
      const previous=read(),focuses={...previous.focuses};delete focuses[id];
      if(focus&&Number.isSafeInteger(revision)&&revision>0)focuses[id]={revision,focus:{kind:focus.kind,path:focus.path,name:focus.name}};
      write({...previous,focuses:Object.fromEntries(Object.entries(focuses).slice(-20))});
    },
    focusFor(id,revision){
      const row=read().focuses?.[id];return row?.revision===revision?row.focus:null;
    }
  };
}
