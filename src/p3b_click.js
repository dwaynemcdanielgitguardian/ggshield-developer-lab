
/* ============================== click 8.1.8, ported ==============================
   ggshield's command line is built with click 8.1.8. This is a line-by-line port of the
   parts of click that decide what a command line means and what error it prints:
   OptionParser (parser.py), Command/Group.parse_args, Parameter.handle_parse_result,
   the param types ggshield uses, and the UsageError family. The command tree and every
   --help page come from ggshield's own source (tools/extract_cli.py + render_help.py).
   Nothing here runs ggshield. */
class ClickErr{constructor(kind,msg,ctx,code){this.kind=kind;this.msg=msg;this.ctx=ctx||null;this.code=code==null?2:code;}}
class ClickExit{constructor(code,out){this.code=code;this.out=out||"";}}
const pyrepr=s=>{s=String(s);const q=s.includes("'")&&!s.includes('"')?'"':"'";
  return q+s.replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/\t/g,"\\t").replace(/\r/g,"\\r").replace(new RegExp(q,"g"),"\\"+q)+q;};
/* difflib.SequenceMatcher(None, a, b).ratio() and get_close_matches(word, poss, 3, 0.6) */
function seqRatio(a,b){const b2j={};for(let j=0;j<b.length;j++)(b2j[b[j]]=b2j[b[j]]||[]).push(j);
  const flm=(alo,ahi,blo,bhi)=>{let bi=alo,bj=blo,bs=0,j2len={};
    for(let i=alo;i<ahi;i++){const nj={};for(const j of b2j[a[i]]||[]){if(j<blo)continue;if(j>=bhi)break;const k=nj[j]=(j2len[j-1]||0)+1;if(k>bs){bi=i-k+1;bj=j-k+1;bs=k;}}j2len=nj;}
    return [bi,bj,bs];};
  let M=0;const q=[[0,a.length,0,b.length]];
  while(q.length){const [alo,ahi,blo,bhi]=q.pop();const [i,j,k]=flm(alo,ahi,blo,bhi);
    if(k){M+=k;if(alo<i&&blo<j)q.push([alo,i,blo,j]);if(i+k<ahi&&j+k<bhi)q.push([i+k,ahi,j+k,bhi]);}}
  const T=a.length+b.length;return T?2*M/T:1;}
function closeMatches(word,poss){const r=[];for(const x of poss){const s=seqRatio(x,word);if(s>=0.6)r.push([s,x]);}
  r.sort((p,q)=>q[0]-p[0]||(q[1]>p[1]?1:q[1]<p[1]?-1:0));return r.slice(0,3).map(x=>x[1]);}

const CK={
  param:i=>CLICK.P[i],
  node(path){let n=CLICK.T;for(const c of path)n=n.c[c];return n;},
  help:path=>CLICK.H[path.join(" ")],
  usage(path){const h=CK.help(path)||"";const i=h.indexOf("\n\n");return i<0?h.replace(/\n$/,""):h.slice(0,i);},
  cmdPath:path=>["ggshield",...path].join(" "),
};
const isLong=o=>/^[^A-Za-z0-9]{2}/.test(o)||(o.length>2&&!/^-[^-]$/.test(o.slice(0,2))&&o[0]===o[1]);
const splitOpt=o=>{const f=o[0];if(/[A-Za-z0-9]/.test(f))return ["",o];if(o.slice(1,2)===f)return [o.slice(0,2),o.slice(2)];return [f,o.slice(1)];};

/* OptionParser for one command (click/parser.py) */
function makeParser(node){const P=node.p.map(CK.param);const sh={},lg={},args=[],prefixes=new Set();
  for(const q of P){if(q.kind==="argument"){args.push(q);continue;}
    const add=(opts,act,konst)=>{for(const o of opts){const [pre]=splitOpt(o);prefixes.add(pre);const ent={q,act,konst,takes:act==="store"||act==="append"};if(pre.length===1)sh[o]=ent;else lg[o]=ent;}};
    const mult=!!q.mult;
    if(q.count)add(q.opts,"count");
    else if(q.flag){add(q.opts,mult?"append_const":"store_const",true);if(q.sec&&q.sec.length)add(q.sec,mult?"append_const":"store_const",false);}
    else add(q.opts,mult?"append":"store");}
  if(!prefixes.size)prefixes.add("-");
  return {P,sh,lg,args,prefixes,ign:!!node.ign};}
function runParser(ps,argv,ctx){const st={opts:{},largs:[],rargs:argv.slice(),order:[]};const interspersed=!ctx.group;
  const proc=(ent,value)=>{const n=ent.q.name;
    if(ent.act==="store")st.opts[n]=value;else if(ent.act==="store_const")st.opts[n]=ent.konst;
    else if(ent.act==="append")(st.opts[n]=st.opts[n]||[]).push(value);else if(ent.act==="append_const")(st.opts[n]=st.opts[n]||[]).push(ent.konst);
    else if(ent.act==="count")st.opts[n]=(st.opts[n]||0)+1;st.order.push(ent.q);};
  const getVal=(name,ent)=>{if(st.rargs.length<1)throw new ClickErr("badopt",`Option ${pyrepr(name)} requires an argument.`);return st.rargs.shift();};
  const matchLong=(opt,explicit)=>{const ent=ps.lg[opt];
    if(!ent){const e=new ClickErr("nosuch",`No such option: ${opt}`,ctx);e.poss=closeMatches(opt,Object.keys(ps.lg));throw e;}
    let v=null;if(ent.takes){if(explicit!=null)st.rargs.unshift(explicit);v=getVal(opt,ent);}
    else if(explicit!=null)throw new ClickErr("badopt",`Option ${pyrepr(opt)} does not take a value.`);
    proc(ent,v);};
  const matchShort=arg=>{let stop=false,i=1;const pre=arg[0],unknown=[];
    for(const ch of arg.slice(1)){const opt=pre+ch;const ent=ps.sh[opt];i++;
      if(!ent){if(ps.ign){unknown.push(ch);continue;}throw new ClickErr("nosuch",`No such option: ${opt}`,ctx);}
      let v=null;if(ent.takes){if(i<arg.length){st.rargs.unshift(arg.slice(i));stop=true;}v=getVal(opt,ent);}
      proc(ent,v);if(stop)break;}
    if(ps.ign&&unknown.length)st.largs.push(pre+unknown.join(""));};
  const procOpts=arg=>{let lo=arg,ex=null;if(arg.includes("=")){const k=arg.indexOf("=");lo=arg.slice(0,k);ex=arg.slice(k+1);}
    try{matchLong(lo,ex);}catch(e){if(!(e instanceof ClickErr)||e.kind!=="nosuch")throw e;
      if(!ps.prefixes.has(arg.slice(0,2))){matchShort(arg);return;}
      if(!ps.ign)throw e;st.largs.push(arg);}};
  while(st.rargs.length){const arg=st.rargs.shift();
    if(arg==="--")break;
    else if(ps.prefixes.has(arg.slice(0,1))&&arg.length>1)procOpts(arg);
    else if(interspersed)st.largs.push(arg);
    else{st.rargs.unshift(arg);break;}}
  /* _process_args_for_args + _unpack_args */
  let rest=st.largs.concat(st.rargs);const spec=ps.args.map(q=>q.nargs==null?1:q.nargs);const rv=[];let spos=null;const dq=rest.slice();
  const fetch=c=>c.length?(spos==null?c.shift():c.pop()):null;const sq=spec.slice();
  while(sq.length){const n=fetch(sq);if(n==null)continue;if(n===1)rv.push(fetch(dq));else if(n>1){const x=[];for(let k=0;k<n;k++)x.push(fetch(dq));if(spos!=null)x.reverse();rv.push(x);}
    else{spos=rv.length;rv.push(null);}}
  if(spos!=null){rv[spos]=dq.splice(0);const tail=rv.splice(spos+1).reverse();rv.push(...tail);}
  ps.args.forEach((q,i)=>{st.opts[q.name]=rv[i];st.order.push(q);});
  return {opts:st.opts,args:dq,order:st.order};}

/* param types */
function convert(q,v,ctx,env){const t=q.t||{k:"text"};const fail=m=>{throw new ClickErr("badparam",m,ctx).withParam(q);};
  switch(t.k){
    case "choice":{const ch=t.c;const hit=t.cs===false?ch.find(c=>c.toLowerCase()===String(v).toLowerCase()):ch.find(c=>c===v);
      if(hit!=null)return hit;fail(ch.length===1?`${pyrepr(v)} is not ${pyrepr(ch[0])}.`:`${pyrepr(v)} is not one of ${ch.map(pyrepr).join(", ")}.`);}
    case "integer":case "intrange":{const s=String(v).trim();if(!/^[+-]?\d+(_\d+)*$/.test(s))fail(`${pyrepr(v)} is not a valid ${t.k==="intrange"?"integer range":"integer"}.`);
      const n=parseInt(s.replace(/_/g,""),10);if(t.k==="intrange"){const lt=t.min!=null&&n<t.min,gt=t.max!=null&&n>t.max;
        if(lt||gt)fail(`${n} is not in the range ${t.min==null?"x<="+t.max:t.max==null?"x>="+t.min:t.min+"<=x<="+t.max}.`);}return n;}
    case "boolean":{if(typeof v==="boolean")return v;const s=String(v).trim().toLowerCase();if(["1","true","t","yes","y","on"].includes(s))return true;if(["0","false","f","no","n","off"].includes(s))return false;fail(`${pyrepr(v)} is not a valid boolean.`);}
    case "path":{const nm=t.file_okay&&!t.dir_okay?"File":t.dir_okay&&!t.file_okay?"Directory":"Path";
      if(t.file_okay&&t.allow_dash&&v==="-")return v;const kind=env.fs(v);
      if(!kind){if(!t.exists)return v;fail(`${nm} ${pyrepr(v)} does not exist.`);}
      if(!t.file_okay&&kind==="file")fail(`${nm} ${pyrepr(v)} is a file.`);
      if(!t.dir_okay&&kind==="dir")fail(`${nm} ${pyrepr(v)} is a directory.`);return v;}
    case "filename":{if(v==="-")return v;const kind=env.fs(v);if(kind!=="file")fail(`'${v}': ${kind==="dir"?"Is a directory":"No such file or directory"}`);return v;}
    default:return v;}}
ClickErr.prototype.withParam=function(q){this.param=q;return this;};

/* Parameter.handle_parse_result, for every param in click's processing order */
function processParams(ctx,ps,parsed,env){
  const decl=ps.P;const inv=parsed.order;const idx=q=>{const i=inv.indexOf(q);return i<0?Infinity:i;};
  const ordered=decl.map((q,i)=>[q,i]).sort((x,y)=>((!x[0].eager)-(!y[0].eager))||(idx(x[0])-idx(y[0]))||(x[1]-y[1])).map(x=>x[0]);
  for(const q of ordered){let v=parsed.opts[q.name];let src="cmd";
    if(v===undefined||v===null){v=null;src=null;if(q.envvar){for(const k of [].concat(q.envvar)){const e=env.getenv(k);if(e){v=(q.mult||(q.nargs!=null&&q.nargs!==1))?e.trim().split(/\s+/):e;src="env";break;}}}
      if(v==null&&q.default!=null){v=q.default;src="default";}}
    /* type_cast_value */
    let cv;if(v==null)cv=(q.mult||q.nargs===-1)?[]:null;
    else if(q.mult)cv=[].concat(v).map(x=>convert(q,x,ctx,env));
    else if(q.nargs===-1)cv=[].concat(v).map(x=>convert(q,x,ctx,env));
    else cv=convert(q,v,ctx,env);
    const missing=cv==null||((q.nargs!=null&&q.nargs!==1||q.mult)&&Array.isArray(cv)&&!cv.length);
    if(q.req&&missing){let m=`Missing ${q.kind==="argument"?"argument":"option"} ${q.hint}.`;
      if(q.t&&q.t.k==="choice")m+=` Choose from:\n\t${q.t.c.join(",\n\t")}`;throw new ClickErr("missing",m,ctx).withParam(q);}
    /* callbacks that end the command or come from ggshield's own code */
    if(q.help_opt&&cv)throw new ClickExit(0,CK.help(ctx.path));
    if(q.version_opt&&cv)throw new ClickExit(0,CLICK.V);
    const cb=CLICK_CALLBACKS[ctx.path.join(" ")+":"+q.name];if(cb&&cv!=null)cv=cb(cv,ctx,env,q);
    ctx.params[q.name]=cv;ctx.src[q.name]=src;}}

function makeContext(path,argv,parent,env){const node=CK.node(path);const ctx={path,node,group:!!node.g,params:{},src:{},parent};
  if(!argv.length&&node.g)throw new ClickExit(0,CK.help(path));
  const ps=makeParser(node);const parsed=runParser(ps,argv,ctx);processParams(ctx,ps,parsed,env);
  let rest=parsed.args;
  if(node.g){ctx.protected=rest.slice(0,1);ctx.args=rest.slice(1);}
  else if(rest.length)throw new ClickErr("usage",`Got unexpected extra argument${rest.length>1?"s":""} (${rest.join(" ")})`,ctx);
  return ctx;}

/* Group.invoke → resolve_command → sub-context, down to the leaf command */
function clickParse(argv,env){const ctxs=[];let ctx=makeContext([],argv,null,env);ctxs.push(ctx);
  while(ctx.group){if(!ctx.protected.length)throw new ClickErr("usage","Missing command.",ctx);
    const name=ctx.protected[0];const sub=ctx.node.c[name];
    if(!sub){if(splitOpt(name)[0])throw new ClickExit(0,CK.help(ctx.path));throw new ClickErr("usage",`No such command ${pyrepr(name)}.`,ctx);}
    ctx=makeContext(ctx.path.concat(name),ctx.args,ctx,env);ctxs.push(ctx);}
  /* one flat view of the values: the leaf command wins, unset values fall back to the parent groups */
  const p={};for(const c of ctxs)for(const k in c.params){const v=c.params[k];if(p[k]===undefined||(v!=null&&v!==false&&!(Array.isArray(v)&&!v.length)))p[k]=v;}
  return {ctx,ctxs,path:ctx.path.join(" "),p};}

/* UsageError.show() / ClickException.show(): what click prints on stderr */
function clickFormat(e){if(e instanceof ClickExit)return {code:e.code,text:e.out,err:false};
  let m=e.msg;if(e.kind==="nosuch"&&e.poss&&e.poss.length){const s=e.poss.slice().sort().join(", ");m+=" "+(e.poss.length===1?`Did you mean ${s}?`:`(Possible options: ${s})`);}
  if(e.kind==="badparam"&&e.param)m=`Invalid value for ${e.hint||e.param.hint}: ${m}`;
  if(e.kind==="badparam"&&!e.param&&e.hint)m=`Invalid value for ${e.hint}: ${m}`;
  let head="";if(e.ctx)head=`${CK.usage(e.ctx.path)}\nTry '${CK.cmdPath(e.ctx.path)} -h' for help.\n\n`;
  return {code:e.code,text:`${head}Error: ${m}\n`,err:true};}
/* a UsageError raised inside a command body (ggshield commands without @exception_wrapper) */
function usageFail(res,msg,hint){const e=new ClickErr(hint?"badparam":"usage",msg,res.ctx);if(hint)e.hint=hint;return clickFormat(e);}
/* an error caught by ggshield's @exception_wrapper → handle_exception → ui.display_error */
function wrappedFail(msg,code){return {code:code==null?2:code,text:`\nError: ${msg}\n`,err:true};}

/* parameter callbacks from ggshield's source that can reject input */
const CLICK_CALLBACKS={
  /* cmd/secret/scan/path.py: _expand_paths_callback → utils/files.py expand_path_args */
  "secret scan path:paths":(v,ctx,env,q)=>{for(const raw of v){
      if(raw.startsWith("@")){const f=raw.slice(1);if(env.fs(f)!=="file")throw new ClickErr("badparam",`Path list file '${f}' does not exist or is not a file.`,ctx).withParam(q);
        const lines=(env.read(f)||"").split("\n");lines.forEach((l,i)=>{l=l.trim();if(l&&!env.fs(l))throw new ClickErr("badparam",`In '${f}', line ${i+1}: path '${l}' does not exist.`,ctx).withParam(q);});}
      else if(!env.fs(raw))throw new ClickErr("badparam",`Path '${raw}' does not exist.`,ctx).withParam(q);}
    if(!v.length)throw new ClickErr("badparam","No paths provided.",ctx).withParam(q);return v;},
};
