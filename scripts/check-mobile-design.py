from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright
import datetime
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
p=browser.new_page(viewport={'width':390,'height':845})
p.set_default_timeout(5000)
errors=[]
p.on('pageerror',lambda e: errors.append(str(e)))
def shot(i):p.screenshot(path='design-shots/web'+str(i)+'.png')
def load(i):
 p.goto(Path('design-shots/view'+str(i)+'/index.html').resolve().as_uri())
 p.wait_for_selector('.dashboard')
 assert not errors,errors
def click(sel):p.locator(sel).first.click()
def add(code,name,i):
 click('.dashboard .primary')
 f=p.locator('form').nth(3)
 for n,v in enumerate([code,name]+(['8'] if i==4 else [])+['45.00']):f.locator('input').nth(n).fill(v)
 f.locator('button[type=submit]').click()
 p.evaluate("window.scrollTo(0,0)")
for i in range(5):
 load(i)
 shot(str(i)+'empty')
 add("101",["Dhomë dyshe","Makarona me pesto","Dr. Era Dema","Diagnostikim","Kafe"][i],i)
 add("102",["Suitë familjare","Sallatë e freskët","Dr. Ardi Kola","Mirëmbajtje","Çaj"][i],i)
 if i in (0,4):
  click('.xs-trigger')
  assert p.locator('dialog').is_visible()
  click('nav button:nth-child(2)')
  assert not p.locator('dialog').is_visible()
  click('.xs-trigger')
  click('nav button:nth-child(4)')
 else:assert p.locator("nav").evaluate("el=>getComputedStyle(el).position") == ('fixed' if i==3 else 'sticky')
 if i in (0,2):
  p.evaluate("""i=>{
   const day=document.querySelector('.day[aria-pressed=true]').getAttribute('aria-label')
   const checkout=new Date(Date.parse(day)+4*86400000).toISOString().slice(0,10)
   const record=['F12','Test','Ada','102',day,...(i===0?[checkout]:['11:00','11:30']),day]
   const values=[record,['F12',i===0?'120.00':'30.00',day],['Test',i===0?'45.00':'11.25',day]]
   values.forEach((v,n)=>localStorage.setItem('test'+i+':'+document.querySelectorAll('section[data-section]')[n].dataset.section,JSON.stringify([v])))
  }""",i)
  p.reload()
  assert ('180.00' if i==0 else '45.00') in p.locator('.xs-chart').inner_text()
  assert ('120.00' if i==0 else '30.00') in p.locator('.xs-chart').inner_text()
  assert p.locator('.xs-fill').first.evaluate('el=>el.style.width')=='100%'
  assert p.locator('.xs-fill').last.evaluate('el=>el.style.width')=='25%'
 if i in (0,3):assert p.locator('.xs-columns').is_visible()
 if i in (1,4):assert p.locator('.xs-catalog').bounding_box()['y'] < p.locator('.metrics').bounding_box()['y']
 p.evaluate("""async()=>{const l=document.querySelector("link");await new Promise(r=>{l.onload=r;l.href="v1.css"})}""")
 assert p.locator(".tile").count()==2
 p.reload()
 p.wait_for_selector('.tile')
 assert p.locator('nav button[aria-pressed=true]').evaluate('el=>getComputedStyle(el).boxShadow')!='none'
 shot(i)
 print(i,p.locator('.tile').count(),errors)
 assert p.locator('.tile').count()==2, p.locator('output').all_text_contents()
 for width in [320,390,768]:
  p.set_viewport_size(dict(width=width,height=845))
  assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),(i,width)
 p.set_viewport_size(dict(width=390,height=845))
 if i in (0,2):
  click('[aria-label="Java tjetër"]')
  day=p.locator('.day[aria-pressed=true]').get_attribute('aria-label')
 p.locator('.tile').filter(has_text='101' if i in (0,2,4) else ('Makarona' if i==1 else 'Diagnostikim')).click()
 f=p.locator('form').first
 assert f.locator('select').input_value()=='101',f.locator('select').input_value()
 if i in (0,2):
  assert f.locator('input[type=date]').first.input_value()==day
 if i==4:
  for _ in range(7):p.locator('.basket button').last.click()
  assert p.locator('.basket button').last.is_disabled()
  assert '360' in p.locator('.basket').inner_text()
 if i in (1,3):
  p.evaluate("""i=>{
   const id=document.querySelector('section[data-section]').dataset.section;
   localStorage.setItem('test'+i+':'+id,JSON.stringify([['A1','Test','Ada','101','2',i===1?'12':'AA123','2026-01-02']]))
  }""",i)
  p.reload()
  click('.ticket .primary')
  p.reload()
  assert p.locator('.ticket .pill').inner_text()==('Në përgatitje' if i==1 else 'Në punë')
  shot(i)
  click('.ticket .quiet')
 assert not errors,errors
browser.close()
pw.stop()
