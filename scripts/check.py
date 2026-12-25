"""Smoke-check the exact revision and public assets, locally or after Pages deployment."""
import json
import os
import re
import sys
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request, urlopen

revision = os.getenv("GITHUB_SHA", "local")
url = sys.argv[1] if len(sys.argv)>1 else None
root = Path(__file__).resolve().parents[1] / "dist"


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files = set()
        self.ids = set()
        self.targets = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            if attrs["id"] in self.ids:
                raise ValueError("Duplicate ID "+attrs['id'])
            self.ids.add(attrs["id"])
        for name in ("href","src","poster"):
            ref = attrs.get(name,"")
            if ref.startswith("#"):
                self.targets.add(ref[1:])
            elif ref and not re.match(r"^(https?:|mailto:|data:)",ref):
                self.files.add(ref.split('?')[0])


def read(name):
    if url:
        target = urljoin(url.rstrip('/')+'/',name)+'?rev='+revision+'&check='+str(int(time.time()))
        with urlopen(Request(target, headers={"Cache-Control":"no-cache"}),timeout=12) as res:
            if res.status != 200:
                raise ValueError(name+" HTTP "+str(res.status))
            return res.read()
    return (root/name).read_bytes()


def smoke():
    if json.loads(read("release.json"))["revision"] != revision:
        raise ValueError("Stale release")
    html = read("index.html").decode("utf-8")
    if 'content="'+revision+'"' not in html or '최열음' not in html:
        raise ValueError("Wrong HTML revision")
    doc = Document()
    doc.feed(html)
    if not {"field","directions","score","restart","about","career","lab","projects","deploy","hwabun","watchclone","bangbangbwa"} <= doc.ids:
        raise ValueError("Missing section")
    if doc.targets-doc.ids:
        raise ValueError(f"Unknown targets {doc.targets-doc.ids}")
    for name in sorted(doc.files):
        if len(read(name)) < 16:
            raise ValueError("Empty asset "+name)
    traces = json.loads(read("traces.json"))
    batch = json.loads(read("ledger.json"))
    if len(batch["attempts"])!=1000 or traces["race"]["attempts"][-1]["cash"] != 30000:
        raise ValueError("Incorrect ledger")
    print("Verified",revision,"and",len(doc.files),"assets")


for retry in range(12 if url else 1):
    try:
        smoke()
        break
    except (OSError, ValueError, KeyError) as error:
        if not url or retry == 11:
            raise
        print(str(error), "· retry in 10 seconds",flush=True)
        time.sleep(10)
