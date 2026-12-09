import json, random, sys
random.seed(7)
d = json.load(open("help_game.json")); out = []
def walk(n, path):
    p = " ".join(path)
    pre = (p + " ") if p else ""
    out.append(pre.strip() or "--help")
    out.extend([pre + "--help", pre + "-h", pre + "--bogus", pre + "-Q", pre + "extra1 extra2", pre + "--", pre + "-- -x"])
    longs = [o for q in n["params"] if q["kind"] == "option" for o in q["opts"] + q["sec"] if o.startswith("--")]
    for o in random.sample(longs, min(4, len(longs))):
        out.append(pre + o[:-1]); out.append(pre + o + "x"); out.append(pre + o + "=v")
    for q in n["params"]:
        if q["kind"] != "option" or q["flag"]: continue
        o = q["opts"][0]
        out.append(pre + o)
        if q["t"]["k"] == "choice": out.append(pre + o + " NOPE"); out.append(pre + o + "=" + q["t"]["c"][0] + " stray")
        if q["t"]["k"] in ("intrange", "integer"): out.append(pre + o + " abc"); out.append(pre + o + " -5"); out.append(pre + o + " 1_0")
        shorts = [x for x in q["opts"] if len(x) == 2]
        if shorts: out.append(pre + shorts[0] + "val")
    flags = [x for q in n["params"] if q["flag"] for x in q["opts"] if len(x) == 2 and x != "-h"]
    if len(flags) >= 2: out.append(pre + "-" + flags[0][1] + flags[1][1])
    out.append(pre + "-vZ")
    for k in n.get("order") or []:
        walk(n["cmds"][k], path + [k])
walk(d["tree"], [])
out += ["--version", "--version -c nope.yaml", "-c nope.yaml --version", "-c . quota", "-c help.json quota extra", "-v auth", "--debug secret scan", "auth -v login --method web extra"]
open("gen_cases.txt", "w").write("\n".join(dict.fromkeys(out)) + "\n")
print(len(set(out)))
