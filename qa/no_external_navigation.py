"""Regression gate for the self-contained static DITR guide; no network requests.
Run: python qa/no_external_navigation.py [dist] [--allow-contact-apps]
Absolute external destinations, unreviewable navigation and broken paths fail.
Printable provenance URLs in JSON or plain body text are not navigations.
"""
from collections import Counter
from seo_check import canonical_local_target, known_aliases
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote, parse_qs
import argparse
import hashlib
import json
import re

ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument("dist", type=Path, nargs="?", default=Path(__file__).resolve().parents[1] / "dist")
ap.add_argument("--allow-contact-apps", action="store_true", help="allow explicit tel/mailto anchors only")
args = ap.parse_args()
root = args.dist.resolve()
seo_aliases = known_aliases(root)
issues, refs, counts, ids = [], [], Counter(), {}
origin = "https://offline-guide.invalid"
# The single permitted remote resource is the owner-requested map, only at the
# public contact directions section, plus the two expressly requested destination links. Other links, JavaScript and frames
# still pass through the original local-only regression policy below.
mapfile=Path(__file__).resolve().parents[1]/"source/contact-map.json"
approved_map=json.loads(mapfile.read_text())["embedUrl"] if mapfile.is_file() else ""
approved_directions='https://www.google.com/maps/dir/?api=1&destination=Delhi+Institute+of+Technology+and+Research%2C+D-70+Nathu+Colony%2C+Delhi+110093&destination_place_id=ChIJbyvKlpD7DDkRYDFIgQdmb7U'
if approved_map:
    parsed=urlsplit(approved_map); q=parse_qs(parsed.query)
    assert parsed.scheme=="https" and parsed.netloc in {"www.google.com","maps.google.com"} and ((parsed.path=="/maps/embed" and "pb" in q) or (parsed.path.rstrip("/")=="/maps" and q.get("output")==["embed"] and bool(q.get("q")))), "Invalid map exception"
def issue(f, kind, detail):
    issues.append((str(f.relative_to(root)), kind, str(detail)[:250]))
def reference(f, kind, value):
    refs.append((f, kind, value))
def route(f):
    path = "/" + f.relative_to(root).as_posix()
    return path[:-10] if path.endswith("/index.html") else path
css_url = re.compile(r"""url\(\s*(?:'([^']*)'|"([^"]*)"|([^)]*))\s*\)""", re.I)
def css(f, text):
    for m in css_url.finditer(text):
        reference(f, "css-url", next(x for x in m.groups() if x is not None).strip())
    for m in re.finditer(r"""@import\s+(['"])(.*?)\1""", text, re.I):
        reference(f, "css-import", m[2])

attrs = {"href", "xlink:href", "src", "poster", "action", "formaction", "manifest",
         "background", "lowsrc", "longdesc", "profile", "codebase", "usemap"}
assignment = re.compile(r"""\b(?:location(?:\.href)?|[\w$.)]+\.(?:href|src|action|formAction))\s*=(?!=)\s*([^;\n]+)""")
call = re.compile(r"""\b(?:location\.(?:assign|replace)|(?:window|globalThis|self|top|parent)\.open)\s*\(\s*([^)\n]+)\)""")
url_setter = re.compile(r"""\.setAttribute(?:NS)?\s*\(\s*(['"])(href|src|action|formaction|srcdoc|xlink:href)\1\s*,\s*([^)\n]+)\)""", re.I)
literal = re.compile(r"""(['"])([^'"\\\n]*)\1""")
def jsvalue(f, kind, val):
    m = literal.fullmatch(val.strip().rstrip(",").strip())
    if m:
        reference(f, kind, m[2])
    else:
        issue(f, "review dynamic navigation", val)
# Pin the reviewed helper, not a general permission for to.href. All HTML
# anchor targets and script inclusions are separately matched to known aliases;
# URL search/hash can never select the destination origin or pathname.
REVIEWED_ALIAS_SHA='e57f807184ca1f3d2cb27d2e2beac0e6d43e3b3a01d18c006aae35d3d8e680f8'
def js(f, text):
    alias=f==root/'assets/site-alias.js' and hashlib.sha256(text.encode()).hexdigest()==REVIEWED_ALIAS_SHA
    if f==root/'assets/site-alias.js' and not alias:issue(f,'alias helper changed; re-review its destination constraints','unexpected script digest')
    for m in assignment.finditer(text):
        if alias and m[0].strip()=='link.href = to.href':
            counts['reviewed alias sinks']+=1;continue
        jsvalue(f, "js-assignment", m[1])
    for m in call.finditer(text):
        if alias and m[0].strip()=='location.replace(to.href)':
            counts['reviewed alias sinks']+=1;continue
        jsvalue(f, "js-navigation", m[1])
    for m in url_setter.finditer(text):
        if m[2].lower() == "srcdoc":
            issue(f, "dynamic-document", m[0])
        else:
            jsvalue(f, "js-attribute", m[3])
    for m in re.finditer(r"""(?:\b(?:fetch|sendBeacon|importScripts|import|eval)\s*\(|\bnew\s+(?:XMLHttpRequest|WebSocket|EventSource|Worker|SharedWorker|Function)\s*\(|\b(?:submit|requestSubmit|registerProtocolHandler|insertAdjacentHTML)\s*\(|\bdocument\.write(?:ln)?\s*\(|\.(?:innerHTML|outerHTML|srcdoc)\s*=)""", text):
        issue(f, "review dynamic document or network API", m[0])
    # Do not silently accept hardcoded remote destinations outside a recognized sink.
    for m in re.finditer(r"""(?:['"\x60])((?:https?:)?//[^'"\x60\s]+)""", text, re.I):
        issue(f, "remote URL in executable script", m[1])

class Page(HTMLParser):
    def __init__(self, f):
        super().__init__()
        self.f, self.mode, self.seenids = f, "", set(); self.sections=[];self.in_head=False
    def handle_starttag(self, name, pairs):
        a = {k:v or "" for k,v in pairs}
        if name=="head": self.in_head=True
        # Canonicals describe the current local page (or its known redirect)
        # only; never exempt an <a>, asset, script, form or unknown domain.
        canonical=canonical_local_target(root,self.f,a,seo_aliases) if name=="link" and self.in_head else None
        if "id" in a: self.seenids.add(a["id"])
        if name=="a" and "name" in a: self.seenids.add(a["name"])
        if name=="section": self.sections.append(a.get("id",""))
        ownmap=(name=="iframe" and self.f==root/"contact/index.html" and "directions" in self.sections and approved_map and a.get("src")==approved_map and "data-institute-map" in a)
        direct=(name=="a" and self.f==root/"contact/index.html" and bool({"section-1","directions"}.intersection(self.sections)) and a.get("href")==approved_directions and "data-google-directions" in a and a.get("target")=="_blank" and set(a.get("rel","").split())=={"noopener","noreferrer"})
        if direct:counts["approved Maps directions links"]+=1
        if ownmap:
            if set(a.get("sandbox","").split())!={"allow-scripts","allow-same-origin"} or not a.get("title") or a.get("referrerpolicy")!="strict-origin-when-cross-origin" or "geolocation 'none'" not in a.get("allow",""):
                issue(self.f,"map frame restrictions",a)
            counts["approved contact map frames"]+=1

        if "data-alias-target" in a:
            if name!='a' or route(self.f) not in seo_aliases or a.get('href')!=seo_aliases[route(self.f)]:
                issue(self.f,'unexpected alias destination',a)
            counts['compiled alias anchors']+=1
        if name=='script' and a.get('src')=='/assets/site-alias.js':
            if route(self.f) not in seo_aliases or 'defer' not in a:
                issue(self.f,'unexpected alias script placement',a)
            counts['compiled alias scripts']+=1
        if name=="base": issue(self.f, "base changes target resolution", a)
        if name=="form":
            counts["forms"]+=1
            issue(self.f, "unexpected submit-capable form on local-only guide", a.get("action", "(implicit)"))
        for attr,val in a.items():
            if canonical and attr=="href":
                reference(self.f,"link.canonical",canonical);continue
            if (ownmap and attr=="src") or (direct and attr=="href"):continue
            if attr in attrs or (name=="object" and attr=="data"):
                reference(self.f, name+"."+attr, val)
            elif attr in {"srcset","imagesrcset"}:
                for part in val.split(","):
                    if part.strip(): reference(self.f, name+"."+attr, part.strip().split()[0])
            elif attr=="ping":
                for href in val.split(): reference(self.f, "tracking ping", href)
                if val: issue(self.f, "link tracking ping", val)
            elif attr=="srcdoc": issue(self.f, "nested document requires review", name)
            elif attr=="style": css(self.f,val)
            elif attr.startswith("on"): js(self.f,val)
        if name=="meta" and a.get("http-equiv","").lower()=="refresh":
            counts["meta refresh"]+=1
            m=re.fullmatch(r"""\s*\d+(?:\.\d+)?\s*;\s*(?:url\s*=\s*)?(.+?)\s*""",a.get("content",""),re.I)
            if m: reference(self.f,"meta refresh",m[1].strip("'\""))
            else: issue(self.f,"malformed refresh",a.get("content",""))
        if name=="script":
            mime=a.get("type","").split(";")[0].strip().lower()
            self.mode="js" if mime not in ("application/json","application/ld+json") else ""
        if name=="style": self.mode="css"
    def handle_endtag(self,name):
        if name=="head":self.in_head=False
        if name=="section" and self.sections:self.sections.pop()
        if name in ("script","style"): self.mode=""
    def handle_data(self,s):
        if self.mode=="js": js(self.f,s)
        if self.mode=="css": css(self.f,s)
if not (root/"index.html").is_file(): raise SystemExit("No built dist/index.html found")
for f in sorted(root.rglob("*")):
    if not f.is_file() or f.is_relative_to(root/"learn"): continue  # Learning uses separately audited media and notes links.
    ext=f.suffix.lower()
    if ext in {".html",".htm",".svg"}:
        doc=Page(f); doc.feed(f.read_text());doc.close();ids[f]=doc.seenids;counts[ext]+=1
    elif ext in {".css",".mjs",".js"}:
        (css if ext==".css" else js)(f,f.read_text());counts[ext]+=1
if (root/'assets/site-alias.js').is_file():
    total=sum((root/path.strip('/')/'index.html').is_file() for path in seo_aliases)
    if counts['reviewed alias sinks']!=2 or counts['compiled alias anchors']!=total or counts['compiled alias scripts']!=total:
        issue(root/'assets/site-alias.js','alias sink or usage inventory mismatch',dict(counts))
if approved_map and counts["approved contact map frames"]!=1:issue(root/"contact/index.html","expected one approved map frame",counts["approved contact map frames"])
if counts["approved Maps directions links"]!=2:issue(root/"contact/index.html","expected two explicit DITR Maps links",counts["approved Maps directions links"])
for f,kind,val in refs:
    counts["references"]+=1
    raw = val.strip()
    if any(c in raw for c in "\r\n\t\\"):
        issue(f,"ambiguous URL "+kind,raw);continue
    u = urlsplit(raw)
    if u.scheme or u.netloc or raw.startswith("//"):
        if args.allow_contact_apps and kind=="a.href" and u.scheme.lower() in {"tel","mailto"}:counts["contact apps"]+=1;continue
        issue(f,"external or special URL "+kind,raw);continue
    loc=urlsplit(urljoin(origin+route(f),raw));target=(root/unquote(loc.path).lstrip("/")).resolve()
    if not target.is_relative_to(root):
        issue(f,"path outside output",raw);continue
    if target.is_dir(): target=target/"index.html"
    if not target.is_file():
        issue(f,"missing target "+kind,raw)
    elif loc.fragment and target in ids and unquote(loc.fragment) not in ids[target]:
        issue(f,"missing fragment "+kind,raw)
print(json.dumps({"counts":dict(counts),"failureCount":len(issues),"issues":issues[:35],"omitted":max(0,len(issues)-35)},indent=2))
raise SystemExit(bool(issues))

