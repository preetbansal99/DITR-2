"""DITR India: compile the public programme archive to independent static HTML pages."""
import json, html, re, shutil, unicodedata, hashlib
from urllib.parse import urlsplit, parse_qs
from pathlib import Path
from collections import Counter
from seo import Metadata, options, write_redirect_map, facts_panel, intent_panel
from learning_build import build_learning
ROOT=Path(__file__).resolve().parent.parent
args=options(ROOT/'dist')
SRC=ROOT/'source'; OUT=args.output_dir.resolve(); A=OUT/'assets'
if OUT==ROOT or OUT==SRC or SRC in OUT.parents or OUT in ROOT.parents:raise ValueError('Use a separate site output directory.')
A.mkdir(parents=True,exist_ok=True)
D=json.loads((SRC/'ditr-content.json').read_text()); institution=D['institution']; cats=D['categories']; courses=D['courses']; posts=D['journal']; esc=lambda s:html.escape(str(s),quote=True)
enrich=json.loads((SRC/'ditr-content-enriched.json').read_text())
for kind in ('courses','journal'):
 summaries={x['slug']:x['summary'] for x in enrich[kind]}
 for x in D[kind]:
  if x['slug'] in summaries:x['summary']=summaries[x['slug']]
academic=json.loads((SRC/'academic-live.json').read_text())
courses.extend(academic['newCourses'])
for entry in courses:
 change=academic['fieldUpdates'].get(entry['slug'],{})
 for field in ('summary','duration','eligibility','mode','credential','topics','entryOptions','sourceNote','knownMissing'):
  if change.get(field):entry[field]=change[field]
other_data=json.loads((SRC/'academic-distance-other-enrichment.json').read_text())
assert set(other_data['fieldUpdates']).issubset({x['slug'] for x in courses})
for entry in courses:
 extra=other_data['fieldUpdates'].get(entry['slug'])
 if not extra:continue
 assert extra['sourceUrl']==entry['sourceUrl']
 for field in ('summary','duration','eligibility','focusAreas','gaps','relatedSources','recordKind','provenance'):
  if extra.get(field):entry[field]=extra[field]
details={x['slug']:x for x in courses}
course_counts=Counter(x['categorySlug'] for x in courses)
for c in cats:c['courseRoutes']=course_counts[c['slug']]
latest_journal=json.loads((SRC/'journal-latest.json').read_text())
posts[:0]=[entry for entry in latest_journal if entry['slug'] not in {p['slug'] for p in posts}]

by_slug={c['slug']:c for c in courses}
assert len(by_slug)==len(courses), 'Duplicate course source slugs'
unknown=set(details)-set(by_slug)
assert not unknown, f'Unmatched verified course details: {unknown}'
# Supplemental research is separate from DITR's recorded course tables and current admission terms.
RESEARCH_FILES=['research-nursing-pharmacy.json','research-paramedical.json','research-distance.json','research-tech.json','research-vocational.json']
research={}
for filename in RESEARCH_FILES:
 file=SRC/filename
 if not file.exists():continue
 rows_from_file=json.loads(file.read_text())
 for slug, record in rows_from_file.items():
  assert slug in by_slug, f'Unknown research slug: {slug}'
  assert slug not in research, f'Duplicate research record: {slug}'
  assert isinstance(record.get('overview'),str) and record['overview'].strip(),f'Missing research overview: {slug}'
  assert record.get('sources'), f'Missing research provenance: {slug}'
  research[slug]=record
fee_research=json.loads((SRC/'research-fee-listings.json').read_text()) if (SRC/'research-fee-listings.json').exists() else {}
assert set(fee_research).issubset(by_slug)
institute_research=json.loads((SRC/'research-institution.json').read_text()) if (SRC/'research-institution.json').exists() else {'sections':[],'journal':{}}
inst=json.loads((SRC/'institution-live.json').read_text())
recovered_journal=json.loads((SRC/'journal-indexed.json').read_text())
journal_extra={item['slug']:item for item in recovered_journal['journal']}
for item in posts:
 facts=journal_extra.get(item['slug'])
 if facts:
  assert facts['sourceUrl']==item['sourceUrl'] and not item.get('summary')
  item['summary']=facts['summary']
# These private-preview manifests include only local assets approved for this presentation.
def screened_images(filename):
 source=SRC/filename
 if not source.is_file():return []
 items=json.loads(source.read_text())['items']
 for x in items:
  location=x.get('asset','')
  if '/' not in location:location='/assets/'+location
  x['asset']=location
  if not re.fullmatch(r'/assets/[A-Za-z0-9_.-]+',location):raise ValueError('Invalid local image path: '+str(location))
  if not (SRC/'media'/Path(location).name).is_file():raise FileNotFoundError(location)
  if not all(isinstance(x.get(k),str) and x[k].strip() for k in ('alt','caption','sourceUrl','sha256Original')) or not all(isinstance(x.get(k),int) and x[k]>0 for k in ('width','height')):raise ValueError('Missing screened image metadata: '+location)
 return items
brochures=screened_images('recovered-promotion.json')
approved_extra=screened_images('recovered-extra-promotion.json')
for row in approved_extra:
 original=urlsplit(row['sourceUrl'])
 if original.scheme!='https' or original.netloc not in {'ditrindia.com','www.ditrindia.com'} or not original.path.startswith('/wp-content/uploads/'):raise ValueError('Unexpected promotional image source')
 if row.get('categorySlug') and row['categorySlug'] not in {c['slug'] for c in cats}:raise ValueError('Unknown brochure field')
 if not re.fullmatch(r'[a-f0-9]{64}',row['sha256Original']):raise ValueError('Missing original hash')
 if row.get('sha256Asset') and hashlib.sha256((SRC/'media'/Path(row['asset']).name).read_bytes()).hexdigest()!=row['sha256Asset']:raise ValueError('Mismatched promotional image')
 if not any(row['asset']==x['asset'] or row['sha256Original']==x['sha256Original'] for x in brochures):brochures.append(row)
# Image promotion is explicit: unrevised banners must not return to this new photo gallery.
brochures=[m for m in brochures if m.get('aiRestyled') is True]
covers_list=screened_images('recovered-journal.json')
journal_covers={x['slug']:x for x in covers_list}
assert len(journal_covers)==len(covers_list) and set(journal_covers)<={p['slug'] for p in posts},'Invalid journal cover mapping'
for item in posts:
 cover=journal_covers.get(item['slug'])
 if cover and cover.get('articleUrl'):assert cover['articleUrl'].rstrip('/')==item['sourceUrl'].rstrip('/'),'Journal cover belongs to a different source article'
def original_img(m):
 return f'<img src="{esc(m["asset"])}" alt="{esc(m["alt"])}" width="{int(m["width"])}" height="{int(m["height"])}" loading="lazy" decoding="async">'
def cover_figure(m,feature=False):
 cls='original-art story-original' if feature else 'original-art card-original'
 caption=('AI-restyled editorial illustration.' if m.get('aiRestyled') is True else m['caption'])
 if feature:caption+=' Adapted from DITR’s published artwork; not a documentary image of institute facilities.' if m.get('aiRestyled') is True else ' Cover artwork, not a photograph of verified institute facilities.'
 return f'<figure class="{cls}" data-original-journal="{esc(m["slug"])}"><div class="original-image">{original_img(m)}</div><figcaption>{esc(caption)}</figcaption></figure>'
def brochure_figure(m,i,slide=False):
 cls='original-art brochure-art'+(' slide' if slide else '')
 return f'<figure class="{cls}" data-field-photo><a class="original-image brochure-full" href="{esc(m["asset"])}" aria-label="View full image: {esc(m["alt"])}">{original_img(m)}</a><figcaption><span class="brochure-sequence" aria-hidden="true">[{i:02d}]</span><span>{esc(m["caption"])}</span></figcaption></figure>'
def brochure_gallery():
 cards=''.join(brochure_figure(m,i,True) for i,m in enumerate(brochures,1))
 return '<div class="gallery-wrap brochure-gallery"><div class="gallery" tabindex="0" aria-label="DITR photo studies, scroll to see more">'+cards+'</div><div class="gallery-controls"><span>DITR photo studies</span><button type="button" data-slide="-1" aria-label="Previous photo study">←</button><button type="button" data-slide="1" aria-label="Next photo study">→</button></div></div>'
def field_brochure(category):
 matches=[m for m in brochures if m.get('categorySlug')==category['slug']]
 if not matches:return ''
 return '<aside class="category-brochure" aria-label="Photo study adapted from institute material"><div>'+small('Field notes')+'<h2>Inside this field.</h2><p>A photo study adapted from DITR’s published visuals.</p></div>'+brochure_figure(matches[0],1)+'</aside>'
def study_resources():
 channels=[('Pharmacy','Solution Pharmacy'),('Nursing','Jeevan Jyothi Foundation'),('Paramedical','Paramedical Coaching Wallah'),('DMLT / BMLT','MLT Education Point')]
 return '<ul class="facility-list">'+''.join(f'<li><strong>{esc(field)}</strong><p>{esc(name)}</p></li>' for field,name in channels)+'</ul>'
def dpharm_art():
 c=journal_covers.get('top-d-pharma-colleges-in-delhi-ncr-with-affordable-fees-2026-guide')
 if c:return '<figure class="source-art">'+original_img(c)+'<figcaption>AI-restyled pharmacy editorial illustration adapted from published DITR artwork.</figcaption></figure>'
 return pic('pharmacy','Illustrative pharmacy study environment')
def visit_map():
 config=SRC/'contact-map.json'
 if not config.exists():return ''
 url=json.loads(config.read_text())['embedUrl']
 parsed=urlsplit(url);q=parse_qs(parsed.query)
 canonical=parsed.scheme=='https' and parsed.netloc in ('www.google.com','maps.google.com') and ((parsed.path=='/maps/embed' and 'pb' in q) or (parsed.path.rstrip('/')=='/maps' and q.get('output')==['embed'] and bool(q.get('q'))))
 if not canonical:raise ValueError('Expected approved HTTPS Google Maps embed URL.')
 return f'<figure class="visit-map"><iframe data-institute-map title="Google Maps: Delhi Institute of Technology and Research, Nathu Colony" src="{esc(url)}" width="980" height="420" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin" allow="geolocation \'none\'; camera \'none\'; microphone \'none\'"></iframe><figcaption>Map by Google Maps. If the map does not load, use the address and landmarks above.</figcaption></figure>'
def maps_directions_link(primary=False):
 target=json.loads((SRC/'contact-map.json').read_text())['directionsUrl']
 return f'<a class="{("btn dark map-directions" if primary else "directions-link")}" data-google-directions href="{esc(target)}" target="_blank" rel="noopener noreferrer">Get directions <span aria-hidden="true">↗</span></a>'
def visit_directions():
 address="D-70, 100 ft. Main Road, School Block, Nathu Colony, near Railway Flyover Pillar 13, Mandoli, North East Delhi, Delhi 110093, India"
 return f'<section id="directions" class="section pale directions-panel" aria-labelledby="direction-title">{seclabel(2,"Visit the institute")}<div class="two-col"><div><h2 class="display reveal" id="direction-title">Visit DITR.</h2><p>Open Google Maps for a route to the institute.</p></div><div><address id="visit-address">{esc(address)}</address>{maps_directions_link(True)}<h3>By road or taxi</h3><p>Ask for D-70, School Block, near Railway Flyover Pillar 13. Guru Teg Bahadur Hospital is an area landmark, not the destination. Confirm the final approach and entrance with the institute before you travel.</p><a href="#section-1">Institute phone numbers ↑</a></div></div>{visit_map()}</section>'
def institute_sections():
 data=inst['contact']
 address=f'<div><h3>Visit</h3><address>{esc(data["address"])}</address>{maps_directions_link()}</div>'
 phone='<div><h3>Call</h3><ul>'+''.join(f'<li><span>{esc(item["display"])}</span><small>{esc(item["label"])}</small></li>' for item in data['phones'])+'</ul></div>'
 email='<div><h3>Email</h3><ul>'+''.join(f'<li><span>{esc(item["email"])}</span><small>{esc(item["label"])}</small></li>' for item in data['emails'])+'</ul></div>'
 return '<div class="institute-grid">'+address+phone+email+'</div>'
def institute_facilities():
 a=inst['facilities'];return '<ul class="facility-list">'+''.join('<li>'+esc(i)+'</li>' for i in a['items'])+'</ul>'
def admit_steps():
 a=inst['admissions'];return '<ol class="sequence admissions-steps">'+''.join(f'<li><small>0{i}</small>{esc(s)}</li>' for i,s in enumerate(a['steps'],1))+'</ol>'
def path(*v):return '/'+('/'.join(str(a).strip('/') for a in v)).strip('/')+'/' if v else '/'
def cate(c):return path('programs',c['slug'])
def course(c):return path('programs',c['categorySlug'],c['slug'])
def post(a):return path('journal',a['slug'])
IMG=['nursing','laboratory','pharmacy','distance','classroom']
def art(i): return IMG[i%len(IMG)]
def artcat(c):return art(next(i for i,k in enumerate(cats) if k['slug']==c))
def img(im,alt='',cl='',eager=False):return f'<img class="{cl}" src="/assets/{im}.webp" alt="{esc(alt)}" loading="{"eager" if eager else "lazy"}" decoding="async" width="1280" height="720">'
def pic(im,alt='',cl=''):return f'<div class="photo {cl}">{img(im,alt)}</div>'
AR='<span class="arrow" aria-hidden="true">↗</span>'
def btn(s,u,dark=False):return f'<a class="btn {"dark" if dark else ""}" href="{esc(u)}">{esc(s)}{AR}</a>'
def local_related_entries(source_urls,current):
 # Course option pages can share a single parent source. Prefer the top-level record for that source.
 known={r['sourceUrl']:(r['title'],course(r)) for r in courses if not r.get('parentSlug')}
 known.update({r['sourceUrl']:(r['title'],post(r)) for r in posts})
 known.update({alias['sourceUrl']:(by_slug[alias['canonicalSlug']]['title'],course(by_slug[alias['canonicalSlug']])) for alias in academic['sourceAliases'] if alias['sourceUrl'] not in known})
 known.update({'https://ditrindia.com/courses/':('Programme directory','/programs/'),'https://ditrindia.com/pharmacist/':('Pharmacy pathways','/pharmacist/')})
 results=list(dict.fromkeys(known[u] for u in source_urls if u in known and known[u][1]!=current))
 if not results:return ''
 return '<aside class="source-note"><strong>Related pages</strong><ul>'+''.join(f'<li><a href="{esc(url)}">{esc(title)}</a></li>' for title,url in results)+'</ul></aside>'
def priority_guides():
 # A single, wrapping list uses the programme index's existing link treatment.
 # The five guides answer different entry questions; this is not a popularity ranking.
 labels={'gnm-general-nursing-and-midwifery':'GNM','b-sc-nursing':'B.Sc. Nursing',
         'diploma-in-medical-lab-technology':'DMLT','bmlt-bachelor-in-medical-lab-technology':'BMLT / B.MLS','d-pharma':'D.Pharm'}
 assert set(labels)==set(geo_facts['courses'])
 return '<nav class="discipline-shortcuts" aria-label="Course guides"><strong>Course guides</strong>'+''.join(
  f'<a href="{esc(course(by_slug[slug]))}">{esc(label)}</a>' for slug,label in labels.items())+'</nav>'
def small(s):return f'<div class="eyebrow"><i></i>{esc(s)}</div>'
def seclabel(n,s):return f'<div class="section-label"><span>[{n:02d}]</span><span>{esc(s)}</span></div>'
def sec(n,s,body,cl=''):return f'<section class="section {cl}" id="section-{n}">{seclabel(n,s)}{body}</section>'
def logo(cl=''):return f'<a href="/" class="logo {cl}" aria-label="DITR India home"><img src="/assets/ditr-official-logo.png" alt="Delhi Institute of Technology &amp; Research" width="676" height="209" decoding="async"></a>' 
# Link only the programmes which actually have student materials, not options
# such as Post Basic B.Sc. Nursing. Both medical-lab routes share the same hub.
LEARNING_TRACKS={
 'gnm-general-nursing-and-midwifery':('GNM','gnm'),
 'b-sc-nursing':('B.Sc. Nursing','bsc'),
 'diploma-in-medical-lab-technology':('DMLT','mlt'),
 'bmlt-bachelor-in-medical-lab-technology':('BMLT','mlt'),
 'd-pharma':('D.Pharm','dpharm'),
}
def learning_link(slug):
 track=LEARNING_TRACKS.get(slug)
 if not track:return ''
 label,route=track
 return '<div class="buttons study-entry">'+btn('Study '+label,'/learn/#/courses/'+route,True)+'</div>'
NAV=[('Home','/'),('Programmes','/programs/'),('Student learning','/learn/'),('Method','/method/'),('Faculty','/faculty/'),('Admissions','/admissions/'),('Journal','/journal/'),('Contact','/contact/')]
def header(url):
 # Existing route strings and keyboard menu hooks are intentional: navigation
 # changes presentation only; browser history remains entirely native.
 def current(u):
  return ' aria-current="page"' if url==u else (' aria-current="location"' if u!='/' and url.startswith(u) else '')
 def links(items):
  return ''.join(f'<a href="{u}"{current(u)}>{s}</a>' for s,u in items)
 lst=''.join(f'<a href="{u}"{current(u)}><span>{s}</span><small>{i:02d}</small></a>' for i,(s,u) in enumerate(NAV,1))
 utils=links([NAV[i] for i in (0,1,2,3,5,6,7)])
 return f'''<a href="#main" class="skip">Skip to content</a><header class="mast edu-mast"><div class="edu-utility"><nav aria-label="Institute links">{utils}</nav></div><div class="edu-bar"><div class="edu-bar-inner">{logo('edu-logo')}<div class="edu-actions"><details class="edu-all-pages"><summary>All pages<span class="edu-chevron" aria-hidden="true"></span></summary><nav aria-label="All pages">{links(NAV)}</nav></details><a class="edu-feature-link" href="/learn/">Student learning</a><a class="edu-feature-link" href="/admissions/">Admissions</a><a href="/programs/#section-1" class="edu-search" aria-label="Search programmes"><span>Search</span><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></a><button type="button" class="menu-button" aria-controls="menu" aria-expanded="false"><span class="menu-icon" aria-hidden="true"></span><span class="menu-text">Menu</span></button></div></div></div><noscript><style>.edu-mast .menu-button{{display:none}}.edu-mast .edu-all-pages{{display:block}}</style></noscript></header><div class="menu-panel edu-menu" id="menu" hidden><nav aria-label="Main navigation">{lst}</nav><div class="menu-foot"><span>Delhi Institute of Technology &amp; Research</span><span>Delhi, India</span></div></div>'''
def footer():
 fields=''.join(f'<a href="{cate(c)}">{esc(c["title"])}</a>' for c in cats)
 links=''.join(f'<a href="{u}">{s}</a>' for s,u in (NAV[2],NAV[3],NAV[4],NAV[5],NAV[6]))
 return f'''<footer class="edu-footer"><div class="edu-foot-grid"><div class="edu-foot-brand">{logo('edu-foot-logo')}<p>Delhi Institute of Technology &amp; Research</p><a class="edu-foot-contact" href="/contact/">Contact the institute <span aria-hidden="true">↗</span></a></div><div><h2>Study fields</h2><nav aria-label="Footer study fields">{fields}</nav></div><div><h2>Explore DITR</h2><nav aria-label="Footer institute pages">{links}</nav></div><div><h2>Visit</h2><p>{esc(inst['contact']['address'])}</p><a class="edu-foot-contact" href="/contact/#directions">Location &amp; directions <span aria-hidden="true">↗</span></a></div></div><div class="edu-foot-legal"><span>DITR · Delhi, India</span><div><a href="/legal/privacy-policy/">Privacy</a><a href="/legal/terms-of-service/">Terms</a><a href="#top">Back to top ↑</a></div></div></footer>'''
def iconize(doc):
 for ch,rot in [('↗',0),('→',45),('←',225),('↑',-45)]:
  # Source labels never contain these glyphs. Replace visible arrow decorations with local SVG.
  svg='<svg aria-hidden="true" focusable="false" class="symbol" viewBox="0 0 24 24"><g transform="rotate('+str(rot)+' 12 12)"><path d="M5 19 19 5M6.5 5H19v12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g></svg>'
  doc=doc.replace(ch,svg)
 return doc
factfile=SRC/'geo-course-facts.json'
geo_facts=json.loads(factfile.read_text())
assert set(geo_facts['courses'])<=set(by_slug)
seo=Metadata(args.production_domain,institution,inst['contact'],cats,courses)
seo.flagships=set(geo_facts['courses'])
# Supplemental guides have attributed, course-specific answers for real
# programme records. Do not stamp a parent FAQ onto every derived option.
for filename in ('search-intent-health.json','search-intent-distance.json','search-intent-other.json'):
 source=SRC/filename
 if not source.is_file():continue
 records=json.loads(source.read_text())
 for slug,record in records.items():
  if slug not in by_slug or by_slug[slug].get('parentSlug') or slug in seo.flagships or slug in seo.search_intent:
   raise ValueError('Duplicate or non-programme search-intent entry: '+slug)
  seo.search_intent[slug]=record
seo.journal={post(p):p for p in posts}
def page(url,title,description,body):
 file=OUT/url.strip('/')/'index.html';file.parent.mkdir(parents=True,exist_ok=True)
 body+=institute_research_sections(url)
 file.write_text(iconize(f'''<!doctype html><html lang="en-IN" data-skin="ditr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="format-detection" content="telephone=no,email=no,address=no"><meta name="theme-color" content="#12161a">{seo.head(url,title,description)}<link rel="icon" href="/assets/ditr-official-seal.jpg" type="image/jpeg"><link rel="stylesheet" href="/assets/site.css"><script defer src="/assets/site.js"></script></head><body id="top">{header(url)}<main id="main">{body}</main>{footer()}</body></html>'''), encoding='utf8')
def factrow(values):return '<div class="facts">'+''.join('<div><strong>'+esc(v)+'</strong><small>'+esc(l)+'</small></div>' for v,l in values)+'</div>'
def intro(ey,title,lead,meta=(),cl=''):
 return f'<section class="interior edu-interior {cl}"><div class="edu-intro-title">{small(ey)}<h1 class="display reveal">{esc(title)}</h1></div><div class="intro-bottom"><p>{esc(lead)}</p>{factrow(meta) if meta else ""}</div></section>'
def lead(h,p=''):return f'<div class="section-head"><h2 class="display reveal">{esc(h)}</h2>{f"<p>{esc(p)}</p>" if p else ""}</div>'
def catrows():return '<div class="catalogue">'+''.join(f'<a href="{cate(c)}"><span class="code">[{esc(c["code"])}]</span><h3>{esc(c["title"])}</h3><small>{c["courseRoutes"]:02d} listings</small>{img(artcat(c["slug"]),"","row-thumb")}<span class="view">View {AR}</span></a>' for c in cats)+'</div>'
ALIASES={'auxiliary-nursing-and-midwifery':'ANM','diploma-in-medical-lab-technology':'DMLT medical laboratory technology','diploma-in-operation-theatre-technology':'DOTT operation theater','diploma-in-radiography-technology':'DRT','post-basic-b-sc-nursing':'PBBSc PB BSc nursing','d-pharma':'DPharm DPharma Diploma in Pharmacy','b-pharma':'BPharm BPharma Bachelor of Pharmacy','master-of-business-administration':'MBA','engineering':'Polytechnic BTech','b-sc-nursing':'BSc Nursing Bachelor of Science in Nursing','m-sc-nursing':'MSc Nursing Master of Science in Nursing'}
def searchkey(c):
 raw=' '.join([c['title'],*c.get('hierarchy',[]),c.get('slug','').replace('-',' '),ALIASES.get(c.get('slug'),'' )])
 return esc(raw.lower())
def rows(items,typ='course'):
 return '<div class="rows">'+''.join(f'<a href="{(course if typ=="course" else post)(c)}" data-search="{searchkey(c) if typ=="course" else esc(c["title"].lower())}" data-filter="{esc(c.get("categorySlug",""))}"><span class="code">{i:02d}</span><span>{esc(c["title"])}</span><span aria-hidden="true">↗</span></a>' for i,c in enumerate(items,1))+'</div>'
def tiles(items,extra=''):
 return '<div class="tiles '+extra+'">'+''.join(f'<a class="tile" href="{esc(u)}">{pic(im,al)}<div><small>{esc(tag)}</small><h3>{esc(h)} {AR}</h3><p>{esc(p)}</p></div></a>' for im,al,tag,h,p,u in items)+'</div>'
def steps():return tiles([
 ('nursing','Illustrative nursing study','01 / Discover','Find a field','Start with the kind of work that interests you.','/programs/'),
 ('laboratory','Illustrative laboratory study','02 / Compare','Trace the routes','Compare programmes in the same discipline.','/programs/paramedical/'),
 ('classroom','Illustrative classroom','03 / Read','Open the syllabus','Review recorded year or semester topics where available.','/programs/paramedical/diploma-in-medical-lab-technology/'),
 ('distance','Illustrative study desk','04 / Decide','Ask the institute','Confirm current entry requirements before applying.','/admissions/')],'four')
def gallery():
 return '<div class="gallery-wrap"><div class="gallery" tabindex="0" aria-label="Explore study fields, scroll for more">'+''.join(f'<a class="slide" href="{cate(c)}">{pic(art(i),"Editorial illustration of "+c["title"])}<h3><small>[{i+1:02d}]</small> {esc(c["title"])} {AR}</h3></a>' for i,c in enumerate(cats))+'</div><div class="gallery-controls"><span>Study fields</span><button data-slide="-1" aria-label="Previous study field">←</button><button data-slide="1" aria-label="Next study field">→</button></div></div>'
def faq():return '<div class="faq">'+''.join(f'<details><summary><span>{esc(q)}</span><i></i></summary><p>{esc(a)}</p></details>' for q,a in [
 ('Where should I start?','Open Programmes, choose a field and then a course. Each entry has its own page with the details available for that programme.'),
 ('Can I see the course subjects?','When a course table was available, it is organised by year or semester on the course page. If an outline is missing, the course page says so.'),
 ('Where can I check fees and eligibility?','Confirm the current fee schedule, eligibility and availability with DITR before you apply. This guide does not quote unverified fees or deadlines.'),
 ('Does this site submit an application?','No. Your enquiry checklist stays on this device. The Contact page lists the admissions office’s phone and email.')])+'</div>'
def fieldcards():
 return '<div class="dept-cards">'+''.join(f'<a class="dept" href="{cate(c)}">{pic(art(i),"Illustrative study environment")}<div><small>{esc(c["code"])} / Academic field</small><h3>{esc(c["title"])}</h3><p>{esc(c["summary"])}</p></div></a>' for i,c in enumerate(cats[:3]))+'</div>'
def cardactions():return '<div class="buttons">'+btn('Explore programmes','/programs/')+btn('Admissions guide','/admissions/',True)+'</div>'
def draft():
 opts=''.join(f'<option>{esc(c["title"])}</option>' for c in cats)
 return f'''<fieldset class="enquiry" data-enquiry><legend class="visually-hidden">Build a private checklist</legend><label>I am enquiring as<select name="role"><option>Prospective student</option><option>Parent or guardian</option><option>Education adviser</option></select></label><label>Programme area<select name="area" required><option value="" selected disabled>Choose an area</option>{opts}</select></label><label>What would you like to check?<select name="subject"><option>Entry requirements</option><option>Fees and availability</option><option>Syllabus and practical training</option><option>Admissions process</option></select></label><label>My question <span>(optional)</span><textarea name="note" rows="2" maxlength="300" placeholder="What would you like to ask?"></textarea></label><button class="btn dark" type="button" data-checklist>Build my checklist {AR}</button><div class="draft-output" role="status" hidden></div><small>Local checklist only. Nothing is sent.</small><noscript><p>The interactive checklist requires JavaScript. No information will be sent. <a href="/contact/">Contact guide</a></p></noscript></fieldset>'''
def voices():return '''<div class="reading" data-tabs><div class="tabs" role="tablist" aria-label="Reading guide"><button role="tab" aria-selected="true" id="tab-student" aria-controls="panel-student">For students</button><button role="tab" aria-selected="false" id="tab-family" aria-controls="panel-family">For families</button></div><div data-reading-slides="student" role="tabpanel" id="panel-student" aria-labelledby="tab-student"><p>Start with the subjects, not just the course title.</p><a href="/programs/">Explore the programme index ↗</a></div><div data-reading-slides="family" role="tabpanel" id="panel-family" aria-labelledby="tab-family" hidden><p>Compare the course route. Confirm the details together.</p><a href="/admissions/">Open the admissions guide ↗</a></div><div class="reading-controls"><small data-reading-index>01 / 03</small><button type="button" aria-label="Previous perspective" data-reading-move="-1">←</button><button type="button" aria-label="Next perspective" data-reading-move="1">→</button></div></div>'''
def textblock(s):return '<p>'+esc(s)+'</p>' if s else ''
def source_titles(sources):
 # URLs remain in the machine-readable evidence index. The public guide never redirects.
 names=list(dict.fromkeys(str(x.get('title','')).strip() for x in sources if x.get('title')))
 if not names:return ''
 return '<details class="research-sources"><summary>Research sources</summary><ul>'+''.join('<li>'+esc(name)+'</li>' for name in names)+'</ul></details>'
def research_card(c,reference_in_overview=False):
 r=research.get(c['slug'])
 if not r:return ''
 facts=[]
 for field,original,label in [('referenceDuration','duration','Duration'),('referenceEligibility','eligibility','Entry requirements')]:
  if r.get(field):
   if not reference_in_overview:facts.append(('Published reference: '+label.lower(),r[field]))
  elif not c.get(original):
   has_routes=bool(c.get('entryOptions') or any(x.get('parentSlug')==c['slug'] for x in courses))
   facts.append((label, 'Varies by entry route; see the available options below.' if has_routes else 'Not confirmed in the available published material.'))
 htmlparts=['<div class="research-content" data-researched-course="'+esc(c['slug'])+'">',small('Programme background & reference information'),textblock(r['overview'])]
 if facts:
  htmlparts.append('<dl class="research-facts">'+''.join('<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>' for label,value in facts)+'</dl>')
 for field,label in [('studyAreas','What you study'),('careerPaths','Possible career directions')]:
  values=r.get(field,[])
  if values:htmlparts.append('<h3>'+label+'</h3><ul class="research-list">'+''.join('<li>'+esc(value)+'</li>' for value in values)+'</ul>')
 htmlparts.append('<p class="reference-caveat">This programme background may draw on recognised curricula and university examples. It does not establish DITR’s current syllabus, delivery, admissions terms, recognition or licensing eligibility.</p>')
 if r.get('note') and not reference_in_overview:htmlparts.append('<p class="reference-caveat">'+esc(r['note'])+'</p>')
 htmlparts.extend([source_titles(r['sources']),'</div>'])
 return ''.join(htmlparts)
def reference_curriculum(c):
 r=research.get(c['slug'],{})
 periods=r.get('referenceTopics',[])
 if not periods:return ''
 return '<div class="reference-outline"><h3>Reference curriculum</h3><p>Subject examples and published curriculum information. See each period and its source; outside curricula are not DITR teaching schedules.</p><div class="faq">'+''.join('<details><summary>'+esc(p['period'])+'<i></i></summary><ul>'+''.join('<li>'+esc(x)+'</li>' for x in p['subjects'])+'</ul></details>' for p in periods)+'</div></div>'
def institute_research_sections(url):
 key=url.strip('/') or 'home'
 sections=[x for x in institute_research.get('sections',[]) if x.get('page')==key]
 if not sections:return ''
 return '<section class="section pale institute-research">'+lead('More about '+('DITR.' if key=='home' else key+'.'))+''.join('<article class="research-content"><h3>'+esc(x['heading'])+'</h3>'+''.join(textblock(p) for p in x.get('paragraphs',[]))+('<ul class="research-list">'+''.join('<li>'+esc(i)+'</li>' for i in x.get('items',[]))+'</ul>' if x.get('items') else '')+source_titles(x.get('sources',[]))+'</article>' for x in sections)+'</section>'
def journal_research(p):
 record=institute_research.get('journal',{}).get(p['slug'])
 if not record:return ''
 return '<div class="research-content">'+''.join(textblock(s) for s in record.get('paragraphs',[]))+source_titles(record.get('sources',[]))+'</div>'
# Educaare composition, built from local DITR material. Every destination works
# as a plain link, even on the static no-script version.
def eh_link(label,url,cl=''):
 return f'<a class="eh-link {cl}" href="{esc(url)}">{esc(label)} <span aria-hidden="true">↗</span></a>'
def eh_controls(label):
 return f'<div class="eh-controls" data-eh-controls hidden><button type="button" data-eh-step="-1" aria-label="Previous {esc(label)}">←</button><span class="eh-count" role="status" aria-live="polite" aria-atomic="true"></span><button type="button" data-eh-step="1" aria-label="Next {esc(label)}">→</button></div>'
notices=['Find your programme by field','Compare admission requirements','Study nursing, lab technology and pharmacy']
def eh_ticker_group(clone=False):
 return ('<div class="eh-tick-copy"'+(' aria-hidden="true"' if clone else '')+'>'+''.join('<span>'+esc(s)+'</span>' for s in notices)+'</div>')
HERO=f'''<div class="eh-home"><aside class="eh-ticker" aria-label="Student notices">
<div class="eh-wrap"><a class="eh-notice-label" href="/admissions/">Before you apply <span aria-hidden="true">↗</span></a><div class="eh-ticker-mask"><div class="eh-track">{eh_ticker_group()}{eh_ticker_group(True)}</div></div><button class="eh-ticker-toggle" type="button" data-eh-ticker-toggle aria-label="Pause notices" aria-pressed="false" hidden>Ⅱ</button></div></aside>
<section class="eh-hero" aria-labelledby="eh-h1">{img('hero-pathology-photo','A pathologist examines a slide under a microscope; representative photograph, not a DITR facility.','eh-hero-img hero-photo',True)}<div class="eh-wrap"><div class="eh-title-group"><h1 id="eh-h1">Find your field of study at DITR.</h1><p>Explore nursing, pharmacy, laboratory science and other study routes at Delhi Institute of Technology &amp; Research.</p></div></div>
<small class="eh-credit">Representative photograph · Bill Branson / National Cancer Institute</small></section>
<aside class="eh-ann"><div class="eh-wrap"><h2>Admissions desk</h2><p>Checking eligibility, course fees or the teaching location? <a href="/admissions/">Start here<span aria-hidden="true"> ↗</span></a></p></div></aside>'''
body=HERO
ehstories=[
 ('which-are-the-best-bmlt-colleges-in-delhi-fees-eligibility-scope','Laboratory science','Choosing a medical laboratory degree in Delhi','What should you check before choosing a BMLT course? Start with the entry route, clinical training and full fee schedule.','laboratory','Illustration of medical laboratory study'),
 ('top-10-good-mba-colleges-in-delhi-for-the-2026-2027-academic-year','Management','What to compare in an MBA programme','Look beyond the course title to the available specialisations, subjects and admissions requirements.','classroom','Illustration of classroom study'),
 ('top-d-pharma-colleges-in-delhi-ncr-with-affordable-fees-2026-guide','Pharmacy','Before you shortlist a pharmacy diploma','Use the fees and admissions guide to prepare questions about eligibility, practical training and costs.','pharmacy','Illustration of pharmacy education')]
assert all(any(p['slug']==s[0] for p in posts) for s in ehstories)
ehnews=''.join(f'<article class="eh-news-item" data-eh-slide><div><span class="eh-tag">{esc(k)}</span><h3>{esc(h)}</h3><p>{esc(s)}</p>{eh_link("Read the guide",path("journal",slug))}</div><a class="eh-news-photo" href="{path("journal",slug)}" aria-label="{esc(h)}">{img(im,alt)}</a></article>' for slug,k,h,s,im,alt in ehstories)
body+=f'''<section class="eh-news" aria-labelledby="eh-trending" data-eh-carousel><div class="eh-wrap"><h2 id="eh-trending" class="eh-heading eh-rise">From the DITR journal</h2><div class="eh-news-slides">{ehnews}</div>{eh_controls('journal feature')}</div></section>'''
ehfields=''.join(f'<a href="{cate(c)}">{esc(c["title"])}</a>' for c in cats)
ehprogrammes=[
 ('gnm-general-nursing-and-midwifery','GNM','General Nursing & Midwifery'),
 ('b-sc-nursing','B.Sc. Nursing','Bachelor of Science in Nursing'),
 ('diploma-in-medical-lab-technology','DMLT','Diploma in Medical Lab Technology'),
 ('bmlt-bachelor-in-medical-lab-technology','BMLT / B.MLS','Medical Laboratory Science'),
 ('d-pharma','D.Pharm','Diploma in Pharmacy')]
ehrows=''.join(f'<li><a href="{course(by_slug[slug])}"><span class="eh-prog-code">{esc(abbr)}</span><span class="eh-prog-title">{esc(label)}</span><span class="eh-prog-go">Course guide <i aria-hidden="true">↗</i></span></a></li>' for slug,abbr,label in ehprogrammes)
body+=f'''<section class="eh-programmes" aria-labelledby="eh-prog-heading"><div class="eh-wrap"><div class="eh-row-head"><h2 id="eh-prog-heading" class="eh-heading eh-rise">Programmes &amp; courses</h2>{eh_link('All programmes','/programs/')}</div><ul class="eh-progs">{ehrows}</ul><nav aria-label="Browse all academic fields" class="eh-fields">{ehfields}</nav></div></section>'''
def eh_picture_switch(ident, rows, label):
 # All explanatory links remain usable without JS; thumbnail sync is an enhancement.
 items=''.join(f'<li><button type="button" disabled data-eh-pick="{i}" aria-controls="{ident}-photo" aria-pressed="{str(i==0).lower()}" class="eh-switch-btn"><span class="eh-tag">{esc(k)}</span><span class="eh-switch-name">{esc(name)}</span><span aria-hidden="true" class="eh-switch-mark">↗</span></button><p>{esc(copy)} {eh_link(link,href)}</p></li>' for i,(k,name,copy,link,href,im,alt) in enumerate(rows))
 panel=''.join(f'<figure data-eh-image="{i}"'+(' hidden' if i else '')+'>'+img(row[5],row[6])+'</figure>' for i,row in enumerate(rows))
 return f'<div class="eh-pair" data-eh-switch><ol aria-label="{esc(label)}" class="eh-switch-rows">{items}</ol><div class="eh-switch-photo" id="{ident}-photo">{panel}</div></div>'
ehresearch=[
 ('01 / Nursing','Care at the bedside','Compare diploma and degree routes and the subjects in each.','Explore nursing','/programs/nursing/','nursing','Illustrative nursing students practising patient care'),
 ('02 / Paramedical','Inside the diagnostic lab','Explore laboratory technology, imaging and related training.','Explore paramedical','/programs/paramedical/','laboratory','Illustrative medical laboratory study'),
 ('03 / Pharmacy','From medicines to practice','Compare the diploma and degree pathways in pharmacy.','Explore pharmacy','/programs/pharmacy/','pharmacy','Illustration of studies in pharmacy')]
body+=f'''<section class="eh-roundup" aria-labelledby="eh-roundup-heading"><div class="eh-wrap"><h2 class="eh-heading eh-rise" id="eh-roundup-heading">Fields in focus</h2>{eh_picture_switch('eh-research',ehresearch,'Explore subjects')}</div></section>'''
ehsteps=[
 ('Step 01','Compare study routes','Read the subject outlines before making a shortlist.','Browse the guide','/method/','distance','Illustration of independent study'),
 ('Step 02','Check entry requirements','Prepare questions about the current intake, eligibility and total fees.','Admissions guide','/admissions/','classroom','Illustration of students working in a classroom'),
 ('Step 03','Speak with the institute','Confirm the awarding institution and teaching location before applying.','Contact the office','/contact/','nursing','Illustrative nursing learning environment')]
body+=f'''<section class="eh-steps" aria-labelledby="eh-steps-heading"><div class="eh-wrap"><h2 class="eh-heading eh-rise" id="eh-steps-heading">Before you apply</h2>{eh_picture_switch('eh-admission',ehsteps,'Admissions checklist')}</div></section>'''
ehresources=[('Nursing','Study nursing by year or semester','Browse GNM units in year order, or follow the semester structure for B.Sc. Nursing.','Browse GNM','/learn/#/courses/gnm'),('Laboratory science','Find the next unit in your course','Move from your diploma or degree track to the unit you want to study.','Browse lab technology','/learn/#/courses/mlt'),('Pharmacy','Review pharmacy subjects by part','Use the D.Pharm workspace to find the lecture list and books for a unit.','Browse D.Pharm','/learn/#/courses/dpharm')]
ehcards=''.join(f'<article class="eh-resource" data-eh-slide><span class="eh-tag">{esc(k)}</span><h3>{esc(h)}</h3><p>{esc(copy)}</p>{eh_link(label,href)}</article>' for k,h,copy,label,href in ehresources)
body+=f'''<section class="eh-resources" aria-labelledby="eh-study-heading" data-eh-carousel><div class="eh-wrap"><div class="eh-row-head"><h2 class="eh-heading eh-rise" id="eh-study-heading">At your study desk</h2>{eh_link('Student learning','/learn/')}</div><div class="eh-resource-deck">{ehcards}</div>{eh_controls('study resource')}</div></section>
<section class="eh-cta"><div class="eh-wrap"><div><span class="eh-cta-eyebrow">Delhi Institute of Technology &amp; Research</span><h2 class="eh-rise">Which course is right for you?</h2></div>{eh_link('Explore programmes','/programs/','eh-cta-link')}</div></section>'''
ehmosaic=''.join(f'<figure><a href="{esc(m["asset"])}" aria-label="View image: {esc(m["alt"])}">{original_img(m)}</a><figcaption>{esc(m["caption"])}</figcaption></figure>' for m in brochures)
if not ehmosaic:ehmosaic=''.join(f'<figure>{img(im,alt)}<figcaption>{esc(label)}</figcaption></figure>' for im,alt,label in [('nursing','Illustrative nursing education','Nursing'),('laboratory','Illustrative laboratory study','Laboratory science'),('classroom','Illustrative academic group','Academic study'),('distance','Illustrative independent study','Distance learning'),('pharmacy','Illustrative pharmacy study','Pharmacy')])
body+=f'''<section class="eh-gallery"><div class="eh-wrap"><div class="eh-row-head"><div><h2 class="eh-heading eh-rise">Scenes of study</h2><p>Representative illustrations of study; not verified campus photographs.</p></div>{eh_link('Academic directory','/faculty/')}</div><div class="eh-mosaic">{ehmosaic}</div></div></section></div>'''
page('/','Explore your field of study','Programme guide for Delhi Institute of Technology & Research.',body)
def sumfor(o):
 for key in ('summary','archivedSummary','bodySummary','excerpt','overview','description'):
  v=o.get(key)
  if isinstance(v,str) and v.strip():return v.strip()
 return ''
def crumbs(parts):return '<nav class="crumbs" aria-label="Breadcrumb">'+''.join((f'<a href="{esc(u)}">{esc(s)}</a> / ' if u else f'<span>{esc(s)}</span>') for s,u in parts)+'</nav>'
def discipline_links():
 return '<nav class="discipline-shortcuts" aria-label="Browse one programme field">'+''.join(f'<a href="{cate(c)}">{esc(c["title"])}</a>' for c in cats)+'</nav>'
def findbar(ph='Search this programme index',filters=True):
 return '<div class="find"><label><span>Search</span><input type="search" name="q" placeholder="'+ph+'" data-search-input></label>'+('<label><span>Field</span><select data-field><option value="">All fields</option>'+''.join(f'<option value="{esc(c["slug"])}">{esc(c["title"])}</option>' for c in cats)+'</select></label>' if filters else '')+'<small data-match role="status"></small></div>'
# Programme-only directory components. Preserve native links, no-JS access and
# URL-backed filters; other sections (including the journal) use their existing findbar.
PD_GLYPHS={
 'nursing':'<path d="M3 12h5l2.4-6 3.3 12 2.3-6h5"/>',
 'paramedical':'<path d="m8 4 3-2 5 8-3 2zM6 21h13M10 16H5M14 12a4 4 0 0 1-2 8"/>',
 'pharmacy':'<path d="m6 9 3-3a5.6 5.6 0 0 1 8 8l-3 3a5.6 5.6 0 0 1-8-8Zm2.5-2.5 8 8"/>',
 'distance-courses':'<path d="M3 5.5c4-1.5 6-1 9 1.5 3-2.5 5-3 9-1.5v13c-4-1.5-6-1-9 1.5-3-2.5-5-3-9-1.5zM12 7v13"/>',
 'other-courses':'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
}
def pd_glyph(c):
 return '<svg class="pd-glyph" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+PD_GLYPHS[c['slug']]+'</svg>'
def pd_field_nav(active=None):
 # Navigation, not simulated JS tabs: every field works as a direct URL.
 all_current=' aria-current="page"' if active is None else ''
 section_id=' id="section-2"' if active is None else ''
 fields=''.join('<a class="pd-field" href="'+cate(c)+'"'+(' aria-current="page"' if active==c['slug'] else '')+'>'+esc(c['title'])+'</a>' for c in cats)
 return '<nav class="pd-field-nav"'+section_id+' aria-label="Browse by field"><a class="pd-field" href="/programs/"'+all_current+'>All</a>'+fields+'</nav>'
def pd_head(c=None):
 crumb='<span>Programme guide</span>' if not c else '<a href="/programs/">Programmes</a><span aria-hidden="true">/</span><span>'+esc(c['title'])+'</span>'
 title=esc(c['title']) if c else 'Programmes'
 description=esc(c['summary']) if c else 'Choose a field, or search the full directory by course name.'
 return '<header class="pd-hero"><div class="pd-inner"><div class="pd-intro"><div class="edu-intro-title"><nav class="pd-crumb" aria-label="Breadcrumb"><a href="/">DITR India</a><span aria-hidden="true">/</span>'+crumb+'</nav><h1 class="display reveal">'+title+'</h1></div><p>'+description+'</p></div></div></header>'
def pd_find(filter_field):
 select='<label><span>Field</span><select data-field><option value="">All fields</option>'+''.join(f'<option value="{esc(c["slug"])}">{esc(c["title"])}</option>' for c in cats)+'</select></label>' if filter_field else ''
 return '<div class="pd-tools" data-enhanced-filters hidden><div class="find pd-search"><label><span>Search programmes</span><input type="search" name="q" placeholder="Course name or abbreviation" data-search-input></label>'+select+'<button type="button" data-reset-filters hidden>Clear filters</button></div></div>'
def pd_rows(records):
 ordered=[];seen=set();slugs={r['slug'] for r in records}
 def visit(r):
  if r['slug'] in seen:return
  seen.add(r['slug']);ordered.append(r)
  for child in records:
   if child.get('parentSlug')==r['slug']:visit(child)
 for r in records:
  if r.get('parentSlug') not in slugs:visit(r)
 for r in records:visit(r)
 def row(r,i):
  child=r.get('parentSlug') is not None
  kind={'entry route':'Entry route','branch':'Branch','second-year specialization':'Specialisation','specialization':'Specialisation'}.get(r.get('kind'),'Option' if child else '')
  return f'<a class="pd-course-row" href="{course(r)}" data-search="{searchkey(r)}" data-filter="{esc(r["categorySlug"])}"><span class="code" aria-hidden="true">{i:02d}</span><span class="pd-row-title">{esc(r["title"])}</span><small class="pd-kind">{esc(kind)}</small>{AR}</a>'
 return '<div class="rows">'+''.join(row(r,i) for i,r in enumerate(ordered,1))+'</div>'
def pd_group(name,records,expanded):
 n=len(records)
 return '<details class="pd-group" data-directory-group'+(' open' if expanded else '')+'><summary class="group-title"><h3><span>'+esc(name)+'</span><small data-group-count>'+str(n)+' '+('entry' if n==1 else 'entries')+'</small><i class="pd-chevron" aria-hidden="true"></i></h3></summary>'+pd_rows(records)+'</details>'
def pd_list(groups,total,all_fields=False,field_slug=None):
 group_html=''.join(pd_group(label,records,i==0) for i,(label,records) in enumerate(groups))
 return '<section class="section pd-index" id="section-1"><div class="pd-inner"><div class="pd-index-head"><h2>'+('All programmes' if all_fields else 'Courses and options')+'</h2>'+pd_field_nav(field_slug)+'</div><p class="pd-list-note">Listings include entry routes and specialisations, not just distinct qualifications.</p>'+pd_find(all_fields)+f'<p class="pd-result-count" data-match role="status">{total} entries</p>'+group_html+'</div></section>'
def pd_next(c=None):
 link=btn('Admissions guide','/admissions/',True)
 if c and c['slug']=='pharmacy':link=btn('Compare D.Pharm and B.Pharm','/pharmacist/')+link
 return '<aside class="pd-next" id="'+('section-2' if c else 'section-3')+'"><div class="pd-inner"><div><h2>Before you apply</h2><p>Confirm entry requirements, fees and intake dates with the institute.</p></div><div class="buttons">'+link+'</div></div></aside>'
pd_parts=[(c['title'],[r for r in courses if r['categorySlug']==c['slug']]) for c in cats]
page('/programs/','Programmes','Browse DITR programmes by field.',pd_head()+pd_list(pd_parts,len(courses),True)+pd_next())
for c in cats:
 subset=[x for x in courses if x['categorySlug']==c['slug']]
 groups={}
 for x in subset:
  k=x['hierarchy'][1] if len(x['hierarchy'])>2 else 'Programme guides'
  k={'PG':'Postgraduate','UG':'Undergraduate'}.get(k,k)
  groups.setdefault(k,[]).append(x)
 catbody=pd_head(c)+pd_list(groups.items(),len(subset),field_slug=c['slug'])+field_brochure(c)+pd_next(c)
 page(cate(c),c['title'],c['summary'],catbody)
def guide_chapter(anchor, index, title, content, tone=''):
 # Keep identity (the public fragment) independent from onscreen editorial numbering.
 return (f'<section class="guide-chapter {tone}" id="{esc(anchor)}" aria-labelledby="{esc(anchor)}-title">'
         f'<div class="guide-heading"><span class="guide-no" aria-hidden="true">[{index:02d}]</span>'
         f'<h2 class="display reveal" id="{esc(anchor)}-title">{esc(title)}</h2></div>'
         f'<div class="guide-content">{content}</div></section>')
for c in courses:
 ci=next(v for v in cats if v['slug']==c['categorySlug'])
 ctx=sumfor(c); detail=details.get(c['slug'],{})
 ctx=detail.get('summary') or ctx
 if 'Course-specific overview' in c.get('knownMissing',[]):ctx=''
 descr=ctx or (f'A course listed in the {c["category"]} programme directory at Delhi Institute of Technology & Research.')
 parent=by_slug.get(c.get('parentSlug'))
 hierarchy=[('Programmes','/programs/'),(ci['title'],cate(ci))]
 if parent:hierarchy.append((parent['title'],course(parent)))
 # The page title already names the final breadcrumb: don't repeat a long qualification in the masthead.
 trail_html='<nav class="guide-crumbs" aria-label="Breadcrumb">'+''.join('<a href="'+esc(url)+'">'+esc(label)+'</a>' for label,url in hierarchy)+'</nav>'
 record_type=c.get('kind') or ('Programme option' if parent else 'Programme guide')
 hero_actions=learning_link(c['slug'])
 # Use a whole, verified short description if available; never truncate qualifications
 # or strip an admissions caveat from a longer research statement.
 masthead_lead=ctx.strip() if ctx and len(ctx.strip())<=225 else ''
 hero=f'''<header class="guide-cover">
 <div class="guide-cover-main">{trail_html}<h1 class="display reveal">{esc(c['title'])}</h1></div>
 <div class="guide-cover-base"><div class="guide-meta">{small(record_type)}</div><span>{esc(masthead_lead or (('An option within '+parent['title']+'.') if parent else ci['title']+' programme directory.'))}</span>{hero_actions}</div></header>'''
 # Preserve independent DITR-source vs outside-reference explanations, including contradictions and old fees.
 trail=c.get('hierarchy',[])[:-1]
 facts=[(k,detail[key]) for key,k in [('duration','Duration'),('eligibility','Entry qualifications'),('mode','Study mode'),('credential','Qualification')] if detail.get(key)]
 if len(trail)>1:facts.insert(0,('Programme group',' / '.join(trail)))
 fee=fee_research.get(c['slug'])
 if fee:
  assert fee.get('sourceUrl','').startswith('https://ditrindia.com/') and fee.get('feeText')
  facts.append(('Previously published fee (not current quote)',fee['feeText']))
 overview=textblock(ctx) if ctx else textblock('DITR lists this programme. A course-specific overview from DITR was not available.')
 r=research.get(c['slug'],{})
 reference=[(label,r[key]) for key,label in [('referenceDuration','Duration'),('referenceEligibility','Entry requirements')] if r.get(key)]
 if reference:
  ref_html=''.join(f'<div><dt>{esc(label)}</dt><dd>{esc(value)}</dd></div>' for label,value in reference)
  caveat='Published reference criteria, not confirmation of DITR’s current intake or admissions terms.'
  if c['slug']=='gnm-general-nursing-and-midwifery':caveat+=' The Delhi Nursing Council separately lists 50% for Delhi; the national minimum alone does not confirm eligibility.'
  overview+='<div class="course-facts guide-reference"><h3>Published reference</h3><dl class="research-facts">'+ref_html+'</dl><small>'+esc(caveat)+'</small>'+('<p class="guide-reference-note">'+esc(r['note'])+'</p>' if r.get('note') else '')+'</div>'
 if facts:
  facts_html=''.join(f'<div><dt>{esc(label)}</dt><dd>{esc(value)}</dd></div>' for label,value in facts)
  overview+=f'<div class="course-facts"><h3>DITR listing</h3><dl>{facts_html}</dl><small>From the institute listing, not a current admissions offer. Confirm eligibility, duration and any quoted fee with DITR.</small></div>'
 if fee:overview+='<aside class="source-note"><strong>Fee information</strong>'+textblock(fee.get('note','Published figure may be outdated. Confirm the full current fee and terms with DITR.'))+'</aside>'
 # Put topic lists into the syllabus chapter. Keep their historic #section-5 deep link.
 curriculum=''
 if c['topics']:
  outline=''.join(f'<details><summary>{esc(t["period"])}<i></i></summary><ul>'+''.join('<li>'+esc(x)+'</li>' for x in t['subjects'])+'</ul></details>' for t in c['topics'])
  curriculum+='<p>Subjects recorded in the DITR course table. Confirm the current curriculum with the institute.</p><div class="faq">'+outline+'</div>'
 else:curriculum+=textblock('A DITR-specific subject-by-subject outline has not been verified for this entry.')
 if c.get('focusAreas'):
  curriculum+='<div id="section-5"><h3>Study focus</h3><ul class="facility-list">'+''.join('<li>'+esc(x)+'</li>' for x in c['focusAreas'])+'</ul></div>'
 curriculum+=reference_curriculum(c)
 background=research_card(c,reference_in_overview=bool(reference))
 if c['slug']=='d-pharma':background+=dpharm_art()
 faq_content=''
 if c['slug'] in geo_facts['courses']:faq_content=facts_panel(c['slug'],geo_facts)
 elif c['slug'] in seo.search_intent:faq_content=intent_panel(c['slug'],seo.search_intent[c['slug']])
 checks=''
 if c.get('gaps'):checks+='<aside class="source-note"><strong>What to confirm</strong>'+''.join(textblock(g) for g in c['gaps'])+'</aside>'
 if c.get('sourceNote'):checks+='<aside class="source-note"><strong>Check with admissions</strong>'+textblock(c['sourceNote'])+'</aside>'
 if c.get('knownMissing'):checks+='<aside class="source-note"><strong>Not verified in the source</strong>'+textblock(' · '.join(c['knownMissing']))+'</aside>'
 entry_content=''
 if c.get('entryOptions'):
  lis=''.join('<li><strong>'+esc(item['label'])+'</strong><span>'+esc(item.get('duration',''))+'</span><span>'+esc(item.get('eligibility',''))+'</span></li>' for item in c['entryOptions'])
  entry_content='<div class="entry-routes"><h3>Entry routes</h3><ul>'+lis+'</ul></div>'
 kids=[x for x in courses if x.get('parentSlug')==c['slug']]
 linked_slugs=[x['to'] for x in academic['crossLinks'] if x['from']==c['slug'] and x['to'] in by_slug]
 kids+=[by_slug[x] for x in dict.fromkeys(linked_slugs) if x not in {r['slug'] for r in kids}]
 if kids:entry_content+=textblock('Options grouped with this programme in the source catalogue.')+rows(kids)
 similar=[x for x in courses if x['categorySlug']==c['categorySlug'] and x['slug']!=c['slug']]
 pair={'diploma-in-medical-lab-technology':'bmlt-bachelor-in-medical-lab-technology','bmlt-bachelor-in-medical-lab-technology':'diploma-in-medical-lab-technology'}.get(c['slug'])
 if pair:similar.sort(key=lambda x:x['slug']!=pair)
 related=rows(similar[:3])
 if c.get('relatedSources'):related+=local_related_entries(c['relatedSources'],course(c))
 related+='<div class="buttons">'+btn('All '+ci['title']+' programmes',cate(ci),True)+btn('Enquire about this field','/admissions/?field='+ci['slug'])+'</div>'
 # Links use stable fragment IDs, not click handlers; Back and no-JS deep links remain native.
 chapters=[('section-1','Overview',overview,''),('section-2','Curriculum',curriculum,'guide-tint')]
 if entry_content:chapters.append(('section-4','Study routes',entry_content,''))
 if background:chapters.append(('course-background','Study & careers',background,''))
 if faq_content or checks:chapters.append(('course-advice','Questions & checks' if faq_content else 'What to check',faq_content+checks,'guide-tint'))
 chapters.append(('section-3','Related programmes',related,''))
 guide_nav='<nav class="guide-index" aria-label="On this page"><span>On this page</span><div>'+''.join('<a href="#'+anchor+'">'+esc(title)+'</a>' for anchor,title,_,_ in chapters)+'</div></nav>'
 body='<article class="programme-guide">'+hero+guide_nav+''.join(guide_chapter(anchor,n,title,content,tone) for n,(anchor,title,content,tone) in enumerate(chapters,1))+'</article>'
 page(course(c),c['title'],descr,body)
page('/method/','Method','How to use the programme guide.',intro('Guide / 02','The method.',inst['mission']['summary'],[('04','Steps'),('05','Fields')])+sec(1,'Process',lead('Read. Compare. Decide.')+steps())+sec(2,'How to read the guide',lead('A study-planning sequence.','Use this as a reading order, not a published teaching timetable.')+'<div class="sequence"><p><small>01 / First pass</small>Read the field and course overview.</p><p><small>02 / Second pass</small>Compare the available subject outlines.</p><p><small>03 / Before applying</small>Verify current requirements with the institute.</p></div>'+faq(),'pale')+sec(3,'Institute facilities',lead('Campus & study support.','DITR lists these facilities. Confirm availability for your particular course before applying.')+institute_facilities())+sec(4,'Further learning',lead('Study online.','Explore lectures and readings in Student learning. The channels below were also named in the institute’s published guide.')+study_resources()+btn('Open student learning','/learn/',True),'pale')+sec(5,'Next',lead('Start with a field.')+catrows()))
page('/faculty/','Faculty & academic enquiries','Find the right academic discipline for your enquiry.',intro('Institute / 03','Faculty.','An academic enquiry directory by field. Named faculty profiles are not available in the verified institute material.',[('05','Study areas'),('IN','India')])+sec(1,'Academic enquiries',f'<div class="split">{pic("classroom","Illustrative classroom, not an actual faculty portrait")}<div>{small("Ask about your field")}<h2 class="display">Talk to the right team.</h2><p>Identify the course first, then ask the institute about the department, faculty, practical training or timetable.</p>{btn("Contact guide","/contact/",True)}</div></div>')+sec(2,'Study areas',lead('Explore by discipline.')+fieldcards()+catrows(),'pale'))
page('/admissions/','Admissions','Prepare your DITR admissions enquiry.',intro('Institute / 04','Admissions.','Review the published application steps and prepare your questions. This guide does not take applications.',[('01','Course choice'),('02','Confirm terms'),('03','Apply')])+sec(1,'Before applying',lead('Prepare your enquiry.')+priority_guides()+f'<div class="two-col"><div class="prose"><p>Choose your programme. Ask about entry requirements, required documents, current fees and the intake calendar before making a commitment.</p>{btn("View office contacts","/contact/",True)}</div>{draft()}</div>')+sec(2,'Admissions process',lead('How applications work.','The institute outlines these steps in its published guide. Confirm the current intake before you apply.')+admit_steps(),'pale')+sec(4,'Considerations',lead('Frequently asked.')+faq())+sec(3,'Intake dates',lead('Check the current intake.','The next intake date, available seats and current tuition have not been verified. The Contact page lists the admissions office if you need to confirm them.')+btn('View admissions contacts','/contact/',True)))
page('/contact/','Contact','Find the institute’s published address, phone numbers and email contacts.',intro('Institute / 06','Contact.','Academic enquiries and current admissions information belong with the institute. This guide helps you prepare for that conversation.',[('IN','Delhi, India'),('05','Academic areas')])+sec(1,'Get in touch',lead('Enquire with DITR.','The institute publishes the following office contacts. Check directly before travelling.')+institute_sections())+visit_directions()+sec(3,'Before you call',lead('Keep a checklist.')+draft(),'pale'))
tilePosts=posts
def topic(p):
 v=p["title"].lower()
 if any(t in v for t in ('nurs','pharm','medical','health','lab tech')):return 'Health sciences'
 if any(t in v for t in ('mba','management','bcom','b.com','bba','commerce')):return 'Business'
 if any(t in v for t in ('computer','mca','bca','engineering','technology')):return 'Technology'
 return 'Education'
def filters():return '<div class="topic-filters" aria-label="Journal topics">'+''.join('<button type="button" aria-pressed="'+('true' if i==0 else 'false')+'" data-topic="'+esc(t)+'">'+esc(t)+'</button>' for i,t in enumerate(['All']+sorted({topic(p) for p in posts})))+'</div>'
def card_picture(p,i):
 c=journal_covers.get(p['slug'])
 if c:return cover_figure(c)
 return pic(art(i),'Illustrative editorial image, not an institute photograph') if i<3 else ''
def journal_picture(p,i):
 c=journal_covers.get(p['slug'])
 if c:return cover_figure(c,True)
 if p['slug']=='top-d-pharma-colleges-in-delhi-ncr-with-affordable-fees-2026-guide':return dpharm_art()
 return pic(art(i),'Illustrative editorial image, not an institute photograph')
def postcards():return '<div class="article-grid">'+''.join(f'<a class="article-card" data-article-topic="{esc(topic(p))}" data-search="{esc(p["title"].lower())}" href="{post(p)}">{card_picture(p,i)}<small>{esc(p["publishedLabel"])}  /  Journal</small><h2>{esc(p["title"])} {AR}</h2></a>' for i,p in enumerate(tilePosts))+'</div>'
page('/journal/','Journal','Explore articles from the institute journal.',intro('Institute / 05','Journal.','Course choices, admissions and study routes, drawn from the DITR journal index.',[(str(len(posts)),'Journal entries'),('IN','Education')])+sec(1,'All entries',lead('Reading room.')+filters()+findbar('Search the journal',False)+postcards()))
for i,p in enumerate(posts):
 summ=sumfor(p)
 dated=p.get('publishedLabel','')
 nxt=posts[(i+1)%len(posts)]; related=sorted((a for a in posts if a['slug']!=p['slug']),key=lambda a:(topic(a)!=topic(p),(posts.index(a)-i)%len(posts)))[:3]
 pb=intro('Journal / '+dated,p['title'],'A reading guide from the institute journal. The summary below reflects the article at publication.',[], 'detail-hero')
 pb+=sec(1,'The reading room',crumbs([('Journal','/journal/'),('Article',None)])+f'<div class="story">{small("Published / "+dated)}{journal_picture(p,i)}{lead("Reading guide.")}{textblock(summ or "Only the article title and publication date were verified.")}{textblock("Source: indexed institute article." if p["slug"] in journal_extra else ("Source: publicly listed institute article." if p.get('sourceType')=='live_indexed_article' else "Source: archived institute article."))}</div>')
 pb+=journal_research(p)
 pb+=sec(2,'Keep reading',lead('Related reading.')+rows(related,'journal')+btn('Return to journal','/journal/',True),'pale')
 page(post(p),p['title'],summ or 'A reading guide to this entry in the DITR journal.',pb)
for slug,title,copy in [
 ('privacy-policy','Privacy','This independent programme guide does not collect contact details or submit enquiries. Your checklist is created in this browser and is not stored by this site. The hosting provider may process access logs under its own policy. The Directions section loads a Google Maps frame. Google receives the map request, including connection information such as your IP address; this site does not request your location. In Student learning, starting an embedded lecture connects your browser to YouTube. If you follow a reading or book link, the publisher’s privacy policy applies.'),
 ('terms-of-service','Terms of use','This guide organises publicly listed DITR programmes and journal references. Its catalogue is an educational reference, not an offer of admission or a guarantee of fees, recognition, eligibility, approval or availability. Check the current terms with the institute before acting. All generated illustrations are illustrative, not documentary photographs of DITR.')]:
 page(path('legal',slug),title,title+' for the DITR programme guide.',intro('This guide / Information',title+'.','Information about using this programme guide.')+sec(1,'Guide information','<div class="legal-tabs"><a href="/legal/privacy-policy/">Privacy policy</a><a href="/legal/terms-of-service/">Terms of use</a></div><div class="story">'+textblock(copy)+textblock('These notes describe this guide only. The institute’s own policy text has not been verified.')+'</div>'))
# Portable, indexable directory of all preserved source programme paths. No remote website is needed to render these pages.
catalogue=[{'title':x['title'],'field':x['category'],'hierarchy':x['hierarchy'],'path':course(x),'parentPath':(course(by_slug[x['parentSlug']]) if x.get('parentSlug') in by_slug else None),'entryType':(x.get('kind') or ('programme option' if x.get('parentSlug') else x.get('recordKind','programme listing'))),'officialSource':x['sourceUrl'],'overviewAvailable':(x['slug'] not in ('master-of-commerce-m-com','diet') and 'Course-specific overview' not in x.get('knownMissing',[]) and bool(details.get(x['slug'],{}).get('summary') or sumfor(x))),'syllabusPeriods':len(x['topics']),'researched':x['slug'] in research,'referenceSyllabusPeriods':len(research.get(x['slug'],{}).get('referenceTopics',[]))} for x in courses]
# Retain historical off-menu spellings without inflating the catalogue.
def write_alias(legacy,target,label):
 assert re.fullmatch(r'[a-z0-9-]+',legacy) and target.startswith('/')
 fp=OUT/legacy/'index.html';fp.parent.mkdir(parents=True,exist_ok=True)
 fp.write_text('<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+seo.alias(target)+'<script defer src="/assets/site-alias.js"></script><title>'+esc(label)+' · DITR</title></head><body><main><h1>'+esc(label)+'</h1><a data-alias-target href="'+esc(target)+'">Open the catalogue entry</a></main></body></html>')
aliases={}
for source_alias in academic['sourceAliases']:
 entry=by_slug[source_alias['canonicalSlug']];target=course(entry);aliases['/'+source_alias['sourceSlug']+'/']=target;write_alias(source_alias['sourceSlug'],target,entry['title'])
aliases['/courses/']='/programs/';write_alias('courses','/programs/','DITR course finder')
pharmacist=[by_slug[x['to']] for x in academic['crossLinks'] if x['from']=='pharmacist']
if pharmacist:page('/pharmacist/','Pharmacy pathways','The pharmacy guide links to D.Pharm and B.Pharm.',intro('Pharmacy / Pathways','Pharmacy pathways.','Choose a qualification to view its individual course guide.')+sec(1,'Programmes',rows(pharmacist)+btn('Browse pharmacy','/programs/pharmacy/',True)))
(OUT/'course-aliases.json').write_text(json.dumps(aliases,indent=2)+'\n')
(OUT/'courses.json').write_text(json.dumps(catalogue,ensure_ascii=False,indent=2)+'\n')
(OUT/'research-evidence.json').write_text(json.dumps({'courses':research,'institution':institute_research,'fees':fee_research},ensure_ascii=False,indent=2)+'\n')
for nm in ('privacy-policy','terms-of-service'):
 dest=path('legal',nm)
 if args.production_domain:
  # This domain may already serve real official policies on these paths.
  # Do not write them even as redirect pages, or silently reuse stale output.
  if (OUT/nm/'index.html').exists():raise ValueError('Existing official policy path in production output; use an empty staging directory.')
 else:write_alias(nm,dest,'Guide information')
page('/not-found/','Page not found','Return to the course guide.',intro('Page / 404','Page not found.','This address does not appear in the guide.')+sec(1,'Programme directory',btn('Browse programmes','/programs/',True)))
shutil.copyfile(OUT/'not-found/index.html',OUT/'404.html')
for d in ['fonts','media']:
 for p in (SRC/d).iterdir():
  if p.is_file():shutil.copyfile(p,A/p.name)
for f in ['site.css','site.js','site-alias.js','icon.svg']:shutil.copyfile(SRC/f,A/f)
# Course-guide UI styles are scoped to its own shared template.
with (A/'site.css').open('a', encoding='utf8') as css:css.write('\n'+(SRC/'programme-detail.css').read_text(encoding='utf8'))
# Educaare-inspired alternate visual layer; keep v19 data/route logic below it.
for layer in ('educaare-shell','educaare-interiors','educaare-home'):
 sheet=SRC/(layer+'.css')
 if sheet.is_file():
  with (A/'site.css').open('a',encoding='utf8') as css:css.write('\n'+sheet.read_text(encoding='utf8'))
 script=SRC/(layer+'.js')
 if script.is_file():
  with (A/'site.js').open('a',encoding='utf8') as js:js.write('\n'+script.read_text(encoding='utf8'))

build_learning(SRC, OUT, include_preview=False)
seo.discovery(OUT)
if args.migration_manifest:
 write_redirect_map(args.migration_manifest,OUT,courses,posts,aliases,cate,cats)
print(f'Built {sum(1 for f in OUT.rglob("index.html"))} static routes in {OUT}')
