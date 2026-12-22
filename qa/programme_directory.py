"""Validate grouped programme index, direct links, and filter hooks from emitted HTML."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import json, sys

root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
entries=json.loads((root/'courses.json').read_text())
class Page(HTMLParser):
    def __init__(self,file):
        super().__init__()
        self.rows=[]; self.links=set(); self.groups=0; self.controls=Counter(); self.ids=set()
        self.feed(file.read_text())
    def handle_starttag(self,t,attrs):
        a=dict(attrs)
        if t=='a' and a.get('href'):self.links.add(a['href'])
        if t=='a' and 'data-search' in a:self.rows.append((a.get('href'),a.get('data-filter'),a['data-search']))
        if 'data-directory-group' in a:self.groups+=1
        if 'id' in a:self.ids.add(a['id'])
        for k in ['data-search-input','data-field','data-match','data-reset-filters','data-group-count']:
            if k in a:self.controls[k]+=1
expected={e['path'] for e in entries}
directory=Page(root/'programs/index.html')
assert len(directory.rows)==len(expected)==155
assert {x[0] for x in directory.rows}==expected
assert all(x[1] and x[2] for x in directory.rows)
assert directory.groups>=5
assert all(directory.controls[k]==1 for k in ['data-search-input','data-field','data-match','data-reset-filters'])
assert {'section-1','section-2','section-3'}<=directory.ids
for field in sorted({x[1] for x in directory.rows}):
    catpath='/programs/'+field+'/'
    cat=Page(root/catpath.strip('/')/'index.html')
    assert catpath in directory.links
    category={e['path'] for e in entries if e['path'].startswith(catpath)}
    assert len(cat.rows)==len(category) and {x[0] for x in cat.rows}==category
    assert cat.controls['data-search-input']==cat.controls['data-match']==cat.controls['data-reset-filters']==1
    assert {'section-1','section-2'}<=cat.ids
print(json.dumps({'programmeEntries':len(expected),'directoryGroupCount':directory.groups,'categoryCount':len({x[1] for x in directory.rows}),'uniqueDirectCourseLinks':len(expected),'result':'PASS'}))
