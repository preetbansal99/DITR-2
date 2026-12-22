"""Optional verification: pip install playwright; playwright install chromium; python qa/browser_check.py. CHROMIUM_BIN can specify an installed binary."""
from __future__ import annotations
import os,json,sys,threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];dist=root/'dist'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=dist));threading.Thread(target=server.serve_forever,daemon=True).start();base='http://127.0.0.1:'+str(server.server_port)
data=json.loads((root/'source/ditr-content.json').read_text());registry=json.loads((dist/'courses.json').read_text());pagePaths=['/'+str(a.parent.relative_to(dist)).strip('/')+'/' for a in dist.rglob('index.html')];pages=sorted(set('/' if p=='/./' else p for p in pagePaths))
aliases=json.loads((dist/'course-aliases.json').read_text());results=[];faults=[];errors=[]
def check(name,test,why=''):
 results.append({'check':name,'pass':bool(test)}); 
 if not test:faults.append(name+' '+str(why))
try:
 with sync_playwright() as p:
  launch={'args':['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--disable-gpu']};exe=os.getenv('CHROMIUM_BIN')
  if exe:launch['executable_path']=exe
  b=p.chromium.launch(**launch);context=b.new_context(viewport={'width':1440,'height':900});pg=context.new_page()
  pg.on('pageerror',lambda e: errors.append(str(e)));pg.on('response',lambda r: errors.append(f'{r.status} {r.url}') if r.status>=400 else None);pg.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
  pg.goto(base);pg.wait_for_timeout(2700);pg.screenshot(path=str(root/'qa/desktop-home.jpg'),type='jpeg',quality=84)
  h=pg.locator('h1');check('Hero renders and local fonts load',h.is_visible() and pg.evaluate("document.fonts.check('16px Jost') && document.fonts.check('16px Inter')"))
  pg.get_by_role('button',name='Menu',exact=True).click();check('Menu includes student learning alongside original destinations',pg.locator('#menu nav a:visible').count()==8 and pg.locator('#menu nav a[href="/learn/"]').is_visible());pg.keyboard.press('Escape');check('Menu Escape returns focus',pg.locator('.menu-button').evaluate('e=>e===document.activeElement'))
  check('Hero has no floating field-guide card',pg.locator('.hero-tile,[data-tour-open],#tour').count()==0)
  pg.locator('[data-slide="1"]').click();pg.wait_for_timeout(800);check('Gallery next moves cards',pg.locator('.gallery').evaluate('e=>e.scrollLeft>20'));pg.locator('[data-slide="-1"]').click()
  pg.get_by_role('tab',name='For families').click();pg.get_by_role('button',name='Next perspective').click();check('Audience + next selects proper text',pg.locator('#panel-family').is_visible() and 'intake' in pg.locator('#panel-family').inner_text());pg.keyboard.press('Tab')
  pg.locator('.faq summary').first.click();check('FAQ expands',pg.locator('.faq details[open]').count()==1)
  pg.locator('.night .facts').scroll_into_view_if_needed();pg.wait_for_timeout(1000);check('Observed counters settle to factual values',pg.locator('.night .facts strong').all_inner_texts()==[str(len(registry)),str(len(data['categories'])),str(len(data['journal'])+len(json.loads((root/'source/journal-latest.json').read_text())))])
  pg.goto(base+'/admissions/?field=nursing');check('Incoming field links preselect correctly',pg.locator('[name=area]').input_value()=='Nursing')
  pg.locator('[name=role]').select_option('Parent or guardian');pg.locator('[name=note]').fill('Which documents should I bring?');pg.locator('[data-checklist]').click();check('Private checklist shows user input locally',pg.locator('.draft-output').is_visible() and 'Which documents' in pg.locator('.draft-output').inner_text())
  check('Generated admissions checklist only points to this site',pg.locator('.draft-output a').get_attribute('href')=='/contact/#section-1');pg.locator('.draft-output a').click();check('Checklist opens on-site contacts',pg.url==base+'/contact/#section-1')
  pg.goto(base+'/programs/');q=pg.locator('[data-search-input]');
  local_routes=pg.locator('.rows a').evaluate_all("a=>a.map(l=>new URL(l.href).pathname)")
  check('Every indexed course has one distinct clickable entry',len(registry)==len(local_routes)==len(set(local_routes)) and set(local_routes)=={r['path'] for r in registry})
  check('Original official wordmark decodes in the header and footer',pg.locator('.logo img').count()==2 and pg.locator('.logo img').evaluate_all("images=>images.every(i=>i.complete && i.naturalWidth===676 && i.naturalHeight===209 && i.getBoundingClientRect().width>80)"))
  q.fill('DMLT');check('DMLT abbreviation finds its course',pg.locator('.rows a:visible').count()>0 and any('diploma-in-medical-lab-technology' in href for href in pg.locator('.rows a:visible').evaluate_all('a=>a.map(x=>x.href)')))
  q.fill('medical lab');check('Course finder filters by text',0<pg.locator('.rows a:visible').count()<len(registry))
  q.fill('');pg.locator('[data-field]').select_option('nursing');check('Course finder filters by discipline',pg.locator('.rows a:visible').count()==sum(r['field']=='Nursing' for r in registry));q.fill('no match xyzzz');check('Clear empty state',pg.locator('.rows a:visible').count()==0 and 'no matches' in pg.locator('[data-match]').inner_text().lower())
  pg.goto(base+'/programs/paramedical/diploma-in-medical-lab-technology/');check('Real DMLT curriculum periods available',pg.locator('#section-2 .faq details').count()==3);pg.locator('.faq summary').first.click();check('Curriculum expands to real source topics','Basic Anatomy' in pg.locator('.faq details[open]').inner_text())
  pg.goto(base+'/journal/');pg.get_by_role('button',name='Technology',exact=True).click();check('Journal category filters articles',0<pg.locator('.article-card:visible').count()<30);pg.locator('.article-card:visible').first.click();check('Article has related links',pg.locator('.rows a').count()==3);check('Article direct route loads','/journal/' in pg.url)
  branch=next(x for x in registry if x['entryType']=='second-year specialization')
  pg.goto(base+branch['parentPath']);pg.locator(f'a[href="{branch["path"]}"]').first.click();check('Visitors can open a named specialisation from its parent course',pg.url.endswith(branch['path']))
  pg.locator('.faq summary').first.click();check('Specialisation has eight documented second-year subjects',pg.locator('.faq details[open] li').count()==8)
  pg.goto(base+'/mba/');pg.wait_for_url('**/programs/distance-courses/master-of-business-administration/');check('Historical MBA URL resolves to its course',pg.locator('h1').is_visible())
  pg.goto(base+'/programs/nursing/gnm-general-nursing-and-midwifery/');check('Conflicting historical GNM duration is flagged',pg.locator('.source-note').count()>0 and any('3½' in t for t in pg.locator('.source-note').all_inner_texts()))
  pg.goto(base+'/programs/pharmacy/d-pharma/');check('Official D.Pharm artwork renders',pg.locator('.source-art img').evaluate("e=>{e.loading='eager';return e.getAttribute('src')==='/assets/official-journal-dpharm-affordable-fees.webp'}"));pg.locator('.source-art img').scroll_into_view_if_needed();pg.wait_for_function("document.querySelector('.source-art img').naturalWidth>0")
  pg.goto(base+'/contact/');published=json.loads((root/'source/institution-live.json').read_text())['contact'];contact_block=pg.locator('.institute-grid')
  map_config=json.loads((root/'source/contact-map.json').read_text());directions_url=map_config['directionsUrl'];map_url=map_config['embedUrl']
  check('Office channels are readable and the sole Visit link opens the DITR Google destination',all(i['display'] in contact_block.inner_text() for i in published['phones']) and all(i['email'] in contact_block.inner_text() for i in published['emails']) and contact_block.locator('a').count()==1 and contact_block.locator('[data-google-directions]').get_attribute('href')==directions_url)
  check('Directions actions are Google Maps links; no copy control',pg.get_by_role('link',name='Get directions',exact=True).count()==2 and pg.locator('[data-copy-address],.address-status').count()==0)
  # Intercept the single user-activated handoff to verify its exact destination without contacting a live map provider.
  context.route(directions_url,lambda route:route.fulfill(status=200,content_type='text/html',body='<title>Maps handoff test</title>'))
  with pg.expect_popup() as pop:contact_block.locator('[data-google-directions]').click()
  handoff=pop.value;handoff.wait_for_load_state('domcontentloaded');check('Click hands off to the verified Google Maps place',handoff.url==directions_url);handoff.close();context.unroute(directions_url)
  pg.locator('footer a[href="/contact/#directions"]').click();check('Location footer opens the local map and landmarks',pg.url.endswith('/contact/#directions') and 'Pillar 13' in pg.locator('#directions').inner_text())
  contact_map=pg.locator('#directions iframe[data-institute-map]')
  check('Contact map uses the original Google embed without navigating away',contact_map.count()==1 and contact_map.get_attribute('src')==map_url and contact_map.get_attribute('sandbox')=='allow-scripts allow-same-origin' and pg.url.endswith('/contact/#directions') and pg.locator('#visit-address').is_visible())
  pg.goto(base+'/method/');check('Published facilities are listed conditionally',pg.locator('#section-3 .facility-list li').count()==7)
  pg.goto(base+'/legal/privacy-policy/');pg.get_by_role('link',name='Terms of use',exact=True).click();check('Legal document switch works',pg.url.endswith('/legal/terms-of-service/'))
  bad=[];staticfails=[]
  for route in pages:
   resp=pg.goto(base+route,wait_until='domcontentloaded'); 
   if route in aliases:
    pg.wait_for_url('**'+aliases[route],wait_until='domcontentloaded');pg.locator('h1').wait_for(state='visible')
   if route in ('/privacy-policy/','/terms-of-service/'):
    pg.wait_for_url('**/legal'+route,wait_until='domcontentloaded');pg.locator('h1').wait_for(state='visible')
   if resp.status!=200 or pg.locator('h1').count()!=1:staticfails.append(route)
   if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"):bad.append(route)
  check('All '+str(len(pages))+' directory paths resolve with one heading',not staticfails,staticfails);check('No horizontal overflow on any route at 1440px',not bad,bad)
  for width,height in [(375,812),(390,844),(768,1024),(810,1080),(1024,768)]:
   pg.set_viewport_size({'width':width,'height':height});problems=[]
   for route in ['/','/programs/','/programs/nursing/','/method/','/faculty/','/admissions/','/journal/','/contact/','/legal/privacy-policy/','/journal/'+data['journal'][2]['slug']+'/','/programs/paramedical/diploma-in-medical-lab-technology/']:
    pg.goto(base+route); 
    if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"):problems.append(route)
   check('Representative route families fit '+str(width)+'px',not problems,problems)
  pg.set_viewport_size({'width':390,'height':844});pg.goto(base);pg.wait_for_timeout(2600);pg.screenshot(path=str(root/'qa/mobile-home.jpg'),type='jpeg',quality=85)
  pg.get_by_role('button',name='Menu',exact=True).click();pg.screenshot(path=str(root/'qa/mobile-menu.jpg'),type='jpeg',quality=82);pg.locator('#menu nav a[href="/programs/"]').click();check('Mobile menu navigates and dismisses',pg.url.endswith('/programs/') and not pg.locator('#menu').is_visible());pg.screenshot(path=str(root/'qa/mobile-programs.jpg'),type='jpeg',quality=82)
  pg.emulate_media(reduced_motion='reduce');pg.goto(base);check('Reduced motion disables animation',pg.locator('.hero-photo').evaluate("e=>getComputedStyle(e).animationName")== 'none');check('No browser console errors, page errors or 4xx resource responses',not errors,errors[:10]);b.close()
finally:server.shutdown()
report={'total':len(results),'passed':sum(r['pass'] for r in results),'routesChecked':len(pages),'results':results,'failures':faults,'errors':errors};(root/'qa/browser-results.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:report[k] for k in ('total','passed','routesChecked','failures','errors')}));sys.exit(bool(faults))
