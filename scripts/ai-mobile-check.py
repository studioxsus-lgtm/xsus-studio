"""Local-only responsive UI checks using synthetic conversations."""
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 for w in [320,360,390,430,768,980,1100,1440]:
  p=b.new_page(viewport={"width":w,"height":round(w*1.9) if w<1050 else 850},is_mobile=True,has_touch=True)
  p.route("**/*",lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:8112/') and not any(x in r.request.url for x in ['app.js','xsus-auth-ui']) else r.abort())
  p.goto('http://127.0.0.1:8112/ai.html')
  p.evaluate(r"""async()=>{const {createChatController}=await import('/assets/js/xsus-ai/chat.js')
  const el=s=>document.querySelector('.xsus-'+s)
  document.documentElement.lang='sq'
  const c=createChatController({messagesContainer:el('conversation-messages'),input:el('chat-input'),sendButton:el('send-button'),conversationContainer:el('conversation'),welcomeContainer:el('ai-welcome'),historyContainer:el('sidebar-history')})
  const id=crypto.randomUUID(),createdAt=new Date().toISOString(),q='Cili është dallimi mes APK dhe AAB?'
  const row={id,createdAt,updatedAt:createdAt,title:'New conversation'}
  c.hydrateHistory({conversations:[row,{...row,id:crypto.randomUUID(),title:'Titull personal'},{...row,id:crypto.randomUUID()}],messagesByConversation:{[id]:[q,'Për instalim në pajisje përdoret APK. Për publikim në Google Play përdoret AAB, nga i cili Play krijon APK sipas pajisjes.\n\nAAB nuk instalohet drejtpërdrejt në telefon. Për një provë lokale zgjidh një APK të nënshkruar.\nBurimi · https://developer.android.com/guide/components/fundamentals'].map((content,i)=>({id:crypto.randomUUID(),conversationId:id,createdAt:new Date(Date.now()+i*1000).toISOString(),role:i?'assistant':'user',content}))}})
  }""")
  assert p.locator('.xsus-sidebar-history button').all_text_contents()==['Cili është dallimi mes APK dhe AAB?', 'Titull personal','Bisedë e re']
  assert p.locator('.xsus-source-link').get_attribute('href')=='https://developer.android.com/guide/components/fundamentals'
  p.emulate_media(reduced_motion='reduce')
  metrics=p.evaluate("""()=> {
    const rect=s=>document.querySelector(s).getBoundingClientRect()
    const size=s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize)
    return {width:document.documentElement.scrollWidth, sidebar:rect('.xsus-ai-sidebar').right,
      message:size('.xsus-chat-bubble'),input:size('.xsus-chat-input'),
      send:rect('.xsus-send-button').right, link:rect('.xsus-source-link').right}
  }""")
  print(w,metrics)
  assert metrics['width']<=w and 0<metrics['send']<=w and 0<metrics['link']<=w
  if w<=1050:
   assert metrics['sidebar']<=0 and min(metrics['message'],metrics['input'])>=16
  else:
   assert metrics['sidebar']>0
  p.close()
 b.close()
