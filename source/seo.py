"""Build-time metadata only; does not publish, submit URLs or change a domain.

Private preview: python -B source/build.py
Production staging: python -B source/build.py --production-domain https://ditrindia.com --output-dir /tmp/ditr-production
Test either tree: python -B qa/seo_check.py <output-dir> [--production]
Serve the production tree only on the official domain after owner/content review;
preserve real HTTP 404 statuses for unknown URLs, and configure server-side 301s
for legacy aliases before launch. The static alias page preserves query and fragment with location.replace; without scripts it offers a normal link.
Crawling and sitemaps confer eligibility, not ranking or evidence of recognition.
"""
import argparse
import html
import json
from pathlib import Path
import re
from collections import defaultdict
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

OFFICIAL = "https://ditrindia.com"
SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"


# These are summaries of the five visible, source-checked answers, not new
# eligibility, affiliation or fee claims. Keep the enquiry office distinct
# from the teaching institution. An engine can rewrite its displayed snippet.
FLAGSHIP_SEARCH_COPY = {
    'gnm-general-nursing-and-midwifery': (
        'GNM Nursing Course in Delhi: Eligibility, Fees & Admissions | DITR',
        'General Nursing and Midwifery is a three-year diploma. Check Class 12 eligibility and the syllabus. DITR’s Delhi enquiry guide explains which school and fees to verify.'),
    'b-sc-nursing': (
        'Basic B.Sc. Nursing: Class 12 eligibility, college and fee checks | DITR',
        'Basic B.Sc. Nursing requires Class 12 science with English on the standard route. Compare the four-year degree with Post Basic Nursing and see which college, clinical postings and fees to verify.'),
    'diploma-in-medical-lab-technology': (
        'DMLT course: Class 12 PCB eligibility and two-year diploma | DITR',
        'Diploma in Medical Laboratory Technology: the national curriculum specifies two years after Class 12 physics, chemistry and biology. DITR’s older Class 10 listing is not a current admission offer.'),
    'bmlt-bachelor-in-medical-lab-technology': (
        'BMLT course and B.MLS: four-year degree and DMLT lateral entry | DITR',
        'Compare DITR’s archived BMLT listing with the national Bachelor of Medical Laboratory Science framework: four years, with semester 3 entry for eligible DMLT holders with at least 50%.'),
    'd-pharma': (
        'D.Pharm course: eligibility and practical training | DITR',
        'For the Diploma in Pharmacy, the Pharmacy Council of India sets two academic years and 500 hours of practical training. Check the Class 12 subjects required and how to verify the college for your intake.'),
}


def options(default_output):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--production-domain', choices=[OFFICIAL], help='Opt in to indexing on the official origin only. Omit for private preview.')
    ap.add_argument('--output-dir', type=Path, default=default_output, help='Directory for the built site, defaults to dist/.')
    ap.add_argument('--migration-manifest',type=Path,help='Write a proposed, review-only redirect JSON outside the served output tree.')
    args=ap.parse_args()
    if args.production_domain and (args.output_dir.resolve()==default_output.resolve() or args.output_dir.resolve().is_relative_to(default_output.resolve())):
        ap.error('Production requires --output-dir outside the private preview dist/.')
    return args


class Metadata:
    def __init__(self, origin, institution, contact, categories, courses):
        if origin not in (None, OFFICIAL):
            raise ValueError('Unknown canonical domain')
        self.origin = origin
        self.identity = institution
        self.contact = contact
        self.categories = {'/programs/'+c['slug']+'/': c['title'] for c in categories}
        self.courses = {'/programs/'+c['categorySlug']+'/'+c['slug']+'/': c for c in courses}
        self.parent = {c['slug']: (c['title'], u) for u, c in self.courses.items()}
        self.indexable = set()
        self.flagships = set()
        self.journal = {}
        self.search_intent = {}
        self.has_children={c.get('parentSlug') for c in courses if c.get('parentSlug')}


    def alias(self, target):
        robots = 'noindex, follow' if self.origin else 'noindex, nofollow'
        tag = f'<meta name="robots" content="{robots}">'
        return tag + (f'<link rel="canonical" href="{html.escape(self.origin+target, quote=True)}">' if self.origin else '')

    def _breadcrumbs(self, route, title):
        trail = [('Home', '/')]
        c = self.courses.get(route)
        if route.startswith('/programs/') and route != '/programs/':
            trail.append(('Programmes','/programs/'))
            if c:
                path = '/programs/'+c['categorySlug']+'/'
                trail.append((self.categories[path], path))
                if c.get('parentSlug') in self.parent:
                    trail.append(self.parent[c['parentSlug']])
        elif route.startswith('/journal/') and route != '/journal/':
            trail.append(('Journal','/journal/'))
        if route != '/':
            trail.append((title, route))
        return trail

    def _organization(self):
        # Present only on contact/home: published facts, no awarded qualification,
        # branch count, accreditation, availability, ratings or invented reviews.
        data = self.contact
        return {'@type':'Organization', '@id':self.origin+'/#organization',
                'name':self.identity['name'], 'alternateName':self.identity['shortName'],
                'url':self.origin+'/', 'logo':self.origin+'/assets/ditr-official-logo.png',
                'address':data['address'], 'telephone':data['phones'][0]['display']}

    def eligibility(self, route):
        # Pharmacy pathways is a preserved two-link legacy menu, not a
        # separate destination for search from the complete pharmacy directory.
        if route in ('/not-found/', '/404.html', '/pharmacist/'): return False
        if route in self.courses:
            course = self.courses[route]
            # Parent-specific evidence only; no indexing hundreds of duplicated
            # specializations or treating a generic reference syllabus as DITR's.
            if course['slug'] in self.flagships: return True
            return not course.get('parentSlug') and bool(course.get('topics')) and (course.get('archivedText') or course.get('sourceStatus') == 'documented_on_public_source')
        if route in self.journal:
            p=self.journal[route]
            # No title-only archive pages or promotional admissions/college
            # rankings as current recommendations.
            return bool(p.get('summary')) and not re.search(r'\b(?:best|top|admissions? open)\b',p['title'],re.I)
        if route in self.categories: return True
        return route in ('/', '/programs/', '/journal/', '/contact/', '/admissions/', '/method/')

    def course_copy(self, c, title, desc):
        if c['slug'] in self.flagships and c['slug'] in FLAGSHIP_SEARCH_COPY:
            return FLAGSHIP_SEARCH_COPY[c['slug']]
        clean=' '.join(desc.split())
        parent=self.parent.get(c.get('parentSlug'))
        if parent:
            kind=c.get('kind') or 'programme option'
            kind={'second-year specialization':'second-year specialisation','specialization':'specialisation'}.get(kind,kind)
            label=kind if kind!='programme option' else 'study option'
            if label in title.casefold(): heading=title+' | DITR'
            else: heading=f'{title}: {label} | DITR'
            stem=f'{title}: {label} listed under {parent[0]}.'
            # Compact generated introductions restate the same relationship; do not
            # repeat them, or promote a parent curriculum as an option-specific one.
            repeats=(not clean or title.casefold() in clean.casefold() or clean.startswith(('A second-year specialization','A course listed in the ')))
            if repeats:
                extra={'branch':'Compare the listed branches and check the campus and awarding institution.',
                       'entry route':'Check which prior qualification the awarding institution accepts for this route.',
                       'second-year specialisation':'Compare the specialisation choices in the published MBA outline.'}.get(label,'Check the parent programme and the exact qualification attached to this option.')
            else: extra=clean
            return heading,stem+' '+extra
        # PGDCA is genuinely the same qualification in two source entries. The
        # second record describes its semester sequence, not a different degree.
        # Titles name a real decision that is actually answered on this page,
        # keeping similar options distinct without appending a geographic claim.
        qs=self.search_intent.get(c['slug'],{}).get('questions',[])
        query=' '.join(q['question'] for q in qs).casefold()
        intent_label=next((label for pattern,label in (
            (r'\b(lateral|credit transfer|direct entry)\b','entry and credit transfer'),
            (r'\b(subjects?|syllabus|curriculum|modules?)\b','subjects and study guide'),
            (r'\b(practical|hospital|fieldwork|clinical|internship)\b','practical training'),
            (r'\b(approved|approval|recognition|recognised|accredited|accreditation|registration)\b','recognition checks'),
            (r'\b(eligibility|eligible|qualifications?)\b','eligibility guide'),
            (r'\b(fee|fees|cost)\b','fees to verify'),
        ) if re.search(pattern,query)),None)
        if c.get('recordKind')=='alternate guide to same named qualification': label='semester outline'
        elif c.get('entryOptions'):label='entry routes compared'
        elif c.get('topics'):label='subjects and course outline'
        elif c['slug'] in self.has_children:label='listed branches and options'
        elif c.get('focusAreas'):label='subjects and study guide'
        elif intent_label:label=intent_label
        else:label='course guide'
        if not clean or clean.startswith(('A course listed in the ','Listed in the public academic page index')):
            if qs:clean=qs[0]['answer']
            else:clean=f'Read the {c["category"]} catalogue entry and check which institution offers the qualification.'
        summary=clean if clean.casefold().startswith(title.casefold()+' ') else f'{title}: {clean}'
        return f'{title}: {label} | DITR',summary

    def head(self, route, title, description):
        esc = lambda x: html.escape(x, quote=True)
        no_page = route in ('/not-found/', '/404.html')
        name = title + ' · DITR India'
        desc = ' '.join(description.split())
        c = self.courses.get(route)
        if c:name,desc=self.course_copy(c,title,desc)
        if route == '/':
            name = 'Delhi Institute of Technology & Research (DITR) | Programme Guide'
            desc = 'Explore nursing, paramedical, pharmacy and other study routes listed by Delhi Institute of Technology & Research. Find course information and the Delhi admissions office.'
        elif route == '/contact/':
            name = 'Contact DITR | Nathu Colony, Delhi'
            desc = 'Find the DITR office in Nathu Colony, Delhi 110093. See published phone numbers, admissions email and Google Maps directions.'
        desc = desc or f'{title} in the DITR India programme guide.'
        # Metadata should be useful even with long archive summaries; keep complete words.
        if len(desc) > 220: desc = desc[:219].rsplit(' ', 1)[0] + '…'
        eligible = self.eligibility(route)
        robots = ('index, follow' if eligible else 'noindex, follow') if self.origin and not no_page else 'noindex, nofollow'
        head = [f'<title>{esc(name)}</title>', f'<meta name="description" content="{esc(desc)}">', f'<meta name="robots" content="{robots}">']
        if not self.origin or no_page:
            return ''.join(head)
        if eligible: self.indexable.add(route)
        url = self.origin+route
        head.append(f'<link rel="canonical" href="{esc(url)}">')
        og = {'og:title': name, 'og:description': desc, 'og:url': url, 'og:type': 'website',
              'og:locale':'en_IN', 'og:site_name':'DITR India',
              'og:image':self.origin+'/assets/ditr-official-logo.png', 'og:image:alt':self.identity['name']+' logo'}
        head.extend(f'<meta property="{k}" content="{esc(v)}">' for k,v in og.items())
        page_type = 'ContactPage' if route == '/contact/' else 'CollectionPage' if route in self.categories or route in ('/programs/','/journal/') else 'WebPage'
        web = {'@type': page_type, '@id': url+'#page', 'url':url, 'name':title,
               'description':desc,'inLanguage':'en-IN','isPartOf':{'@id':self.origin+'/#website'}}
        graph = [web]
        if route in ('/', '/contact/'):
            graph.append(self._organization())
            web['about'] = {'@id':self.origin+'/#organization'}
        if route == '/':
            graph.append({'@type':'WebSite','@id':self.origin+'/#website','url':url,'name':'DITR India','inLanguage':'en-IN'})
        else:
            web['breadcrumb'] = {'@id':url+'#breadcrumb'}
            trail = self._breadcrumbs(route, title)
            graph.append({'@type':'BreadcrumbList','@id':url+'#breadcrumb','itemListElement':[
                {'@type':'ListItem','position':i,'name':label,'item':self.origin+p}
                for i,(label,p) in enumerate(trail,1)]})
        # A published course listing is not evidence that DITR is the teaching
        # or awarding institution, including when it names a partner institution.
        # JSON in raw-text script nodes must not be able to terminate the element.
        data = json.dumps({'@context':'https://schema.org','@graph':graph},ensure_ascii=True,separators=(',',':')).replace('<',r'\u003c').replace('>',r'\u003e').replace('&',r'\u0026')
        head.append('<script type="application/ld+json">'+data+'</script>')
        return ''.join(head)

    def discovery(self, out):
        sitemap = out/'sitemap.xml'
        if not self.origin:
            (out/'robots.txt').write_text('User-agent: *\nDisallow: /\n',encoding='utf-8')
            sitemap.unlink(missing_ok=True)
            return
        # Explicitly permit verified search bots. Keep separate OpenAI/Anthropic
        # training crawlers out by default. Google-Extended ties Gemini grounding to
        # training: it inherits the public default; the owner can decide separately.
        search_agents=('Googlebot','bingbot','OAI-SearchBot','PerplexityBot','Claude-SearchBot')
        search=''.join('User-agent: '+ua+'\n' for ua in search_agents)+'Allow: /\n'
        training='User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n'
        (out/'robots.txt').write_text(search+'\n'+training+'\nUser-agent: *\nAllow: /\n\nSitemap: '+self.origin+'/sitemap.xml\n',encoding='utf-8')
        root = ET.Element('urlset', {'xmlns': SITEMAP_NS})
        for route in sorted(self.indexable):
            ET.SubElement(ET.SubElement(root,'url'),'loc').text = self.origin+route
        ET.indent(root)
        ET.ElementTree(root).write(sitemap, encoding='utf-8', xml_declaration=True)


def question_rows(slug, entries):
    if not entries or any(not isinstance(q,dict) or not all(isinstance(q.get(k),str) and q[k].strip() for k in ('question','answer')) for q in entries):
        raise ValueError('Missing published questions or answers for '+slug)
    if len({q['question'].strip().casefold() for q in entries})!=len(entries):
        raise ValueError('Repeated question in '+slug)
    esc=lambda x: html.escape(x,quote=True)
    gnm=slug=='gnm-general-nursing-and-midwifery'
    anchor='gnm-questions' if gnm else 'programme-questions'
    title='GNM course questions' if gnm else 'Course questions'
    return ('<section aria-labelledby="'+anchor+'"><h3 id="'+anchor+'">'+title+'</h3>'+
            ''.join('<details class="research-sources" data-programme-question="'+esc(slug)+'"'+(' data-gnm-question' if gnm else '')+
                    '><summary>'+esc(q['question'])+'</summary><p>'+esc(q['answer'])+'</p></details>' for q in entries)+'</section>')

def evidence_li(entry):
    url=entry['url'];parts=urlsplit(url)
    if parts.scheme!='https' or not parts.hostname or parts.username or parts.password:
        raise ValueError('Invalid evidence URL')
    esc=lambda x:html.escape(x,quote=True)
    return ('<li><strong>'+esc(entry['title'])+'</strong> · '+esc(entry['scope'])+
            '<br><span style="overflow-wrap:anywhere">'+esc(url)+'</span></li>')

def intent_panel(slug, record):
    if not record['evidence']: raise ValueError('Missing evidence for '+slug)
    return ('<div class="research-content" data-course-intent="'+html.escape(slug,quote=True)+'">'+
            question_rows(slug,record['questions'])+
            '<details class="research-sources"><summary>Sources for these answers</summary><ul>'+
            ''.join(evidence_li(ref) for ref in record['evidence'])+'</ul></details></div>')

def facts_panel(slug, facts):
    d=facts['courses'][slug]
    esc=lambda x: html.escape(x, quote=True)
    history=d['historicalRecord']
    source=history['originalUrl'];checked=history['checkedOn'];summary=history['summary']
    if not (re.fullmatch(r'https://ditrindia\.com/[a-z0-9-]+/',source) and source in {x['url'] for x in d['evidence']}
            and re.fullmatch(r'\d{4}-\d{2}-\d{2}',checked) and summary.strip()):
        raise ValueError('Missing or unverified historical listing for '+slug)
    archive=('<details data-course-historical="'+esc(slug)+'"><summary>Historical DITR record (not an admissions offer)</summary>'
             '<p>'+esc(summary)+'</p><p>Checked '+esc(checked)+' · Original address: '
             '<span style="overflow-wrap:anywhere">'+esc(source)+'</span></p></details>')
    practical=d.get('practicalNextStep','')
    next_step='<p>'+esc(practical)+'</p>' if practical else ''
    questions=question_rows(slug,d['searchAnswers']) if d.get('searchAnswers') else ''
    # No duplicate first-party citation; the dated historical section already contains it.
    items=[evidence_li(src) for src in d['evidence'] if src['url']!=source]
    return ('<section class="research-content" data-course-verification="'+esc(slug)+'"><h2>'+esc(d['question'])+'</h2><p>'+esc(d['answer'])+'</p>'+
            '<aside class="source-note"><strong>Before you apply</strong><p>'+esc(d['verifyBeforeApplying'])+'</p>'+next_step+'</aside>'+questions+
            '<details class="research-sources"><summary>Sources and date checked</summary><p>Sources checked: '+esc(facts['checkedOn'])+
            '.</p><ul>'+''.join(items)+'</ul>'+archive+'</details></section>')


def write_redirect_map(file, out, courses, posts, aliases, cate, categories):
    if file.resolve().is_relative_to(out.resolve()):
        raise ValueError('Keep proposed host redirect rules outside the served tree.')
    potential=defaultdict(set)
    def propose(source,target):
        p=urlsplit(source)
        if p.scheme!='https' or p.netloc!='ditrindia.com' or p.query or p.fragment: return
        if not re.fullmatch(r'/(?:[a-z0-9-]+/)+',p.path): return
        if re.search(r'/(?:wp-(?:admin|content|includes|json)|account|my-account|payment|checkout|students?|student-portal|login|register)(?:/|$)',p.path):return
        if p.path!=target: potential[p.path].add(target)
    for c in courses:
        if not c.get('parentSlug'): propose(c['sourceUrl'],'/programs/'+c['categorySlug']+'/'+c['slug']+'/')
    for p in posts: propose(p['sourceUrl'],'/journal/'+p['slug']+'/')
    for c in categories:
        if c.get('sourceUrl'):propose(c['sourceUrl'],cate(c))
    for u,t in aliases.items():propose(OFFICIAL+u,t)
    # The original admission application and legal policies are not equivalent
    # to this guide's informational enquiry/terms pages; preserve them at launch.
    for u,t in [('/contact-us/','/contact/'),('/blog/','/journal/')]:
        propose(OFFICIAL+u,t)
    redirects={}
    for old,targets in sorted(potential.items()):
        if len(targets)!=1:continue
        target=next(iter(targets))
        if target=='/' or not (out/target.strip('/')/'index.html').is_file():continue
        # Never shadow a real new content route; aliases are safe exceptions.
        if (out/old.strip('/')/'index.html').is_file() and old not in set(aliases)|{'/privacy-policy/','/terms-of-service/'}:continue
        redirects[old]=target
    result={'formatVersion':1,'status':'proposed; owner must review against live URLs; no changes have been applied','suggestedStatus':301,
            'origin':OFFICIAL,'redirects':redirects,'preserveOriginals':['/apply-for-admission/','/privacy-policy/','/terms-of-service/'],'ambiguousSkipped':{s:sorted(ts) for s,ts in potential.items() if len(ts)>1}}
    file.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
