"""Exhaust all generated institute documents, hrefs and fragments. No network."""
import json, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links=[];self.ids=set();self.scripts=[];self.alias=None;self.refresh=False
        self.feed(path.read_text());self.close()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:self.ids.add(a['id'])
        if tag=='a' and 'href' in a:
            self.links.append(a['href'])
            if 'data-alias-target' in a:self.alias=a['href']
        if tag=='script' and 'src' in a:self.scripts.append(a['src'])
        if tag=='meta' and a.get('http-equiv','').lower()=='refresh':self.refresh=True

root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
docs={}
for f in root.rglob('*.html'):
    rel='/'+f.relative_to(root).as_posix()
    if rel.startswith('/learn/'):continue
    docs[rel.removesuffix('index.html')]=Page(f)
aliases=json.loads((root/'course-aliases.json').read_text())
for side in ('privacy-policy','terms-of-service'):
    if '/'+side+'/' in docs:aliases['/'+side+'/']='/legal/'+side+'/'
local_links=fragments=0;learning=set()
for name,page in docs.items():
    assert not page.refresh,(name,'history-unsafe refresh')
    if name in aliases:
        assert page.alias==aliases[name] and aliases[name] in docs and aliases[name] not in aliases,name
        assert page.scripts==['/assets/site-alias.js'],name
    else:
        assert page.alias is None and '/assets/site.js' in page.scripts,name
    for href in page.links:
        t=urlsplit(urljoin('https://test.invalid'+name,href))
        if t.netloc!='test.invalid':continue
        local_links+=1
        if t.path.startswith('/learn/'):
            assert t.path=='/learn/' and (root/'learn/index.html').is_file(),(name,href)
            learning.add(t.fragment);continue
        if t.path in docs:
            if t.fragment:
                assert unquote(t.fragment) in docs[t.path].ids,(name,href)
                fragments+=1
        else:assert (root/unquote(t.path.lstrip('/'))).is_file(),(name,href)
assert learning=={'','/courses/gnm','/courses/bsc','/courses/mlt','/courses/dpharm'},learning
assert '/pharmacist/' in docs['/programs/pharmacy/'].links,'pathways missing from pharmacy directory'
assert {u for u in docs['/pharmacist/'].links if u.startswith('/programs/pharmacy/') and u!='/programs/pharmacy/'}=={'/programs/pharmacy/d-pharma/','/programs/pharmacy/b-pharma/'}
assert (root/'assets/site-alias.js').is_file()
print(json.dumps(dict(marketing_documents=len(docs),ordinary_pages=len(docs)-len(aliases),alias_pages=len(aliases),local_links=local_links,static_fragment_links=fragments,learning_crosslink_destinations=len(learning))))
