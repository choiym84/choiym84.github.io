"""Build just the public directory, including fresh SQLite evidence."""
import json
import os
import re
import shutil
from pathlib import Path

from orders import experiments

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'


def write(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(',',':'))+'\n', encoding='utf-8')


if __name__ == '__main__':
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT / "site", OUT, ignore=shutil.ignore_patterns('.*'))
    data = experiments()
    batch = data.pop("batch")
    if (len(batch["attempts"]), len(batch["orders"]), len(batch["fills"]),
        batch["attempts"][-1]["cash"]) != (1000,250,200,0):
        raise RuntimeError("Unexpected batch results")
    write("ledger.json", batch)
    data["summary"] = dict(requests=len(batch['attempts']), orders=len(batch['orders']),
                           fills=len(batch['fills']), initial=batch["initial"])
    write("traces.json", data)
    sha = os.environ.get("GITHUB_SHA", "local")
    run = os.environ.get("GITHUB_RUN_ID", "")
    if sha != 'local' and not re.fullmatch('[0-9a-f]{40}',sha):
        raise ValueError("Bad revision")
    if run and not run.isdigit():
        raise ValueError("Bad run ID")
    write('release.json', {"revision":sha,"run":run})
    index = OUT / "index.html"
    html = index.read_text(encoding="utf-8")
    if '@@revision@@' not in html:
        raise ValueError("Missing revision marker")
    index.write_text(html.replace('@@revision@@',sha), encoding="utf-8")
    print(f"Built {sha} · {data['summary']}")
