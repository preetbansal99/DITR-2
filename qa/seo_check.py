"""Offline full-tree SEO readiness audit. Default is private preview; opt in
to auditing official-domain output via: qa/seo_check.py <dir> --production."""
import argparse
import json
import re
from pathlib import Path
from html import unescape
from html.parser import HTMLParser
from urllib.robotparser import RobotFileParser
from urllib.parse import urljoin, urlsplit
from collections import deque
import xml.etree.ElementTree as ET

ORIGIN = "https://ditrindia.com"
EXTRA_ALIASES = {'/privacy-policy/':'/legal/privacy-policy/', '/terms-of-service/':'/legal/terms-of-service/'}

# Independent regression signals for what a prospective student can actually
# learn on each priority page. Not an instruction to assert public rankings.
FLAGSHIP_TOPICS = {
    'gnm-general-nursing-and-midwifery':(('gnm nursing course in delhi','eligibility','fees','admissions'),('general nursing and midwifery','three-year','class 12','delhi enquiry')),
    'b-sc-nursing':(('basic b.sc. nursing','class 12'),('science','post basic')),
    'diploma-in-medical-lab-technology':(('dmlt','class 12 pcb','two-year'),('physics, chemistry and biology','not a current admission offer')),
    'bmlt-bachelor-in-medical-lab-technology':(('b.mls','four-year','lateral entry'),('50%','semester 3','archived bmlt')),
    'd-pharma':(('d.pharm','practical training'),('500 hours','pharmacy council of india')),
}

def route_of(file, root):
    name='/'+file.relative_to(root).as_posix()
    return name[:-len('index.html')] if name.endswith('/index.html') else name

def known_aliases(root):
    return {**json.loads((root/'course-aliases.json').read_text()), **EXTRA_ALIASES}

def canonical_local_target(root, file, attrs, aliases):
    """One exact same-origin non-navigable head tag; no queries, fragments,
    alternative hosts, ports, userinfo, network paths or redirect chains."""
    if set(attrs)!={'rel','href'} or attrs['rel']!='canonical':
        return None
    u=route_of(file,root)
    target=aliases.get(u,u)
    if u in ('/404.html','/not-found/') or attrs['href']!=ORIGIN+target:
        return None
    if not re.fullmatch(r'/(?:[a-z0-9-]+/)*',target): return None
    return target if (root/target.strip('/')/'index.html').is_file() else None

class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.head=False;self.meta={};self.can=[];self.ld=None;self.graph=[];self.dupes=[];self.h1=0;self.facts=[];self.title='';self.in_title=False;self.title_count=0;self.svg_depth=0;self.hrefs=[];self.archives=[];self.qa_rows=[];self.qa_segment=None;self.qa_active=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=='details' and 'data-programme-question' in a:
            assert not self.qa_active,'Nested programme question';assert 'hidden' not in a and a.get('aria-hidden')!='true'
            self.qa_active=True;self.qa_rows.append({'question':'','answer':''})
        if self.qa_active and tag in ('summary','p'):
            assert 'hidden' not in a and a.get('aria-hidden')!='true'
            self.qa_segment='question' if tag=='summary' else 'answer'
        if tag=='svg':self.svg_depth+=1
        if tag=='title' and not self.svg_depth:self.title_count+=1
        if tag=='head':self.head=True
        if tag=='a' and a.get('href') and 'nofollow' not in a.get('rel','').lower().split():self.hrefs.append(a['href'])
        if tag=='h1':self.h1+=1
        if tag=='details' and a.get('data-course-historical'):self.archives.append(a['data-course-historical'])
        if a.get('data-course-verification'):self.facts.append(a['data-course-verification'])
        if not self.head:return
        if tag=='title' and not self.svg_depth:self.in_title=True
        if tag=='meta':
            k=(a.get('name') or a.get('property') or '').lower()
            if k:
                if k in self.meta:self.dupes.append(k)
                self.meta[k]=a.get('content','')
        if tag=='link' and 'canonical' in a.get('rel','').lower().split():self.can.append(a)
        if tag=='script' and a.get('type')=='application/ld+json':self.ld=[]
    def handle_data(self,s):
        if self.ld is not None:self.ld.append(s)
        if self.in_title:self.title+=s
        if self.qa_active and self.qa_segment:self.qa_rows[-1][self.qa_segment]+=s
    def handle_endtag(self,tag):
        if tag in ('summary','p'):self.qa_segment=None
        if self.qa_active and tag=='details':self.qa_active=False;self.qa_segment=None
        if tag=='head':self.head=False
        if tag=='title' and not self.svg_depth:self.in_title=False
        if tag=='svg' and self.svg_depth:self.svg_depth-=1
        if tag=='script' and self.ld is not None:
            self.graph.append(json.loads(''.join(self.ld)));self.ld=None

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('output',type=Path,nargs='?',default=Path(__file__).resolve().parents[1]/'dist')
    ap.add_argument('--production',action='store_true')
    args=ap.parse_args();root=args.output.resolve()
    # Learning is a private-by-design SPA: no static H1/canonical/schema.
    # Its noindex and all routes are verified by the dedicated learning QA.
    files=sorted(f for f in root.rglob('*.html') if not f.is_relative_to(root/'learn'));assert files
    learn=root/'learn/index.html'
    if learn.is_file():
        p=Page();p.feed(learn.read_text());p.close()
        assert p.meta.get('robots')=='noindex, nofollow' and not p.can and not p.graph, 'Learning must not be indexed or advertise official programme claims'
        raw=learn.read_text()
        assert 'data-private-crop-preview' not in raw, 'Public export must never activate the private crop marker'
    demo=root/'learn/player-preview/index.html'
    if args.production:
        assert not (root/'learn/player-preview').exists(), 'Private native player demo leaked into public staging'
    elif demo.is_file():
        dp=Page();dp.feed(demo.read_text());dp.close()
        assert dp.meta.get('robots')=='noindex, nofollow' and not dp.can and not dp.graph, 'Private player demo must not be indexed'
    aliases=known_aliases(root);eligible=set();excluded=set();facts=[];guide_titles=set();guide_descriptions=set();guide_urls={};graph={}
    sitemap=root/'sitemap.xml';robot=(root/'robots.txt').read_text()
    robots=RobotFileParser();robots.parse(robot.splitlines())
    assert sitemap.is_file()==args.production
    if args.production:
        assert not any((root/u.strip('/')/'index.html').exists() for u in ['/apply-for-admission/','/terms-of-service/','/privacy-policy/']), 'Preserve live admissions and official policies'
    for user in ('Googlebot','bingbot','OAI-SearchBot','PerplexityBot','Claude-SearchBot'):
        assert robots.can_fetch(user,ORIGIN+'/programs/')==args.production,user
    for user in ('GPTBot','ClaudeBot'): assert not robots.can_fetch(user,ORIGIN+'/programs/'),user
    sources=Path(__file__).resolve().parents[1]/'source'
    source_facts=json.loads((sources/'geo-course-facts.json').read_text())['courses']
    catalogue={c['path']:c for c in json.loads((root/'courses.json').read_text())}
    # Enforce exactly the parent catalogue, not every derived option; origin
    # paths and metadata are tested independently of the HTML writer.
    slug_for=lambda u:u.strip('/').rsplit('/',1)[-1]
    parents={slug_for(u) for u,c in catalogue.items() if not c['parentPath']}
    supplemental={}
    for fn in ('search-intent-health.json','search-intent-distance.json','search-intent-other.json'):
        data=json.loads((sources/fn).read_text());assert not set(data)&set(supplemental),(fn,'duplicate slug')
        supplemental.update(data)
    assert set(supplemental)==parents-set(source_facts),(parents-set(source_facts)-set(supplemental),set(supplemental)-parents)
    file_courses=set();all_titles=set();all_descriptions=set();question_count=0;answer_count_by_page={}

    for f in files:
        raw=f.read_text();p=Page();p.feed(raw);p.close();u=route_of(f,root)
        assert p.h1==1 and p.title.strip() and p.title_count==1 and not p.dupes,(u,p.title_count,p.dupes)
        graph[u]=set()
        for href in p.hrefs:
            link=urlsplit(urljoin(ORIGIN+u,href))
            if link.scheme=='https' and link.netloc=='ditrindia.com' and link.path!=u: graph[u].add(link.path)
        if u in catalogue:
            course_slug=slug_for(u);file_courses.add(u);title=p.title.casefold();desc=p.meta.get('description','').casefold()
            assert title and desc and title not in all_titles and desc not in all_descriptions,(u,'not unique course metadata',title,desc)
            all_titles.add(title);all_descriptions.add(desc)
            if course_slug in parents:
                if course_slug in source_facts:
                    entries=source_facts[course_slug]['searchAnswers'];assert len(entries)>=2,u
                else:
                    data=supplemental[course_slug];entries=data['questions'];assert entries and data['evidence'],u
                    for ref in data['evidence']:
                        assert all(ref[k] and ref[k] in unescape(raw) for k in ('title','url','scope')),(u,'missing answer provenance')
                assert p.qa_rows==entries and len({x['question'].casefold() for x in entries})==len(entries),(u,'mismatched or repeated visible answers')
                question_count+=len(entries);answer_count_by_page[u]=len(entries)
                if course_slug=='gnm-general-nursing-and-midwifery':
                    assert len(entries)>=9 and any('result' in q['question'].lower() and 'admit card' in q['question'].lower() for q in entries),u
            else:assert not p.qa_rows,(u,'parent questions repeated on an option')
        else:assert not p.qa_rows,(u,'course questions on non-course page')
        assert p.archives==p.facts,(u,'missing or duplicate local historical record')
        if p.facts:
            historic=source_facts[p.facts[0]]['historicalRecord']
            assert all(historic[key] in unescape(raw) for key in ('checkedOn','originalUrl','summary')),(u,'incomplete provenance panel')
            assert historic['originalUrl'] not in p.hrefs and 'Historical DITR record (not an admissions offer)' in raw,u
            guide_urls[p.facts[0]]=u
            slug=p.facts[0];assert p.facts==[slug] and slug in FLAGSHIP_TOPICS,u
            title_bits,desc_bits=FLAGSHIP_TOPICS[slug];title=p.title.casefold();desc=p.meta['description'].casefold()
            assert all(x in title for x in title_bits) and all(x in desc for x in desc_bits),(u,title,desc)
            assert not re.search(r'\b(?:best|guaranteed|top-ranked)\b',title+' '+desc),u
            assert title not in guide_titles and desc not in guide_descriptions,u
            guide_titles.add(title);guide_descriptions.add(desc)
        robots_tag=p.meta['robots']
        facts.extend(p.facts)
        if not args.production:
            assert robots_tag=='noindex, nofollow' and not p.can and not p.graph and 'og:url' not in p.meta,u
            continue
        if u in ('/404.html','/not-found/'):
            assert robots_tag.startswith('noindex') and not p.can,u
            continue
        assert len(p.can)==1 and canonical_local_target(root,f,p.can[0],aliases),u
        if u in aliases:
            assert robots_tag.startswith('noindex') and not p.graph,u
            continue
        assert p.meta['description'] and p.meta['og:title']==p.title and p.meta['og:description']==p.meta['description'],u
        assert p.meta['og:url']==ORIGIN+u and p.meta['og:image']==ORIGIN+'/assets/ditr-official-logo.png',u
        assert len(p.graph)==1 and p.graph[0]['@context']=='https://schema.org',u
        g=p.graph[0]['@graph']; types={n['@type']:n for n in g}
        assert not set(types)-{'Organization','BreadcrumbList','WebPage','ContactPage','CollectionPage','WebSite'},u
        if u in ('/','/contact/'):
            org=types['Organization'];assert org['name']=='Delhi Institute of Technology & Research' and '110093' in org['address']
        if u!='/':
            crumbs=types['BreadcrumbList']['itemListElement'];assert len(crumbs)>=2
            assert [e['position'] for e in crumbs]==list(range(1,len(crumbs)+1))
            assert crumbs[0]['item']==ORIGIN+'/' and crumbs[-1]['item']==ORIGIN+u
            assert all(x['item'].startswith(ORIGIN+'/') and (root/x['item'][len(ORIGIN):].strip('/')/'index.html').is_file() for x in crumbs),u
        if robots_tag.startswith('index,'):eligible.add(ORIGIN+u)
        elif robots_tag.startswith('noindex,'):excluded.add(u)
        else:raise AssertionError((u,robots_tag))
        if p.facts: assert ORIGIN+u in eligible,u
    assert file_courses==set(catalogue) and len(answer_count_by_page)==len(parents)
    print(f'{len(catalogue)} unique course titles and descriptions; {len(parents)} parent guides render {question_count} source-matched answers; {len(catalogue)-len(parents)} option pages have no cloned FAQ.')
    expected=set(source_facts)
    assert set(facts)==expected and len(facts)==len(expected),(facts,expected)
    for route in ('/','/admissions/'):
        assert set(guide_urls.values())<=graph[route],(route,'missing direct course links',set(guide_urls.values())-graph[route])
    lab=guide_urls['diploma-in-medical-lab-technology'];degree=guide_urls['bmlt-bachelor-in-medical-lab-technology']
    assert degree in graph[lab] and lab in graph[degree],'Lab diploma/degree guides not connected'
    assert '/programs/pharmacy/' in graph[guide_urls['d-pharma']],'No route to the complete pharmacy directory'
    if args.production:
        assert '/pharmacist/' in excluded and ORIGIN+'/pharmacist/' not in eligible
        assert 'Sitemap: '+ORIGIN+'/sitemap.xml' in robot and eligible and excluded
        locs=[a.text for a in ET.parse(sitemap).findall('{*}url/{*}loc')]
        assert len(set(locs))==len(locs) and set(locs)==eligible
        # Follow only real static anchors, starting on the homepage. Indexable
        # guides should not depend on a sitemap, alias or noindex hub for discovery.
        live={urlsplit(x).path for x in locs};seen=set();q=deque(['/'])
        while q:
            node=q.popleft()
            if node in seen:continue
            seen.add(node);q.extend((graph[node] & live) - seen)
        assert seen==live,('sitemap pages unreachable via indexable pages',live-seen)
        print(f'Production: all {len(live)} sitemap routes reachable by HTML links; home and admissions link to all {len(guide_urls)} priority guides.')
        print(f'Production: {len(eligible)} canonical, index-eligible URLs in sitemap; {len(excluded)} deliberately excluded normal pages.')
    else:assert 'sitemap:' not in robot.lower()
    print(f'PASS: {len(files)} HTML files, {len(facts)} sourced flagship study guides. No external indexing or ranking is asserted.')

if __name__=='__main__':main()
