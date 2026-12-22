"""Offline integration audit: crawl all generated local references and compare the public course directory with physical detail pages."""
import hashlib,json,re,sys
from pathlib import Path
from seo_check import canonical_local_target, known_aliases
from urllib.parse import urlsplit,unquote
from html.parser import HTMLParser
root=Path(__file__).resolve().parents[1]
dist=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist'
seo_aliases=known_aliases(dist)
courses=json.loads((dist/'courses.json').read_text())
class Tags(HTMLParser):
 def __init__(self,file):super().__init__();self.file=file;self.in_head=False;self.refs=[];self.ids=set();self.h1=0;self.scripts=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='head': self.in_head=True
  canonical=canonical_local_target(dist,self.file,a,seo_aliases) if tag=='link' and self.in_head else None
  if tag=='h1':self.h1+=1
  if 'id' in a:self.ids.add(a['id'])
  if tag=='script' and 'src' in a:self.scripts.append(a['src'])
  if tag=='meta' and a.get('http-equiv','').lower()=='refresh':
   target=re.search(r'url\s*=\s*(.+)$',a.get('content',''),re.I)
   if target:self.refs.append((tag,'refresh',target[1].strip()))
  for k in ['href','src','action','formaction','poster']:
   if k in a:self.refs.append((tag,k,canonical if canonical and k=="href" else a[k]))
 def handle_endtag(self,tag):
  if tag=="head":self.in_head=False
docs={}
for f in dist.rglob('*.html'):
 if f.is_relative_to(dist/'learn'):continue  # SPA runtime audited separately
 p=Tags(f);p.feed(f.read_text());docs[f]=p
outbound=[];broken=[];local_count=0
approved_map=json.loads((root/'source/contact-map.json').read_text()).get('embedUrl') if (root/'source/contact-map.json').exists() else None
map_count=0
approved_directions=json.loads((root/'source/contact-map.json').read_text()).get('directionsUrl')
directions_count=0
for f,p in docs.items():
 for tag,k,url in p.refs:
  u=urlsplit(url)
  if tag=='iframe' and k=='src' and f==dist/'contact/index.html' and url==approved_map:
   map_count+=1;continue
  if tag=='a' and k=='href' and f==dist/'contact/index.html' and url==approved_directions:
   directions_count+=1;continue
  if u.scheme or u.netloc:
   outbound.append((str(f.relative_to(dist)),tag,k,url));continue
  local_count+=1
  target=f if not u.path else dist/unquote(u.path.lstrip('/')) if u.path.startswith('/') else f.parent/unquote(u.path)
  if target.is_dir():target=target/'index.html'
  if not target.is_file() or (u.fragment and target in docs and unquote(u.fragment) not in docs[target].ids):broken.append((str(f.relative_to(dist)),url))
directory={url for tag,k,url in docs[dist/'programs/index.html'].refs if tag=='a'}
official=json.loads((root/'source/ditr-content.json').read_text())['courses']+json.loads((root/'source/academic-live.json').read_text())['newCourses']
expected={'/programs/'+x['categorySlug']+'/'+x['slug']+'/':x['sourceUrl'] for x in official}
problems=['Missing route: '+u for u in sorted(expected.keys()-{c['path'] for c in courses})]
for c in courses:
 url=c['path'];fp=dist/url.strip('/')/'index.html';doc=docs.get(fp)
 if url not in directory or not doc or doc.h1!=1:problems.append(url)
 elif expected.get(url)!=c['officialSource']:problems.append(url+' (source provenance missing from catalogue)')
 elif not {'section-1','section-2'}.issubset(doc.ids):problems.append(url+' (local overview or curriculum section missing)')
logo=dist/'assets/ditr-official-logo.png'
checks={'listedCourses':len(courses),'uniqueCoursePages':len({x['path'] for x in courses}),'courseOverviewCount':sum(x['overviewAvailable'] for x in courses),'courseOutlineCount':sum(bool(x['syllabusPeriods']) for x in courses),'htmlFiles':len(docs),'localLinkAndAssetReferences':local_count,'brokenLocalReferences':broken,'outboundVisitorLinksAndAssets':outbound,'unreachableOrUnsourcedCourses':problems,'approvedMapFrames':map_count,'approvedDirectionLinks':directions_count,'logoMatchesUserFile':hashlib.sha256(logo.read_bytes()).hexdigest()=='e8e46673c8f31de89ac4becb8b005faaff676ee87e3dee9126a1ff02a660d38b'}
if dist==root/'dist':(root/'qa/catalogue-results.json').write_text(json.dumps(checks,indent=2)+'\n')
print(json.dumps(checks));sys.exit(bool(outbound or broken or problems or (approved_map is not None and map_count!=1) or (approved_directions is not None and directions_count!=2) or not checks['logoMatchesUserFile'] or checks['uniqueCoursePages']!=len(courses)))
