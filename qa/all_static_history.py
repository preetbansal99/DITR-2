#!/usr/bin/env python3
"""Every physical HTML route via Python's static HEAD handler, without opening a socket.
HTML links and fragments checked; browser back-forward caching and consent screens are not simulated.
Usage: python qa/all_static_history.py dist [production_dist]
"""
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit, urljoin
from functools import lru_cache
from collections import Counter
import sys, json

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, root, pathname):
        self.directory=str(root); self.path=pathname; self.wfile=BytesIO(); self.headers={}; self.command='HEAD'; self.request_version='HTTP/1.1'
    def send_response(self, code, message=None): self.code=code; self.out={}
    def send_header(self, k,v): self.out[k.lower()]=v
    def end_headers(self): pass
    def log_message(self,*args): pass

class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.links=[];self.ids=[];self.alias='';self.scripts=[];self.has_refresh=False
    def handle_starttag(self, t, at):
        a=dict(at)
        if a.get('id'):self.ids.append(a.get('id'))
        if t=='a' and a.get('href'):
            self.links.append(a['href'])
            if 'data-alias-target' in a:self.alias=a['href']
        if t=='meta' and a.get('http-equiv','').lower()=='refresh':self.has_refresh=True
        if t=='script' and a.get('src'):self.scripts.append(a['src'])

def check(root):
    root=root.resolve()
    pages={}; graph={}; resource_edges=set(); links=set(); unknown=[]; majors=Counter();aliases={}
    for file in root.rglob('*.html'):
        f='/'+file.relative_to(root).as_posix()
        page=Page();page.feed(file.read_text());pageroute=f[:-10] if f.endswith('index.html') else f
        pages[pageroute]=page
        if page.alias:aliases[pageroute]=page.alias
    @lru_cache(None)
    def request(p):
        h=Handler(root,p);h.do_HEAD();return h.code,h.out
    for u,p in pages.items():
        for address in (u,u+'?refresh-check=1'):
            code,head=request(address);assert code==200,(address,code);assert head['content-type'].startswith('text/html'),address
        if u!='/' and u.endswith('/'):
            code,head=request(u[:-1]);assert code in (301,308) and head.get('location')==u,(u,code,head)
        if p.has_refresh:
            assert '<noscript>' in (root/(u.strip('/')+'/index.html')).read_text(),u+' has an unconditional refresh; may cause Back bounce'
        if p.alias:
            assert '/assets/site-alias.js' in p.scripts,u
            assert p.alias in pages and not pages[p.alias].alias,(u,p.alias)
        for raw in p.links:
            dest=urlsplit(urljoin('https://static.invalid'+u,raw))
            if dest.netloc!='static.invalid' or dest.scheme!='https':continue
            to=unquote(dest.path);frag=unquote(dest.fragment);links.add((u,to,frag))
            if to.rstrip('/')+'/' in pages and to not in pages:to=to.rstrip('/')+'/'
            if to not in pages:
                status,_=request(to);assert status==200,(u,raw,status)
                resource_edges.add((u,to));continue
            graph.setdefault(u,set()).add(to)
            if not frag: continue
            if to=='/learn/' and (frag.startswith('/') or frag in {'programmes','main'}):majors['learningFragments']+=1;continue
            if frag not in pages[to].ids:unknown.append((u,raw,to,frag))
    assert not unknown,unknown[:18]
    assert request('/__route_audit_does_not_exist__/')[0]==404
    # Confirm physical reachability separately from inbound edges; 404s and legacy aliases are intended direct entries.
    visited={'/'};queue=['/']
    while queue:
        for target in graph.get(queue.pop(),()):
            if target not in visited: visited.add(target);queue.append(target)
    ordinary=set(pages)-set(aliases)-{'/404.html','/not-found/','/learn/player-preview/'}
    unlinked=ordinary-visited
    print(json.dumps(dict(build=root.name,physicalHTML=len(pages),directAndRefreshHEADChecks=2*len(pages),
       directFile404Document='/404.html' in pages,unknownPathHTTP=404,aliasRedirects=len(aliases),reachableFromHome=len(visited),
       nonAliasAuxiliaryOrUnlinked=sorted(unlinked),localDistinctEdges=len(links),localFileEdges=len(resource_edges),
       inlineHashTargetsMissing=len(unknown),SPAFragmentLinksDeferred=majors['learningFragments']),indent=2))
for source in sys.argv[1:] or ['dist']:check(Path(source))
