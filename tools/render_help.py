"""Rebuild ggshield's command tree with the real click 8.1.8 (the version ggshield pins),
from cli_tree.json, and render every command's --help exactly as click would.
No ggshield code runs here: only click.
Also renders click's error messages for a set of test command lines, so the
game's JavaScript parser can be checked against click itself."""
import json, sys
import click
from click.testing import CliRunner

T = json.load(open(sys.argv[1]))
VERSION = sys.argv[3] if len(sys.argv) > 3 else "1.57.0"


def mktype(t):
    if not t:
        return None
    k = t["kind"]
    if k == "choice":
        return click.Choice(t["choices"], case_sensitive=t.get("case_sensitive", True))
    if k == "path":
        return click.Path(**{x: t[x] for x in ("exists", "file_okay", "dir_okay", "allow_dash") if x in t})
    if k == "intrange":
        return click.IntRange(t.get("min"), t.get("max"))
    if k in ("int", "click.INT"):
        return click.INT
    if k in ("str", "click.STRING"):
        return click.STRING
    if k == "click.UNPROCESSED":
        return click.UNPROCESSED
    if k == "bool":
        return click.BOOL
    if k == "float":
        return click.FLOAT
    if k == "file":
        return click.File()
    return None


def mkparam(p):
    kw = {}
    ty = mktype(p["type"])
    if ty is not None:
        kw["type"] = ty
    d = p["default"]
    if d not in ("<obj>", "<unresolved>"):
        kw["default"] = d
    for k in ("required", "nargs", "envvar", "metavar"):
        if p.get(k) not in (None, "<unresolved>"):
            kw[k] = p[k]
    if p["kind"] == "argument":
        if p.get("is_eager"):
            kw["is_eager"] = True
        return click.Argument(p["decls"], **kw)
    for k in ("help", "hidden", "multiple", "count", "show_default", "is_eager"):
        if p.get(k) not in (None, "<unresolved>"):
            kw[k] = p[k]
    if p.get("is_flag"):
        kw["is_flag"] = True
        if p.get("flag_value") is not None:
            kw["flag_value"] = p["flag_value"]
    return click.Option(p["decls"], **kw)


class NaturalGroup(click.Group):
    def list_commands(self, ctx):
        return list(self.commands)


def noop(**kw):
    pass


def mk(node, root=False):
    params = [mkparam(p) for p in node["params"]]
    common = dict(name=node["name"], params=params, help=node["help"] if node["help"] != "<unresolved>" else None, short_help=node["short_help"],
                  epilog=node["epilog"], hidden=bool(node["hidden"]), add_help_option=node["add_help_option"] is not False, callback=noop)
    cs = dict(node.get("context_settings") or {})
    if root:
        cs.setdefault("help_option_names", ["-h", "--help"])
    if cs:
        common["context_settings"] = cs
    if node["kind"] == "group":
        cls = NaturalGroup if node["name"] == "hmsl" else click.Group
        g = cls(commands={k: mk(v) for k, v in node["commands"].items()}, **common)
        return g
    return click.Command(**common)


root = mk(T, root=True)
root = click.version_option(version=VERSION, prog_name="ggshield")(root)
runner = CliRunner()


def run(args):
    r = runner.invoke(root, args, prog_name="ggshield", terminal_width=80)
    return r.output, r.exit_code


HELP = {}


def walk(node, path):
    out, code = run(path + ["--help"])
    HELP[" ".join(path)] = out
    for k, v in node["commands"].items():
        walk(v, path + [k])


walk(T, [])
HELP["__version__"] = run(["--version"])[0]
tests = [l.rstrip("\n") for l in open(sys.argv[4])] if len(sys.argv) > 4 else []
import shlex
ERR = {}
for t in tests:
    if not t.strip():
        continue
    out, code = run(shlex.split(t))
    ERR[t] = [out, code]
json.dump({"help": HELP, "errors": ERR}, open(sys.argv[2], "w"), indent=1)
print(len(HELP), "help pages;", len(ERR), "error cases")
print(HELP[""][:1500])
print(HELP["install"])


# ---- compact tree for the game's JavaScript parser, taken from the click objects themselves
def ty(p):
    t = p.type
    if isinstance(t, click.Choice):
        return {"k": "choice", "c": list(t.choices), "cs": t.case_sensitive}
    if isinstance(t, click.IntRange):
        return {"k": "intrange", "min": t.min, "max": t.max}
    if isinstance(t, click.Path):
        return {"k": "path", "exists": t.exists, "file_okay": t.file_okay, "dir_okay": t.dir_okay, "allow_dash": t.allow_dash}
    return {"k": t.name}


def compact(cmd, path):
    ctx = click.Context(cmd, info_name=" ".join(["ggshield"] + path), help_option_names=["-h", "--help"])
    ps = []
    for p in cmd.get_params(ctx):
        d = {"name": p.name, "kind": p.param_type_name, "opts": list(p.opts), "sec": list(getattr(p, "secondary_opts", [])), "t": ty(p),
             "req": p.required, "nargs": p.nargs, "mult": p.multiple, "eager": p.is_eager, "hint": p.get_error_hint(ctx),
             "flag": bool(getattr(p, "is_flag", False)), "count": bool(getattr(p, "count", False)), "default": p.default if isinstance(p.default, (str, int, bool, type(None))) else None,
             "help_opt": p.name == "help", "version_opt": p.name == "version", "envvar": p.envvar if isinstance(p.envvar, str) else None}
        ps.append(d)
    node = {"params": ps, "ign": bool(cmd.context_settings.get("ignore_unknown_options")), "group": isinstance(cmd, click.Group)}
    if isinstance(cmd, click.Group):
        node["cmds"] = {k: compact(cmd.commands[k], path + [k]) for k in cmd.list_commands(ctx)}
        node["order"] = list(cmd.list_commands(ctx))
    return node


json.dump({"tree": compact(root, []), "help": HELP, "version": HELP["__version__"]}, open(sys.argv[2].replace(".json", "_game.json"), "w"), separators=(",", ":"))
