import shutil,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which("google-chrome"),args=["--no-sandbox"])
 p=browser.new_page(viewport={"width":390,"height":845})
 p.set_default_timeout(4000)
 errors=[]
 p.on("pageerror",lambda e: errors.append(str(e)))
 def load(name):
  p.goto(Path("linked-out/"+name+"/index.html").resolve().as_uri())
  assert not errors,errors
 def tab(n):p.locator("nav button").nth(n).click()
 def add(n,values,expected="U ruajt."):
  tab(n)
  f=p.locator("form").nth(n)
  for i,v in enumerate(values):
   field=f.locator("input[name],select").nth(i)
   if field.evaluate("e=>e.tagName")=="SELECT":field.select_option(v)
   else:field.fill(v)
  f.locator("[type=submit]").click()
  text=p.locator("output").nth(n).inner_text()
  assert expected in text,(text,errors)
 def shot(name):
  for width in [320,390]:
   p.set_viewport_size({"width":width,"height":845})
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  p.evaluate("scrollTo(0,0)")
  p.screenshot(path="linked-out/"+name+".png")
 load("site")
 day=datetime.date.today().isoformat()
 add(0,["P1","Ardi","15"])
 add(0,["p1","Bora","10"],"Kodi ekziston")
 add(1,["A1","Vila 2"])
 add(2,["A1","Çimento","10","6.25",day])
 add(3,["P1","A1","8",day])
 add(3,["P1","A1","17",day],"24 orë")
 add(4,["P1","50",day])
 p.reload()
 p.locator("summary").click()
 stats=p.locator("aside").inner_text()
 for v in ["120.00","70.00","62.50","182.50","50.00","8.00"]:assert v in stats,(stats,errors)
 shot("Kantieri")
 p.get_by_label("Muaji tjetër").click()
 assert '182.50' not in p.locator("aside").inner_text()
 p.get_by_label("Muaji i kaluar").click()
 assert '182.50' in p.locator("aside").inner_text()
 p.locator("li:visible button").last.click()
 p.get_by_text("Konfirmo fshirjen").click()
 assert "përdoret" in p.locator("output").first.inner_text()
 load("farm")
 add(0,["A1","Fusha jugore"])
 add(1,["A1","Grurë",day])
 load("extended")
 add(2,["A1","400",day])
 tab(1)
 assert "Grurë" in p.locator("ul").nth(1).inner_text()
 shot("Ferma")
 assert not errors,errors
 browser.close()
