"""Statically extract ggshield's click command tree from its source code.

ggshield is never imported or run: this reads the .py files as text (ast) and
evaluates only the literal pieces needed to describe each command and option.
Output: cli_tree.json.
"""
import ast, json, os, sys

ROOT = sys.argv[1]  # path to the ggshield repo
PKG = os.path.join(ROOT, "ggshield")


class Unresolved(Exception):
    pass


class Mod:
    def __init__(self, name, path):
        self.name, self.path = name, path
        self.tree = ast.parse(open(path).read())
        self.glob = {}  # name -> node (Assign value / FunctionDef / ClassDef)
        self.imports = {}  # name -> (module, attr) or (module, None)
        for n in self.tree.body:
            if isinstance(n, (ast.FunctionDef, ast.ClassDef)):
                self.glob[n.name] = n
            elif isinstance(n, ast.Assign):
                for t in n.targets:
                    if isinstance(t, ast.Name):
                        self.glob[t.id] = n.value
            elif isinstance(n, ast.AnnAssign) and isinstance(n.target, ast.Name) and n.value is not None:
                self.glob[n.target.id] = n.value
            elif isinstance(n, ast.ImportFrom):
                base = n.module or ""
                if n.level:
                    pkg = name if path.endswith("__init__.py") else name.rsplit(".", 1)[0]
                    for _ in range(n.level - 1):
                        pkg = pkg.rsplit(".", 1)[0]
                    base = pkg + ("." + n.module if n.module else "")
                for a in n.names:
                    self.imports[a.asname or a.name] = (base, a.name)
            elif isinstance(n, ast.Import):
                for a in n.names:
                    self.imports[a.asname or a.name.split(".")[0]] = (a.name, None)


MODS = {}


def mod(name):
    if name in MODS:
        return MODS[name]
    rel = name.replace(".", "/")
    for p in (os.path.join(ROOT, rel + ".py"), os.path.join(ROOT, rel, "__init__.py")):
        if os.path.exists(p):
            MODS[name] = Mod(name, p)
            return MODS[name]
    MODS[name] = None
    return None


class Opt:
    def __init__(self, kind, decls, kw):
        self.kind, self.decls, self.kw = kind, decls, kw


class Cmd:
    def __init__(self, **kw):
        self.__dict__.update(kw)


class EnumMember:
    def __init__(self, value):
        self.value = value


class Inst:
    def __init__(self, cd, m, args, kw):
        self.cd, self.m, self.args, self.kw = cd, m, args, kw

    def attr(self, name):
        for st in self.cd.body:
            if isinstance(st, ast.FunctionDef) and st.name == name:
                for b in st.body:
                    if isinstance(b, ast.Return):
                        return ev(b.value, self.m, {})
        fields = [st.target.id for st in self.cd.body if isinstance(st, ast.AnnAssign) and isinstance(st.target, ast.Name)]
        if name in self.kw:
            return self.kw[name]
        if name in fields and fields.index(name) < len(self.args):
            return self.args[fields.index(name)]
        raise Unresolved("inst." + name)


class Ty:
    def __init__(self, kind, **kw):
        self.kind = kind
        self.__dict__.update(kw)


def lookup(m, name, depth=0):
    if depth > 30:
        raise Unresolved(name)
    if name in m.glob:
        return ev(m.glob[name], m, {}, depth + 1)
    if name in m.imports:
        mn, attr = m.imports[name]
        tm = mod(mn)
        if attr is None:
            return ("module", mn)
        if tm is None:
            # maybe attr is a submodule
            sm = mod(mn + "." + attr)
            if sm:
                return ("module", mn + "." + attr)
            raise Unresolved(f"{mn}.{attr}")
        if attr in tm.glob or attr in tm.imports:
            return lookup(tm, attr, depth + 1)
        sm = mod(mn + "." + attr)
        if sm:
            return ("module", mn + "." + attr)
        raise Unresolved(f"{mn}.{attr}")
    builtins = {"str": Ty("str"), "int": Ty("int"), "bool": Ty("bool"), "float": Ty("float"), "None": None, "True": True, "False": False}
    if name in builtins:
        return builtins[name]
    raise Unresolved(name)


def ev(n, m, env, depth=0):
    if isinstance(n, ast.Constant):
        return n.value
    if isinstance(n, ast.Name):
        if n.id in env:
            return env[n.id]
        return lookup(m, n.id, depth)
    if isinstance(n, ast.JoinedStr):
        out = ""
        for v in n.values:
            if isinstance(v, ast.Constant):
                out += v.value
            else:
                x = ev(v.value, m, env, depth)
                if isinstance(x, EnumMember):
                    x = x.value
                if v.format_spec is not None:
                    raise Unresolved("format_spec")
                out += repr(x) if v.conversion == ord("r") else str(x)
        return out
    if isinstance(n, ast.BinOp) and isinstance(n.op, ast.Add):
        return ev(n.left, m, env, depth) + ev(n.right, m, env, depth)
    if isinstance(n, ast.BinOp) and isinstance(n.op, ast.Mod):
        return ev(n.left, m, env, depth) % ev(n.right, m, env, depth)
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.USub):
        return -ev(n.operand, m, env, depth)
    if isinstance(n, ast.Lambda):
        return "<lambda>"
    if isinstance(n, (ast.List, ast.Tuple)):
        out = []
        for x in n.elts:
            if isinstance(x, ast.Starred):
                out += list(ev(x.value, m, env, depth))
            else:
                out.append(ev(x, m, env, depth))
        return out
    if isinstance(n, ast.Dict):
        return {ev(k, m, env, depth): ev(v, m, env, depth) for k, v in zip(n.keys, n.values)}
    if isinstance(n, (ast.ListComp, ast.GeneratorExp, ast.DictComp)) and len(n.generators) == 1:
        gen = n.generators[0]
        it = ev(gen.iter, m, env, depth)
        if isinstance(it, ast.ClassDef):
            it = enum_members(it, m)
        res = []
        for x in it:
            e2 = dict(env)
            e2[gen.target.id] = x
            if all(ev(c, m, e2, depth) for c in gen.ifs):
                res.append((ev(n.key, m, e2, depth), ev(n.value, m, e2, depth)) if isinstance(n, ast.DictComp) else ev(n.elt, m, e2, depth))
        return dict(res) if isinstance(n, ast.DictComp) else res
    if isinstance(n, ast.Attribute):
        if isinstance(n.value, ast.Name) and n.value.id == "click":
            return Ty("click." + n.attr)
        base = ev(n.value, m, env, depth)
        if isinstance(base, EnumMember) and n.attr == "value":
            return base.value
        if isinstance(base, Inst):
            return base.attr(n.attr)
        if isinstance(base, ast.ClassDef):
            return enum_members(base, m, as_dict=True)[n.attr]
        if isinstance(base, tuple) and base[0] == "module":
            return lookup(mod(base[1]), n.attr, depth + 1)
        raise Unresolved(ast.unparse(n))
    if isinstance(n, ast.Call):
        f = n.func
        if isinstance(f, ast.Attribute) and isinstance(f.value, ast.Name) and f.value.id == "click":
            args = [ev(a, m, env, depth) for a in n.args]
            kw = {}
            for k in n.keywords:
                if k.arg in ("callback", "cls", "shell_complete", "context_settings_unused"):
                    kw[k.arg] = "<callable>"
                    continue
                try:
                    kw[k.arg] = ev(k.value, m, env, depth)
                except Unresolved as e:
                    kw[k.arg] = "<unresolved>"; print("  KW UNRESOLVED", args[:2], k.arg, str(e)[:80])
            if f.attr in ("option", "argument"):
                return Opt(f.attr, args, kw)
            if f.attr == "Choice":
                return Ty("choice", choices=[c.value if isinstance(c, EnumMember) else c for c in args[0]], case_sensitive=kw.get("case_sensitive", True))
            if f.attr == "Path":
                return Ty("path", **{k: v for k, v in kw.items() if k in ("exists", "file_okay", "dir_okay", "allow_dash")})
            if f.attr == "IntRange":
                return Ty("intrange", min=kw.get("min", args[0] if args else None), max=kw.get("max", args[1] if len(args) > 1 else None))
            if f.attr == "File":
                return Ty("file")
            raise Unresolved("click." + f.attr)
        if isinstance(f, ast.Attribute) and f.attr in ("join", "format", "strip", "rstrip", "lstrip", "lower", "upper", "replace", "title"):
            base = ev(f.value, m, env, depth)
            if isinstance(base, str):
                args = [ev(a, m, env, depth) for a in n.args]
                args = [[x.value if isinstance(x, EnumMember) else x for x in a] if isinstance(a, list) else a for a in args]
                kws = {k.arg: ev(k.value, m, env, depth) for k in n.keywords}
                return getattr(base, f.attr)(*args, **kws)
        if isinstance(f, ast.Attribute) and f.attr in ("keys", "values", "items"):
            base = ev(f.value, m, env, depth)
            if isinstance(base, dict):
                return list(getattr(base, f.attr)())
        if isinstance(f, ast.Name) and f.id in ("list", "sorted", "tuple"):
            v = ev(n.args[0], m, env, depth)
            if isinstance(v, ast.ClassDef):
                v = enum_members(v, m)
            return sorted(v) if f.id == "sorted" else list(v)
        fn = ev(f, m, env, depth)
        if isinstance(fn, ast.ClassDef) and not fn.name.endswith("Path"):
            return Inst(fn, m, [ev(a, m, env, depth) for a in n.args], {k.arg: ev(k.value, m, env, depth) for k in n.keywords})
        if isinstance(fn, ast.ClassDef):
            # custom click.Path subclass, e.g. RealPath(...)
            kw = {k.arg: ev(k.value, m, env, depth) for k in n.keywords}
            return Ty("path", **{k: v for k, v in kw.items() if k in ("exists", "file_okay", "dir_okay", "allow_dash")})
        if isinstance(fn, tuple) and fn[0] == "func":
            fdef, fm = fn[1], fn[2]
            e2 = {}
            for a, v in zip(fdef.args.args, n.args):
                e2[a.arg] = ev(v, m, env, depth)
            for k in n.keywords:
                e2[k.arg] = ev(k.value, m, env, depth)
            for st in fdef.body:
                if isinstance(st, ast.Return):
                    return ev(st.value, fm, e2, depth + 1)
            raise Unresolved("no return")
        raise Unresolved(ast.unparse(n)[:60])
    raise Unresolved(type(n).__name__ + ":" + ast.unparse(n)[:60])


def enum_members(cd, m, as_dict=False):
    d = {}
    for st in cd.body:
        if isinstance(st, ast.Assign) and isinstance(st.targets[0], ast.Name):
            try:
                d[st.targets[0].id] = EnumMember(ev(st.value, m, {}))
            except Unresolved:
                pass
    return d if as_dict else list(d.values())


# lookup of functions must return a marker, not evaluate the def
_orig_ev = ev


def ev(n, m, env, depth=0):  # noqa: F811
    if isinstance(n, ast.FunctionDef):
        return ("func", n, m)
    if isinstance(n, ast.ClassDef):
        return n
    return _orig_ev(n, m, env, depth)


def bundle_options(fdef, fm):
    """Options applied, in order, by a decorator factory like add_common_options()."""
    inner = next(s for s in fdef.body if isinstance(s, ast.FunctionDef))
    out = []
    for st in inner.body:
        if isinstance(st, ast.Expr) and isinstance(st.value, ast.Call):
            c = st.value
            if isinstance(c.func, ast.Call):  # add_common_options()(cmd)
                fn = ev(c.func.func, fm, {})
                out += bundle_options(fn[1], fn[2])
            else:
                try:
                    o = ev(c.func, fm, {})
                except Unresolved:
                    continue
                if isinstance(o, Opt):
                    out.append(o)
    return out


def decorator_options(d, m):
    """Return list of Opt applied (in application order) by one decorator node."""
    if isinstance(d, ast.Call):
        f = d.func
        if isinstance(f, ast.Attribute) and isinstance(f.value, ast.Name) and f.value.id == "click":
            if f.attr in ("option", "argument"):
                return [ev(d, m, {})]
            return []
        try:
            fn = ev(f, m, {})
        except Unresolved:
            return []
        if isinstance(fn, tuple) and fn[0] == "func":
            # decorator factory: either returns click.option(...) or is a bundle
            try:
                r = ev(d, m, {})
                if isinstance(r, Opt):
                    return [r]
            except Unresolved:
                pass
            try:
                return bundle_options(fn[1], fn[2])
            except StopIteration:
                return []
        return []
    if isinstance(d, (ast.Name, ast.Attribute)):
        try:
            v = ev(d, m, {})
        except Unresolved:
            return []
        if isinstance(v, Opt):
            return [v]
    return []


def find_command(modname, attr):
    m = mod(modname)
    node = m.glob.get(attr)
    if node is None and attr in m.imports:
        mn, a = m.imports[attr]
        return find_command(mn, a)
    if not isinstance(node, ast.FunctionDef):
        raise Unresolved(f"{modname}:{attr}")
    return build_command(node, m)


def build_command(fdef, m):
    kind, cargs, ckw = None, [], {}
    for d in fdef.decorator_list:
        if isinstance(d, ast.Call) and isinstance(d.func, ast.Attribute) and isinstance(d.func.value, ast.Name) and d.func.value.id == "click" and d.func.attr in ("command", "group"):
            kind = d.func.attr
            cargs = d.args
            ckw = {k.arg: k.value for k in d.keywords}
    applied = []
    for d in reversed(fdef.decorator_list):
        applied += decorator_options(d, m)
    params = list(reversed(applied))
    name = ev(cargs[0], m, {}) if cargs else fdef.name.lower().replace("_", "-")
    helptext = None
    if "help" in ckw:
        try:
            helptext = ev(ckw["help"], m, {})
        except Unresolved as e:
            print("HELP UNRESOLVED", fdef.name, e); helptext = "<unresolved>"
    else:
        doc = ast.get_docstring(fdef, clean=True)
        helptext = doc
    c = Cmd(name=name, kind=kind, help=helptext, short_help=ev(ckw["short_help"], m, {}) if "short_help" in ckw else None,
            epilog=ev(ckw["epilog"], m, {}) if "epilog" in ckw else None,
            hidden=ev(ckw["hidden"], m, {}) if "hidden" in ckw else False,
            context_settings=ev(ckw["context_settings"], m, {}) if "context_settings" in ckw else None,
            add_help_option=ev(ckw["add_help_option"], m, {}) if "add_help_option" in ckw else True,
            params=params, commands={})
    if kind == "group":
        subs = {}
        if "lazy_commands" in ckw:
            lc = ev(ckw["lazy_commands"], m, {})
            for k, v in lc.items():
                mn, a = v.split(":")
                subs[k] = find_command(mn, a)
        if "commands" in ckw:
            for k, v in ckw["commands"].items() if False else []:
                pass
            dn = ckw["commands"]
            if isinstance(dn, ast.Dict):
                for k, v in zip(dn.keys, dn.values):
                    key = ev(k, m, {})
                    vv = ev(v, m, {})
                    if isinstance(vv, tuple) and vv[0] == "func":
                        subs[key] = build_command(vv[1], vv[2]); subs[key].name = key
            elif isinstance(dn, ast.List):
                for v in dn.elts:
                    vv = ev(v, m, {})
                    if isinstance(vv, tuple) and vv[0] == "func":
                        sc = build_command(vv[1], vv[2])
                        subs[sc.name] = sc
        # group.add_command(x) / @group.command in the same module
        for st in m.tree.body:
            if isinstance(st, ast.Expr) and isinstance(st.value, ast.Call) and isinstance(st.value.func, ast.Attribute) and st.value.func.attr == "add_command" and isinstance(st.value.func.value, ast.Name) and st.value.func.value.id == fdef.name:
                vv = ev(st.value.args[0], m, {})
                if isinstance(vv, tuple) and vv[0] == "func":
                    sc = build_command(vv[1], vv[2])
                    nm = ev(st.value.args[1], m, {}) if len(st.value.args) > 1 else sc.name
                    subs[nm] = sc
        c.commands = subs
    return c


def opt_json(o):
    kw = dict(o.kw)
    t = kw.pop("type", None)
    td = None
    if isinstance(t, Ty):
        td = {k: v for k, v in t.__dict__.items()}
    elif t == "<unresolved>":
        td = {"kind": "unresolved"}
    default = kw.get("default")
    if isinstance(default, EnumMember):
        default = default.value
    return {"kind": o.kind, "decls": o.decls, "type": td, "is_flag": kw.get("is_flag"), "flag_value": kw.get("flag_value"), "multiple": kw.get("multiple", False),
            "required": kw.get("required", False), "default": default if not isinstance(default, (Ty, Opt, tuple)) else "<obj>", "help": kw.get("help"), "metavar": kw.get("metavar"),
            "hidden": kw.get("hidden", False), "nargs": kw.get("nargs", 1), "count": kw.get("count", False), "envvar": kw.get("envvar"), "show_default": kw.get("show_default"),
            "is_eager": kw.get("is_eager", False), "expose_value": kw.get("expose_value", True)}


def cmd_json(c):
    return {"name": c.name, "kind": c.kind, "help": c.help, "short_help": c.short_help, "epilog": c.epilog, "hidden": c.hidden, "context_settings": c.context_settings,
            "add_help_option": c.add_help_option, "params": [opt_json(p) for p in c.params], "commands": {k: cmd_json(v) for k, v in c.commands.items()}}


sys.path.insert(0, ROOT)
os.chdir(ROOT)
main = mod("ggshield.__main__")
root = build_command(main.glob["cli"], main)
root.name = "ggshield"
json.dump(cmd_json(root), open(sys.argv[2], "w"), indent=1, default=lambda x: repr(x))
def walk(c, p=""):
    path = (p + " " + c.name).strip()
    unresolved = [o.decls for o in c.params if any(v == "<unresolved>" for v in o.kw.values())]
    print(f"{path:45} params={len(c.params):2} subs={len(c.commands)} {'UNRESOLVED '+str(unresolved) if unresolved else ''}")
    for s in c.commands.values():
        walk(s, path)
walk(root)
