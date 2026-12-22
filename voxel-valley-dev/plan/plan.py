"""Voxel Valley plan tool.

Source of truth: voxel-valley-plan.json (in this folder).
Page:            voxel-valley-plan.html (generated).

  plan.py import-md FILE      one-time import from the old markdown plan
  plan.py build               rebuild the HTML page from the JSON
  plan.py stats               progress per stage
  plan.py list [--stage S] [--block B] [--open|--done] [--text WORDS]
  plan.py done ID [ID...]     tick items
  plan.py reopen ID [ID...]   untick items
  plan.py add BLOCK TEXT      add an item to a block (BLOCK is a block id)
  plan.py blocks              list block ids
  plan.py apply FILE|-        run lines copied from the page's "Copy changes" button
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "voxel-valley-plan.json")
PAGE = os.path.join(ROOT, "voxel-valley-plan.html")

STAGES = [
    ("fix", "Fix", "Broken things, with tests."),
    ("ground", "Groundwork", "Room for more blocks, textures and shapes."),
    ("home", "Home", "Furnace, chests, doors, slabs, stairs, torches, colours, furniture."),
    ("farm", "Farm", "Staged crops, cooking, breeding, fishing upgrades."),
    ("fight", "Dig and fight", "New metals, armour, bows, cave monsters, the first dungeon."),
    ("explore", "Explore", "Boats, mounts, glider, new lands and places."),
    ("story", "Story", "Villages that grow, quests, magic, new bosses, Starstone gear."),
    ("tinker", "Tinker", "Machines, rails, world events and pastimes."),
    ("ongoing", "Ongoing", "Tech debt, performance, playtesting, comfort and polish. Never finished, always some."),
    ("later", "Later and optional", "Big ideas that can wait, or only some worlds want."),
]

SECTION_STAGE = {
    "Fix first": "fix", "Groundwork": "ground", "Materials and crafting": "home",
    "Blocks and building": "home", "Tools, weapons and gear": "fight",
    "Farming, food and animals": "farm", "Lands and places": "explore",
    "Monsters, bosses and dungeons": "fight", "Villages, magic and progression": "story",
    "Machines, travel, events and pastimes": "tinker", "Comfort, sound and looks": "ongoing",
    "Signature blocks and recipes": "tinker", "Homestead": "home", "Other realms": "later",
    "Relics": "story", "Survival depth (optional per world)": "later",
    "Expeditions and digging up the past": "later", "Voxel Valley inside Tinkr": "later",
}
GROUP_STAGE = {
    ("Fix first", "Technical work"): "ongoing",
    ("Fix first", "Performance and view distance"): "ongoing",
    ("Fix first", "Playtest"): "ongoing",
    ("Tools, weapons and gear", "Gadgets"): "explore",
}


def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")


# ---------------------------------------------------------------- import
def import_md(path):
    lines = open(path, encoding="utf-8").read().splitlines()
    data = {"title": "Voxel Valley: Master To-Do and Content Plan", "updated": "2026-12-22",
            "intro": "", "blocks": []}
    sec = grp = ""
    cur = None
    i = 0
    skip = True  # skip everything before the first real section

    def block():
        nonlocal cur
        if cur is None:
            cur = {"id": slug(sec) + ("-" + slug(grp) if grp else ""), "section": sec, "group": grp,
                   "stage": GROUP_STAGE.get((sec, grp)) or SECTION_STAGE[sec], "note": "",
                   "tables": [], "items": []}
            data["blocks"].append(cur)
        return cur

    while i < len(lines):
        ln = lines[i]
        if ln.startswith("# "):
            pass
        elif ln.startswith("## "):
            sec, grp, cur = ln[3:].strip(), "", None
            skip = sec == "Build order"
        elif ln.startswith("### "):
            grp, cur = ln[4:].strip(), None
        elif skip:
            if not data["intro"] and ln.strip() and not ln.startswith(("Dec ", ">", "1.")) and sec == "":
                data["intro"] = ln.strip()
        elif ln.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            rows = [r for r in rows if not all(re.fullmatch(r":?-+:?", c) for c in r)]
            block()["tables"].append({"headers": rows[0], "rows": rows[1:]})
            continue
        elif re.match(r"- \[( |x)\] ", ln):
            b = block()
            b["items"].append({"id": f"{b['id']}-{len(b['items']) + 1:02d}", "done": ln[3] == "x", "text": ln[6:].strip()})
        elif ln.strip():
            b = block()
            b["note"] = (b["note"] + " " + ln.strip()).strip()
        i += 1
    save(data)
    print("imported", sum(len(b["items"]) for b in data["blocks"]), "items in", len(data["blocks"]), "blocks")


# ---------------------------------------------------------------- storage
def load():
    return json.load(open(DATA, encoding="utf-8"))


def save(data):
    """One item per line, so edits and diffs stay small."""
    j = lambda v: json.dumps(v, ensure_ascii=False)
    out = ["{", f'"title": {j(data["title"])},', f'"updated": {j(data["updated"])},',
           f'"intro": {j(data["intro"])},', '"blocks": [']
    for bi, b in enumerate(data["blocks"]):
        out.append("{")
        out.append(f'"id": {j(b["id"])}, "section": {j(b["section"])}, "group": {j(b["group"])}, "stage": {j(b["stage"])},')
        out.append(f'"note": {j(b["note"])},')
        out.append(f'"tables": {j(b["tables"])},')
        out.append('"items": [')
        out.append(",\n".join(
            "  " + j({"id": it["id"], "done": it["done"], "text": it["text"]}) for it in b["items"]))
        out.append("]")
        out.append("}" + ("," if bi < len(data["blocks"]) - 1 else ""))
    out.append("]\n}")
    open(DATA, "w", encoding="utf-8", newline="\n").write("\n".join(out) + "\n")


def all_items(data):
    for b in data["blocks"]:
        for it in b["items"]:
            yield b, it


# ---------------------------------------------------------------- commands
def stats(data):
    print(f"{'stage':<20}{'done':>6}{'open':>6}{'total':>7}")
    td = tt = 0
    for sid, name, _ in STAGES:
        its = [it for b, it in all_items(data) if b["stage"] == sid]
        d = sum(i["done"] for i in its)
        print(f"{name:<20}{d:>6}{len(its) - d:>6}{len(its):>7}")
        td += d
        tt += len(its)
    print(f"{'ALL':<20}{td:>6}{tt - td:>6}{tt:>7}")


def list_items(data, args):
    stage = block = text = None
    want = None
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--stage": stage = args[i + 1]; i += 1
        elif a == "--block": block = args[i + 1]; i += 1
        elif a == "--text": text = args[i + 1].lower(); i += 1
        elif a == "--open": want = False
        elif a == "--done": want = True
        i += 1
    last = None
    for b, it in all_items(data):
        if stage and b["stage"] != stage: continue
        if block and block not in b["id"]: continue
        if want is not None and it["done"] != want: continue
        if text and text not in it["text"].lower(): continue
        if b["id"] != last:
            print(f"\n[{b['stage']}] {b['id']}")
            last = b["id"]
        print(f"  {'x' if it['done'] else ' '} {it['id']}  {it['text']}")


def set_done(data, ids, done):
    n = 0
    for _, it in all_items(data):
        if it["id"] in ids:
            it["done"] = done
            ids.discard(it["id"])
            n += 1
    if ids:
        print("not found:", ", ".join(sorted(ids)))
    return n


def add_item(data, block, text):
    for b in data["blocks"]:
        if b["id"] == block:
            nums = [int(it["id"].rsplit("-", 1)[1]) for it in b["items"]] or [0]
            b["items"].append({"id": f"{b['id']}-{max(nums) + 1:02d}", "done": False, "text": text})
            return True
    print("no such block:", block)
    return False


def apply_lines(data, text):
    for ln in text.splitlines():
        ln = ln.strip()
        if ln.startswith("done "): set_done(data, set(ln[5:].split()), True)
        elif ln.startswith("reopen "): set_done(data, set(ln[7:].split()), False)
        elif ln.startswith("add ") and "|" in ln:
            blk, t = ln[4:].split("|", 1)
            add_item(data, blk.strip(), t.strip())


# ---------------------------------------------------------------- page
def build(data):
    payload = {"title": data["title"], "updated": data["updated"], "intro": data["intro"],
               "stages": [{"id": s, "name": n, "blurb": b} for s, n, b in STAGES], "blocks": data["blocks"]}
    blob = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    src = open(os.path.join(ROOT, "plan.template.html"), encoding="utf-8").read()
    open(PAGE, "w", encoding="utf-8").write(src.replace("__DATA__", blob).replace("__TITLE__", html.escape(data["title"])))
    print("wrote", PAGE)


def main():
    a = sys.argv[1:]
    if not a:
        print(__doc__); return
    cmd = a[0]
    if cmd == "import-md": import_md(a[1]); build(load()); return
    data = load()
    if cmd == "build": build(data)
    elif cmd == "stats": stats(data)
    elif cmd == "list": list_items(data, a[1:])
    elif cmd == "blocks":
        for b in data["blocks"]:
            print(f"{b['stage']:<8}{b['id']:<55}{len(b['items'])} items")
    elif cmd in ("done", "reopen"):
        n = set_done(data, set(a[1:]), cmd == "done"); save(data); build(data); print(n, "changed")
    elif cmd == "add":
        if add_item(data, a[1], " ".join(a[2:])): save(data); build(data)
    elif cmd == "apply":
        apply_lines(data, sys.stdin.read() if a[1] == "-" else open(a[1], encoding="utf-8").read())
        save(data); build(data)
    else:
        print(__doc__)


main()
