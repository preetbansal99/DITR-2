"""Verify the researched course catalog and no fabricated publication claims in the render."""
import json
from pathlib import Path
from urllib.parse import urlsplit
from html.parser import HTMLParser

root=Path(__file__).resolve().parents[1]
courses=json.loads((root/'dist/courses.json').read_text())
evidence=json.loads((root/'dist/research-evidence.json').read_text())
records=evidence['courses']; institution=evidence['institution'];fees=evidence['fees']
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.research=[];self.legacy_hero=[];self.institution_sections=0
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'data-researched-course' in a:self.research.append(a['data-researched-course'])
        if 'data-tour-open' in a or a.get('id')=='tour' or 'hero-tile' in a.get('class','').split():self.legacy_hero.append(tag)
        if 'institute-research' in a.get('class','').split():self.institution_sections+=1
expected={r['path'].strip('/').split('/')[-1] for r in courses}
assert set(records)==expected, ('missing',sorted(expected-set(records)), 'extra',sorted(set(records)-expected))
assert set(fees).issubset(expected)
counts={'courseRecords':len(records),'durationDetails':0,'eligibilityDetails':0,'subjectLists':0,'careerLists':0,'referenceOutlines':0,'sourceCount':0,'ditrOutlineCount':sum(bool(c['syllabusPeriods']) for c in courses),'journalResearch':len(institution.get('journal',{})),'institutionSections':len(institution.get('sections',[])),'publishedFeeListings':len(fees)}
sources=set()
for c in courses:
    slug=c['path'].rstrip('/').split('/')[-1];r=records[slug]
    for field in ('overview','studyAreas','careerPaths','sources'):
        assert r[field],(slug,field)
    assert len(r['overview'].strip())>=35,slug
    for src in r['sources']:
        assert urlsplit(src['url']).scheme=='https' and src.get('title') and src.get('scope') in ('DITR','reference'),(slug,src)
        sources.add(src['url'])
    p=Page();p.feed((root/'dist'/c['path'].strip('/')/'index.html').read_text())
    assert p.research==[slug],(slug,p.research)
    counts['durationDetails']+=bool(r.get('referenceDuration'))
    counts['eligibilityDetails']+=bool(r.get('referenceEligibility'))
    counts['subjectLists']+=bool(r.get('studyAreas'))
    counts['careerLists']+=bool(r.get('careerPaths'))
    counts['referenceOutlines']+=bool(r.get('referenceTopics'))
    assert c['researched']
    if r.get('referenceTopics'):
        assert all(p.get('period') and p.get('subjects') for p in r['referenceTopics']),slug
counts['sourceCount']=len(sources)
for slug,item in fees.items():
    assert item.get('note') and item['sourceUrl'].startswith('https://ditrindia.com/') and item.get('feeText'),slug
for slug,item in institution.get('journal',{}).items():
    assert (root/'dist/journal'/slug/'index.html').exists() and item.get('paragraphs') and item.get('sources'),slug
    assert all(s['url'].startswith('https://ditrindia.com/') for s in item['sources']),slug
for route in ('','method','faculty','admissions','contact'):
    p=Page();p.feed((root/'dist'/route/'index.html').read_text())
    assert p.institution_sections==1,route
    assert not p.legacy_hero,route
(root/'qa/research-results.json').write_text(json.dumps(counts,indent=2)+'\n')
print(json.dumps(counts,indent=2))
