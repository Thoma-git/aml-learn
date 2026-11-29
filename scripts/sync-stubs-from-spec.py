"""Sync unit stubs and glossary/notation data from the private content spec.

Usage (from the repo root):
    python3 -I scripts/sync-stubs-from-spec.py "references/AML Master Curriculum – Content Spec for the Learning App.md" .

- Creates a stub for every unit in the spec that has no file yet, and refreshes the frontmatter of
  files whose status is still "stub". Files with status draft/reviewed are never touched (their
  metadata is edited by hand); differences are only reported.
- Rewrites src/data/glossary.json and src/data/notation.json.
- Copies metadata and the one-line summaries only: no Source lines, no slide references.
"""
import json, re, sys, pathlib

spec = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
root = pathlib.Path(sys.argv[2])

def unescape(s):
    s = re.sub(r"\\([_*\[\]#])", r"\1", s)
    s = s.replace("&#91;", "[")
    return s.strip()

def clean_title(t):
    kind = "lecture"
    if "*(recap)*" in t: kind = "recap"
    if "*(added)*" in t: kind = "refresher"
    t = t.replace("*(recap)*", "").replace("*(added)*", "")
    return unescape(re.sub(r"\s+", " ", t)).strip(), kind

# stage table (only the "Unit → stage table" section; other tables also start with unit IDs)
st_sec = spec[spec.index("### Unit → stage table"):spec.index("New units must get a row here")]
stage = {}
for m in re.finditer(r"(?m)^\| (M\d+\.\d+) \| ([^|]+) \| ([^|]+) \|$", st_sec):
    uid, st, contrib = m.group(1), m.group(2).strip(), m.group(3).strip()
    parts = [p.strip() for p in st.split("·")]
    stage[uid] = {"primary": parts[0], "secondary": parts[1] if len(parts) > 1 else None, "contribution": unescape(contrib)}

M0_KEYWORDS = [
    ("M0.6", ["fourier"]),
    ("M0.4", ["linear algebra", "eigen", "projection", "matrix"]),
    ("M0.5", ["gradient", "calculus", "taylor", "convex", "optimis", "optimiz"]),
    ("M0.3", ["probab", "expectation", "statistic", "gaussian", "kl", "clt", "large numbers"]),
]

def parse_prereqs(line, uid):
    ids = []
    # explicit ids
    ids += re.findall(r"\bM\d+\.\d+\b", line)
    # module-level M0 references like "M0 (probability)"
    for m in re.finditer(r"\bM0 \(([^)]*)\)", line):
        kw = m.group(1).lower()
        for target, words in M0_KEYWORDS:
            if any(w in kw for w in words):
                ids.append(target)
    out = []
    for i in ids:
        if i != uid and i not in out:
            out.append(i)
    return out

units = []
for m in re.finditer(r"(?ms)^### (M\d+\.\d+) ([^\n]+)\n(.*?)(?=^### |^## )", spec):
    uid, raw_title, body = m.group(1), m.group(2), m.group(3)
    title, kind = clean_title(raw_title)
    pre = re.search(r"(?m)^- \*\*Prereqs:\*\* ([^\n]*)", body)
    prereqs = parse_prereqs(pre.group(1), uid) if pre else []
    l0 = re.search(r"(?m)^- \*\*L0:\*\* ([^\n]*)", body)
    st = stage.get(uid)
    if st is None:
        raise SystemExit(f"no stage row for {uid}")
    summary = unescape(l0.group(1)) if l0 else st["contribution"]
    units.append({"id": uid, "title": title, "kind": kind, "prereqs": prereqs,
                  "stage": {k: v for k, v in (("primary", st["primary"]), ("secondary", st["secondary"])) if v},
                  "contribution": st["contribution"], "summary": summary})

ids = {u["id"] for u in units}
for u in units:
    missing = [p for p in u["prereqs"] if p not in ids]
    if missing:
        print("dropping unknown prereqs", u["id"], missing)
        u["prereqs"] = [p for p in u["prereqs"] if p in ids]

def q(s):
    return json.dumps(s, ensure_ascii=False)

out_dir = root / "src/content/units"
for u in units:
    mod = u["id"].split(".")[0].lower()
    slug = u["id"].lower().replace(".", "-")
    p = out_dir / mod / f"{slug}.mdx"
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists() and not re.search(r"(?m)^status: stub$", p.read_text(encoding="utf-8")):
        print(f"skip {u['id']}: already written (status is not stub)")
        continue
    stage_yaml = "\n".join(f"  {k}: {q(v)}" for k, v in u["stage"].items())
    fm = (f"---\nid: {q(u['id'])}\ntitle: {q(u['title'])}\nkind: {u['kind']}\nstatus: stub\n"
          f"prereqs: {q(u['prereqs'])}\nstage:\n{stage_yaml}\n"
          f"contribution: {q(u['contribution'])}\nsummary: {q(u['summary'])}\n---\n")
    p.write_text(fm, encoding="utf-8")

# glossary §10.2
gl = []
g = spec[spec.index("### 10.2 Glossary"):]
g = g[:g.index("\n\n", g.index("| --- |"))]
for line in g.splitlines()[3:]:
    cells = [c.strip() for c in line.strip("|").split("|")]
    if len(cells) == 3:
        gl.append({"term": unescape(cells[0]), "definition": unescape(cells[1]),
                   "units": [x for x in re.findall(r"\bM\d+\.\d+\b", cells[2]) if x in ids]})
# notation §10.1
nt = []
n = spec[spec.index("### 10.1 Symbol clashes"):]
n = n[:n.index("\n\n", n.index("| --- |"))]
for line in n.splitlines()[3:]:
    cells = [c.strip() for c in line.strip("|").split("|")]
    if len(cells) == 2:
        nt.append({"symbol": unescape(cells[0]), "meanings": unescape(cells[1])})
# Worked-example IDs (E1.1, ET.3, …) and card IDs are internal to the spec: in public data,
# point to the unit that hosts the example instead, and never mention the exercise series.
HOST_OVERRIDE = {"E1.1": "M3.6", "E1.2": "M3.5"}
host = {}
idx = spec[spec.index("## 13. Worked examples"):]
for m in re.finditer(r"(?m)^\| ((?:E\d+|ET|EN)\.\d+) \| [^|]+ \| ([^|]+) \|$", idx):
    units_ = re.findall(r"\bM\d+\.\d+\b", m.group(2))
    if units_:
        host[m.group(1)] = units_[0]
host.update(HOST_OVERRIDE)

def publicise(text):
    text = re.sub(r"\b(?:E\d+|ET|EN)\.\d+\b", lambda m: host.get(m.group(0), ""), text)
    text = re.sub(r"\b(?:QG|QE)\.\d+\b", "", text)
    text = text.replace("the exercise series write regression weights as β or w", "regression weights are also written w")
    # tidy "(M2.2, )", "( , M1.14)", duplicates inside parentheses
    def tidy(m):
        ids = []
        for x in re.split(r",\s*", m.group(1)):
            x = x.strip()
            if x and x not in ids:
                ids.append(x)
        return f"({', '.join(ids)})" if ids else ""
    text = re.sub(r"\(([^()]*)\)", lambda m: tidy(m) if re.fullmatch(r"[\sM\d.,–]*", m.group(1)) else m.group(0), text)
    return re.sub(r"\s+([;,])", r"\1", text).strip()

for g_ in gl:
    g_["definition"] = publicise(g_["definition"])
for n_ in nt:
    n_["meanings"] = publicise(n_["meanings"])

data = root / "src/data"
data.mkdir(parents=True, exist_ok=True)
(data / "glossary.json").write_text(json.dumps(gl, ensure_ascii=False, indent=1), encoding="utf-8")
(data / "notation.json").write_text(json.dumps(nt, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"units {len(units)}, glossary {len(gl)}, notation {len(nt)}")
bad = [x for x in json.dumps(gl + nt, ensure_ascii=False).split('"') if re.search(r"slide|S\d Problem|lecture \d", x)]
print("possible source references in glossary/notation:", bad[:10])
