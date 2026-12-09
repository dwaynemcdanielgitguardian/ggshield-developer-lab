
/* ============================== fake secrets ==============================
   Every key is generated in your browser when the page loads, from pieces, so this file
   holds no key-shaped string for a scanner to trip on. None of them work anywhere. */
const RNG=(()=>{const a=new Uint32Array(1);return ()=>{crypto.getRandomValues(a);return a[0]/4294967296;};})();
const pick=a=>a[Math.floor(RNG()*a.length)];
const CH={UP:"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",AN:"abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789",HEX:"0123456789abcdef",D:"0123456789",B64:"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/"};
const rnd=(n,set)=>{let s="";for(let i=0;i<n;i++)s+=set[Math.floor(RNG()*set.length)];return s;};
const MK={
  aws:()=>"AK"+"IA"+rnd(16,CH.UP), awsS:()=>rnd(40,CH.B64),
  stripe:()=>["sk","live",rnd(26,CH.AN)].join("_"),
  ghp:()=>["gh","p"].join("")+"_"+rnd(36,CH.AN),
  slack:()=>["xo","xb"].join("")+"-"+rnd(12,CH.D)+"-"+rnd(13,CH.D)+"-"+rnd(24,CH.AN),
  openai:()=>["sk","proj"].join("-")+"-"+rnd(48,CH.AN),
  pgpw:()=>rnd(20,CH.AN),
  hex:()=>rnd(32,CH.HEX),
  gg:()=>"8"+rnd(63,CH.HEX)};
/* one set of keys per visit; whether each one is still live is decided at random, the way
   LossyInc Range decides it */
const KEYS={};
for(const k of ["stripe","ghp","slack","openai","aws","pgpw","hex","gg","aws2"])KEYS[k]=k==="aws2"?MK.aws():MK[k]();
KEYS.awsS=MK.awsS();KEYS.aws2S=MK.awsS();KEYS.stripe2=MK.stripe();KEYS.fixture=MK.hex();KEYS.ghpOld=MK.ghp();KEYS.saTok=MK.gg();
const VALID={};
/* detectors: [name, regex, match names, validity pool] */
const DETECTORS=[
  ["AWS Keys",new RegExp("AKIA[A-Z2-7]{16}"),"client_id",["valid","failed_to_check"]],
  ["Stripe Keys",new RegExp("sk_live_[A-Za-z0-9]{24,}"),"apikey",["valid","failed_to_check"]],
  ["GitHub Personal Access Token",new RegExp("ghp_[A-Za-z0-9]{36}"),"apikey",["valid","failed_to_check"]],
  ["Slack Bot Token",new RegExp("xoxb-[0-9]{10,13}-[0-9]{10,13}-[A-Za-z0-9]{24}"),"apikey",["valid","failed_to_check"]],
  ["OpenAI Project API Key",new RegExp("sk-proj-[A-Za-z0-9]{40,}"),"apikey",["valid","failed_to_check"]],
  ["PostgreSQL Credentials",new RegExp("postgres(?:ql)?://[a-z_]+:[A-Za-z0-9]{12,}@[a-z0-9.-]+(?::\\d+)?/[a-z_]+"),"connection_uri",["valid","failed_to_check"]],
  ["Generic High Entropy Secret",new RegExp("(?:token|secret|password|api_key|apikey)\\w*\\s*[:=]\\s*[\"']([A-Za-z0-9+/_-]{24,})[\"']","i"),"apikey",["no_checker"]]];
const VTXT={valid:"Valid",invalid:"Invalid",failed_to_check:"Failed to Check",no_checker:"No Checker",unknown:"Unknown"};
function validityOf(v){if(!VALID[v])VALID[v]=pick(DETECTORS.find(d=>d[1].test(v))?.[3]||["no_checker"]);return VALID[v];}
function sha(s){let h1=0x811c9dc5,out="";for(let r=0;r<8;r++){for(let i=0;i<s.length;i++){h1^=s.charCodeAt(i)+r*131;h1=Math.imul(h1,16777619)>>>0;}out+=h1.toString(16).padStart(8,"0");}return out;}
/* ggshield's censor_string: keep the first and last sixth, star out the rest */
function censor(t){const n=t.length;if(n<=2)return "*".repeat(n);if(n===3)return "**"+t[2];const k=Math.min(Math.ceil(n/6),60);return t.slice(0,k)+t.slice(k,n-k).replace(/[^+\-_=.\s:/@]/g,"*")+t.slice(n-k);}
/* find secrets in text: [{line, col, len, value, detector, matchName}] */
function detect(text){const out=[];const lines=String(text).split("\n");
  lines.forEach((ln0,li)=>{const taken=[];
    for(const [name,re,mname] of DETECTORS){const rg=new RegExp(re.source,re.flags.replace("g","")+"g");let m;
      while((m=rg.exec(ln0))){let v=m[0],c=m.index;if(m[1]){v=m[1];c=m.index+m[0].indexOf(m[1]);}
        if(taken.some(([a,b])=>c<b&&c+v.length>a))continue;if(/^\$\{|^\$[A-Z]|os\.environ|process\.env/.test(v))continue;
        taken.push([c,c+v.length]);out.push({line:li+1,col:c,len:v.length,value:v,detector:name,matchName:mname});}}});
  return out;}

/* ============================== the simulated machine ============================== */
const HOME="/Users/you";
const AGENTS={"claude-code":["Claude Code","~/.claude/settings.json"],"cursor":["Cursor","~/.cursor/hooks.json"],"codex":["Codex","~/.codex/hooks.json"],"copilot":["Copilot CLI","~/.copilot/hooks/hooks.json"],"vscode":["VSCode","~/.copilot/hooks/hooks.json"],"vibe":["Mistral Vibe","~/.vibe/hooks.toml"],"kiro":["Kiro","~/.kiro/hooks/ggshield.json"],"junie":["Junie CLI","~/.junie/config.json"]};
const DETECTED_AGENTS=["claude-code","cursor"];
const SCOPES_DEFAULT=["scan","honeytokens:check","endpoints:send","ai-discover:send"];
const ORG={github:"github.example",gitlab:"gitlab-legacy.example"};
let SIM=null;
function newSim(){return {host:"dev@lossyinc",cwd:"~",authed:false,tokenExpired:false,env:{},rc:[],lastExit:0,
  hooks:{"pre-commit":false,"pre-push":false},sysHooks:false,ai:{},honey:false,doctor:false,
  ws:{remediation:{},sa:null,ciSecret:false},lastFound:[],repos:{},pendingConfirm:null,ev:[],server:null,versionSeen:false};}
function mkRepo(name,o){o=o||{};const r={name,host:o.host||ORG.github,files:Object.assign({},o.files||{}),staged:{},commits:[],pushed:0,hooksPath:o.hooksPath||null,hookFiles:Object.assign({},o.hookFiles||{}),remotePR:!!o.remotePR,branch:"main"};
  (o.history||[]).forEach(c=>{r.commits.push(Object.assign({sha:rnd(40,CH.HEX),author:"Jonah Quispe",email:"jonah.quispe@lossy.example",date:"Tue Oct 14 10:22:31 2025 -0500"},c));});
  r.pushed=r.commits.length;SIM.repos[name]=r;return r;}
const repo=()=>{const m=SIM.cwd.match(/^~\/([^/]+)/);return m?SIM.repos[m[1]]:null;};
const wsIgnored=new Set();

/* ============================== output helpers ============================== */
/* terminal lines are arrays of [text, class] pieces */
const O=(t,c)=>[[t,c||""]];
function outFindings(groups,opts){/* groups: [{header?, file, content, hits}] */
  let s=[];
  for(const gr of groups){if(gr.header)s.push([gr.header,"key"]);
    const byDet={};gr.hits.forEach(h=>{(byDet[h.detector+"|"+h.value]=byDet[h.detector+"|"+h.value]||[]).push(h);});
    const n=Object.keys(byDet).length;
    s.push(["\n> ","bad"],[gr.file,"yel"],[`: ${n} ${n===1?"secret":"secrets"} detected\n`,""]);
    for(const k in byDet){const hs=byDet[k],h=hs[0],v=validityOf(h.value),known=gr.known&&gr.known(h.value);
      s.push(["\n>> ","bad"],["Secret detected: ",""],[h.detector,"sec"],["\n   Validity: ",""],[VTXT[v],v==="valid"?"bad":"warn"],
        [`\n   Occurrences: ${hs.length}\n   Known by GitGuardian dashboard: ${known?"YES":"NO"}\n   Incident URL: ${known?known:"N/A"}\n   Secret SHA: `,""],[sha(h.value),"dim"],["\n   Secret found in vault: No\n\n",""]);
      const lines=gr.content.split("\n");const first=Math.max(1,h.line-2),last=Math.min(lines.length,h.line+2);const pad=String(last).length;
      for(let L=first;L<=last;L++){let txt=lines[L-1];const mine=hs.filter(x=>x.line===L);
        mine.slice().sort((a,b)=>b.col-a.col).forEach(x=>{txt=txt.slice(0,x.col)+(opts&&opts.show?x.value:censor(x.value))+txt.slice(x.col+x.len);});
        s.push([String(L).padStart(pad)+" | ","dim"],[txt+"\n",mine.length?"":"dim"]);
        mine.forEach(x=>{const w=Math.max(x.len,x.matchName.length+2),left=Math.floor((w-x.matchName.length-2)/2);s.push([" ".repeat(pad+3+x.col)+"|"+"_".repeat(left)+x.matchName+"_".repeat(w-2-left-x.matchName.length)+"|\n","det"]);});}
    }}
  return s;}
function remediation(stage){const m=SIM.ws.remediation[stage];
  if(m)return [["\n"+m+"\n","warn"]];
  return [["\n[lab] Your workspace's default "+stage+" remediation message prints here. Security teams can replace it: Settings > Secrets Detection > Remediation Workflow.\n","rng"]].concat(stage==="pre-push"?[["  - if you use the pre-commit framework:\n\n     SKIP=ggshield-push git push\n\n  - otherwise (warning: the following command bypasses all pre-push hooks):\n\n     git push --no-verify\n","warn"]]:stage==="pre-commit"?[["[lab] The docs list two bypasses: SKIP=ggshield git commit -m \"commit message\" skips only ggshield, and git commit -m \"commit message\" -n skips every pre-commit check.\n","rng"]]:[]);}
const NOSECRETS=O("\nNo secrets have been found\n","ok");
function ignoredSet(r){const y=r&&r.files[".gitguardian.yaml"];const s=new Set();if(y)(y.match(/match:\s*([0-9a-f]{64})/g)||[]).forEach(m=>s.add(m.split(/:\s*/)[1]));wsIgnored.forEach(x=>s.add(x));return s;}
function filterIgnored(hits,r){const ig=ignoredSet(r);return hits.filter(h=>!ig.has(sha(h.value)));}
function scanFiles(files,r,opt){/* files: {path:content} → groups, hits */
  const groups=[];let all=[];
  for(const p of Object.keys(files)){if(opt&&opt.exclude&&opt.exclude.some(rx=>rx.test(p)))continue;
    let hits=filterIgnored(detect(files[p]),r);if(opt&&opt.ban)hits=hits.filter(h=>!opt.ban.includes(h.detector));
    if(hits.length){hits.forEach(h=>h.file=p);groups.push({file:p,content:files[p],hits,known:opt&&opt.known});all=all.concat(hits);}}
  return {groups,hits:all};}
function globRx(p){p=p.replace(/^["']|["']$/g,"");let r="^";for(let i=0;i<p.length;i++){const c=p[i];if(c==="*"){if(p[i+1]==="*"){r+=".*";i++;if(p[i+1]==="/")i++;}else r+="[^/]*";}else if(c==="?")r+="[^/]";else r+=c.replace(/[.+^${}()|[\]\\]/g,"\\$&");}return new RegExp(r+"$");}

/* ============================== shell ============================== */
function splitArgs(s){const out=[];let cur="",q=null,any=false;
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c===q)q=null;else cur+=c;continue;}
    if(c==='"'||c==="'"){q=c;any=true;continue;}if(/\s/.test(c)){if(cur||any){out.push(cur);cur="";any=false;}continue;}cur+=c;}
  if(cur||any)out.push(cur);return out;}
function splitChain(s){const parts=[];let cur="",q=null;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c===q)q=null;cur+=c;continue;}if(c==='"'||c==="'"){q=c;cur+=c;continue;}if(c==="&"&&s[i+1]==="&"){parts.push(cur);cur="";i++;continue;}cur+=c;}parts.push(cur);return parts.map(x=>x.trim()).filter(Boolean);}
function prompt(){return (SIM.host!=="dev@lossyinc"?SIM.host+":":"")+SIM.cwd+" $";}
async function runLine(line){const out=[];for(const part of splitChain(line)){const r=await runOne(part);if(r.out)out.push(...r.out);SIM.lastExit=r.code||0;if(r.code)break;}return out;}
async function runOne(line){let args=splitArgs(line);const envp={};
  if(args[0]==="sudo"){args.shift();envp.__root=true;}
  while(args.length&&/^[A-Z_][A-Z0-9_]*=/.test(args[0])){const [k,...v]=args.shift().split("=");envp[k]=v.join("=");}
  if(!args.length){Object.assign(SIM.env,envp);return {code:0};}
  if(SIM.pendingConfirm){const f=SIM.pendingConfirm;SIM.pendingConfirm=null;return f(line.trim());}
  const cmd=args[0],a=args.slice(1);
  const C=CMDS[cmd];if(!C)return {code:127,out:O(`zsh: command not found: ${cmd}\n`,"bad").concat(cmd.startsWith("gg")&&cmd!=="ggshield"?O("[lab] Did you mean ggshield?\n","rng"):[])};
  return await C(a,envp,line);}
const ENVV=(k,envp)=>envp&&k in envp?envp[k]:SIM.env[k];
const CMDS={
  clear:()=>{$("#tlog").innerHTML="";return {code:0};},
  pwd:()=>({code:0,out:O((SIM.cwd==="~"?HOME:SIM.cwd.replace("~",HOME))+"\n")}),
  ls:(a)=>{if(SIM.host==="git@gitlab-legacy")return {code:0,out:O("config  hooks  objects  refs  pre-receive.sample\n")};const r=repo();const all=a.includes("-a")||a.includes("-la")||a.includes("-al");
    if(!r){const names=Object.keys(SIM.repos);return {code:0,out:O((names.length?names.join("  "):"")+"\n")};}
    const top=new Set();Object.keys(r.files).forEach(p=>{const t=p.split("/")[0];if(all||!t.startsWith("."))top.add(p.includes("/")?t+"/":t);});if(all){top.add(".git/");}
    return {code:0,out:O([...top].sort().join("  ")+"\n")};},
  cd:(a)=>{const t=a[0]||"~";if(t==="~"||t===".."||t==="~/"){SIM.cwd="~";return {code:0};}const n=t.replace(/^~\//,"").replace(/\/$/,"");
    if(SIM.repos[n]){SIM.cwd="~/"+n;return {code:0};}return {code:1,out:O(`cd: no such file or directory: ${t}\n`,"bad")};},
  cat:(a)=>{const r=repo();const p=(a[0]||"").replace(/^\.\//,"");if(!p)return {code:1,out:O("cat: missing file operand\n","bad")};
    if(r&&r.files[p]!=null)return {code:0,out:O(r.files[p].replace(/\n?$/,"\n"))};if(r&&r.hookFiles[p]!=null)return {code:0,out:O(r.hookFiles[p].replace(/\n?$/,"\n"))};
    if(p==="~/.zshrc"||p===".zshrc")return {code:0,out:O(SIM.rc.join("\n")+"\n")};
    return {code:1,out:O(`cat: ${a[0]}: No such file or directory\n`,"bad")};},
  echo:(a)=>({code:0,out:O(a.map(x=>x==="$?"?String(SIM.lastExit):x.replace(/^\$([A-Z_][A-Z0-9_]*)$/,(m,k)=>SIM.env[k]!=null?SIM.env[k]:"")).join(" ")+"\n")}),
  export:(a)=>{a.forEach(x=>{const [k,...v]=x.split("=");if(v.length)SIM.env[k]=v.join("=");});SIM.ev.push({t:"export"});return {code:0};},
  unset:(a)=>{a.forEach(k=>delete SIM.env[k]);SIM.ev.push({t:"unset",k:a[0]});return {code:0};},
  env:()=>({code:0,out:O(Object.entries(SIM.env).map(([k,v])=>`${k}=${/KEY|TOKEN|SECRET/.test(k)?"****":v}`).join("\n")+"\n")}),
  help:()=>({code:0,out:labHelp()}),
  pip:(a)=>{if(a[0]==="install"&&a.includes("ggshield")){SIM.server&&(SIM.server.pip=true);SIM.ev.push({t:"pip"});return {code:0,out:O("[lab] pip installs ggshield (python>=3.8 is on this server).\nSuccessfully installed ggshield-1.57.0\n","dim")};}
    if(a[0]==="install"&&a.includes("pre-commit"))return {code:0,out:O("Successfully installed pre-commit\n","dim")};return {code:1,out:O("[lab] Only `pip install ggshield` and `pip install pre-commit` are simulated here.\n","rng")};},
  chmod:(a)=>{const p=a[a.length-1]||"";if(SIM.server&&/pre-receive$/.test(p)&&SIM.server.hookPlaced){SIM.server.exec=true;SIM.ev.push({t:"chmod"});return {code:0};}
    return {code:1,out:O(`chmod: ${p}: No such file or directory\n`,"bad")};},
  curl:(a,envp,line)=>{if(SIM.server&&/pre-receive-docker\.sample/.test(line)&&/>\s*\.git\/hooks\/pre-receive/.test(line)){SIM.server.hookPlaced=true;SIM.server.docker=true;SIM.ev.push({t:"hookfile"});return {code:0,out:O("  % Total    % Received % Xferd  Average Speed\n100  1342  100  1342    0     0   9851      0 --:--:-- --:--:-- --:--:--  9851\n","dim")};}
    return {code:1,out:O("[lab] The network is simulated: only the pre-receive sample download from the docs works here.\n","rng")};},
  mv:(a)=>{if(SIM.server&&/pre-receive\.sample$/.test(a[0]||"")&&/pre-receive$/.test(a[1]||"")){SIM.server.hookPlaced=true;SIM.ev.push({t:"hookfile"});return {code:0};}return {code:1,out:O("[lab] Nothing to move here.\n","rng")};},
  cp:(a)=>CMDS.mv(a),
  git:(a,envp,line)=>gitCmd(a,envp,line),
  ggshield:(a,envp,line)=>gg(a,envp,line),
  "pre-commit":(a)=>{if(a[0]==="install"){const r=repo();if(!r)return {code:1,out:O("An error has occurred: FatalError: git failed. Is it installed, and are you in a Git repository directory?\n","bad")};
    if(!r.files[".pre-commit-config.yaml"])return {code:1,out:O("[lab] No .pre-commit-config.yaml in this repo yet.\n","rng")};
    const t=a.includes("--hook-type")?a[a.indexOf("--hook-type")+1]:"pre-commit";return {code:0,out:O(`pre-commit installed at .git/hooks/${t}\n`)};}
    return {code:1,out:O("[lab] Only `pre-commit install` is simulated.\n","rng")};},
  exit:()=>{if(SIM.host==="git@gitlab-legacy"){SIM.host="dev@lossyinc";SIM.cwd="~";return {code:0,out:O("Connection to gitlab-legacy.example closed.\n","dim")};}return {code:0,out:O("[lab] This terminal stays open. Close the tab to leave the lab.\n","rng")};},
  ssh:(a)=>{if(/gitlab-legacy/.test(a.join(" "))&&SIM.server){SIM.host="git@gitlab-legacy";SIM.cwd="~/kiponly-platform.git";return {code:0,out:O("Welcome to gitlab-legacy.example (simulated)\n","dim")};}return {code:1,out:O("ssh: Could not resolve hostname\n","bad")};}};
function labHelp(){return [["[lab] This terminal simulates a developer laptop at Lossy Inc.. It understands:\n","rng"],
  ["  ggshield …        the commands taught in the lab, exactly as the ggshield docs write them\n  git status | add | commit | push | log | reset | config\n  ls, cd, cat, pwd, echo, export, unset, env, clear\n  A && B  runs B only if A succeeded. VAR=value cmd sets a variable for one command.\n","dim"],
  ["ggshield parses every command line the way ggshield 1.57.0 does: `ggshield -h` and `ggshield <command> -h` print its real help pages. Reference: https://docs.gitguardian.com/ggshield-docs/reference/overview\n","rng"]];}

/* ============================== git ============================== */
function hookFor(r,type){/* which hook runs, honoring a repo-local core.hooksPath (Husky and friends) */
  if(r.hooksPath){const f=r.hookFiles[r.hooksPath+"/"+type];return f?{gg:/ggshield/.test(f),path:r.hooksPath+"/"+type}:null;}
  if(r.hookFiles[".git/hooks/"+type])return {gg:/ggshield/.test(r.hookFiles[".git/hooks/"+type]),path:".git/hooks/"+type};
  if(SIM.host==="dev@lossyinc"&&(SIM.hooks[type]||SIM.sysHooks))return {gg:true,path:"~/.git/hooks/"+type};return null;}
function authOK(){const k=SIM.env.GITGUARDIAN_API_KEY;if(k!=null)return k===KEYS.gg?"ok":"bad";return SIM.authed?(SIM.tokenExpired?"expired":"ok"):"none";}
function needAuth(){const a=authOK();if(a==="ok")return null;
  if(a==="none")return {code:3,out:O("[lab] ggshield has no API key: run `ggshield auth login` first (exit code 3, authentication error).\n","bad")};
  if(a==="expired")return {code:3,out:O("[lab] Your personal access token has expired. Run `ggshield auth login` again (exit code 3, authentication error).\n","bad")};
  return {code:3,out:O("[lab] The API rejected the key in GITGUARDIAN_API_KEY (exit code 3, authentication error).\n","bad")};}
function gitCmd(a,envp){const r=repo();const sub=a[0];
  if(!r&&!["config","clone","--version"].includes(sub))return {code:128,out:O("fatal: not a git repository (or any of the parent directories): .git\n","bad")};
  if(sub==="status"){const st=Object.keys(r.staged),mod=Object.keys(r.files).filter(p=>!st.includes(p)&&r.dirty&&r.dirty.has(p));const ahead=r.commits.length-r.pushed;
    let s=`On branch ${r.branch}\n`;s+=ahead>0?`Your branch is ahead of 'origin/${r.branch}' by ${ahead} commit${ahead>1?"s":""}.\n  (use "git push" to publish your local commits)\n`:`Your branch is up to date with 'origin/${r.branch}'.\n`;
    if(st.length)s+="\nChanges to be committed:\n"+st.map(p=>`\tmodified:   ${p}\n`).join("");
    if(mod.length)s+="\nChanges not staged for commit:\n"+mod.map(p=>`\tmodified:   ${p}\n`).join("");
    if(!st.length&&!mod.length)s+="\nnothing to commit, working tree clean\n";return {code:0,out:O(s)};}
  if(sub==="add"){const ps=a.slice(1);if(!ps.length)return {code:0,out:O("Nothing specified, nothing added.\n","warn")};
    const dirty=[...(r.dirty||[])];const targets=ps.some(p=>p==="."||p==="-A"||p==="--all")?dirty:ps.map(p=>p.replace(/^\.\//,""));
    for(const p of targets){if(r.files[p]==null)return {code:128,out:O(`fatal: pathspec '${p}' did not match any files\n`,"bad")};r.staged[p]=r.files[p];r.dirty&&r.dirty.delete(p);}
    SIM.ev.push({t:"add"});return {code:0};}
  if(sub==="commit"){const mi=a.indexOf("-m");const msg=mi>=0?a[mi+1]:null;if(!msg)return {code:1,out:O("[lab] Use git commit -m \"message\" in the lab.\n","rng")};
    if(!Object.keys(r.staged).length)return {code:1,out:O(`On branch ${r.branch}\nnothing to commit, working tree clean\n`)};
    const noVerify=a.includes("-n")||a.includes("--no-verify");const skip=(ENVV("SKIP",envp)||"").split(",").includes("ggshield");
    const h=hookFor(r,"pre-commit");let out=[];
    if(h&&h.gg&&!noVerify&&!skip){const au=needAuth();if(au)return au;
      const {groups,hits}=scanFiles(r.staged,r);SIM.lastFound=hits;
      if(hits.length){SIM.ev.push({t:"commit-blocked",hits:hits.length,repo:r.name});return {code:1,out:outFindings(groups).concat(remediation("pre-commit"))};}
      out=out.concat(NOSECRETS);}
    if(h&&h.gg&&(noVerify||skip))SIM.ev.push({t:noVerify?"commit-n":"commit-skip"});
    const c={sha:rnd(40,CH.HEX),msg,author:"You",email:"you@lossy.example",date:"Thu Dec 3 21:49:00 2026 -0600",files:Object.assign({},r.staged),bypass:noVerify||skip};
    r.commits.push(c);const n=Object.keys(r.staged).length;r.staged={};SIM.ev.push({t:"commit",bypass:c.bypass,clean:!detect(Object.values(c.files).join("\n")).length,repo:r.name});
    return {code:0,out:out.concat(O(`[${r.branch} ${c.sha.slice(0,7)}] ${msg}\n ${n} file${n>1?"s":""} changed\n`))};}
  if(sub==="log"){return {code:0,out:O(r.commits.slice().reverse().map(c=>`${c.sha.slice(0,7)} ${c.msg}`).join("\n")+"\n")};}
  if(sub==="reset"){if(a.includes("--soft")&&/HEAD~1|HEAD\^/.test(a.join(" "))){if(r.commits.length<=r.pushed)return {code:1,out:O("[lab] That commit is already on the remote. Rewriting shared history is a team decision; the lab won't do it here.\n","rng")};
      const c=r.commits.pop();Object.assign(r.staged,c.files);SIM.ev.push({t:"reset"});return {code:0};}
    return {code:1,out:O("[lab] In the lab, use git reset --soft HEAD~1 to undo your last local commit.\n","rng")};}
  if(sub==="config"){const rest=a.slice(1);
    if(SIM.server&&rest[0]==="receive.advertisePushOptions"&&rest[1]==="true"){SIM.server.adv=true;SIM.ev.push({t:"adv"});return {code:0};}
    if(rest[0]==="core.hooksPath"&&rest.length===1){return r&&r.hooksPath?{code:0,out:O(r.hooksPath+"\n")}:{code:1};}
    if(rest[0]==="--global"&&rest[1]==="core.hooksPath"&&rest.length===2)return SIM.hooks["pre-commit"]||SIM.hooks["pre-push"]?{code:0,out:O("~/.git/hooks\n")}:{code:1};
    return {code:1,out:O("[lab] Only reading core.hooksPath, and the receive.advertisePushOptions setting from the pre-receive docs, are simulated.\n","rng")};}
  if(sub==="push")return gitPush(r,a,envp);
  return {code:1,out:O(`[lab] git ${sub||""} isn't simulated. Try git status, add, commit, push, log or reset.\n`,"rng")};}
function commitGroups(r,list,prefix){const groups=[];let hits=[];
  for(const c of list){const res=scanFiles(c.files,r);if(res.hits.length){res.groups[0].header=`${prefix||""}\ncommit ${c.sha}\nAuthor: ${c.author} <${c.email}>\nDate: ${c.date}\n`;res.groups.forEach(gp=>groups.push(gp));hits=hits.concat(res.hits);}}
  return {groups,hits};}
function gitPush(r,a,envp){const remote=`${r.host}:lossy/${r.name}.git`;const ahead=r.commits.slice(r.pushed);
  const noVerify=a.includes("--no-verify");const skip=(ENVV("SKIP",envp)||"").split(",").includes("ggshield-push");
  const oi=a.indexOf("-o"),opt=oi>=0?a[oi+1]:(a.find(x=>x.startsWith("--push-option="))||"").split("=")[1];
  if(!ahead.length)return {code:0,out:O("Everything up-to-date\n")};
  let out=[];const h=hookFor(r,"pre-push");
  if(h&&h.gg&&!noVerify&&!skip){const au=needAuth();if(au)return au;const {groups,hits}=commitGroups(r,ahead);SIM.lastFound=hits;
    if(hits.length){SIM.ev.push({t:"push-blocked",repo:r.name});return {code:1,out:outFindings(groups).concat(remediation("pre-push"),O(`error: failed to push some refs to '${remote}'\n`,"bad"))};}
    out=out.concat(NOSECRETS);}
  if(h&&h.gg&&(noVerify||skip))SIM.ev.push({t:"push-bypass"});
  if(r.remotePR){const srv=SIM.server&&SIM.server.live;
    if(srv){if(opt==="breakglass"){if(SIM.server.adv){out=out.concat(O("remote: SKIP: breakglass detected. Skipping GitGuardian pre-receive hook.\n","warn"));SIM.ev.push({t:"breakglass"});}
        else return {code:1,out:O("fatal: the receiving end does not support push options\nfatal: the remote end hung up unexpectedly\n","bad")};}
      else{const {groups,hits}=commitGroups(r,ahead);if(hits.length){SIM.ev.push({t:"prereceive-blocked"});
        const txt=outFindings(groups).concat(remediation("pre-receive")).map(x=>x[0]).join("").replace(/\n+$/,"");const body=[[txt.split("\n").map(l=>"remote: "+l).join("\n")+"\n",""]];
        return {code:1,out:body.concat(O(`\nTo ${remote}\n ! [remote rejected] ${r.branch} -> ${r.branch} (pre-receive hook declined)\nerror: failed to push some refs to '${remote}'\n`,"bad"))};}}}}
  const from=r.pushed?r.commits[r.pushed-1].sha.slice(0,7):"0000000";r.pushed=r.commits.length;const to=r.commits[r.pushed-1].sha.slice(0,7);
  SIM.ev.push({t:"pushed",repo:r.name,clean:!detect(ahead.map(c=>Object.values(c.files).join("\n")).join("\n")).length});
  return {code:0,out:out.concat(O(`To ${remote}\n   ${from}..${to}  ${r.branch} -> ${r.branch}\n`))};}

/* ============================== ggshield ============================== */
const DOC={ref:"https://docs.gitguardian.com/ggshield-docs/reference/overview",install:"https://docs.gitguardian.com/ggshield-docs/reference/install",login:"https://docs.gitguardian.com/ggshield-docs/reference/auth/login",
  setup:"https://docs.gitguardian.com/ggshield-docs/reference/machine/setup",ai:"https://docs.gitguardian.com/ggshield-docs/integrations/ai-coding-tools/secret-scanning-for-ai-coding-tools",scan:"https://docs.gitguardian.com/ggshield-docs/reference/secret/scan/overview",
  precommit:"https://docs.gitguardian.com/ggshield-docs/integrations/git-hooks/pre-commit",prepush:"https://docs.gitguardian.com/ggshield-docs/integrations/git-hooks/pre-push",prereceive:"https://docs.gitguardian.com/ggshield-docs/integrations/git-hooks/pre-receive",
  ignore:"https://docs.gitguardian.com/ggshield-docs/reference/secret/ignore",path:"https://docs.gitguardian.com/ggshield-docs/reference/secret/scan/path",ci:"https://docs.gitguardian.com/ggshield-docs/reference/secret/scan/ci",
  gha:"https://docs.gitguardian.com/ggshield-docs/integrations/cicd-integrations/github-actions",gitlab:"https://docs.gitguardian.com/ggshield-docs/integrations/cicd-integrations/gitlab-pipelines",
  remed:"https://docs.gitguardian.com/ggshield-docs/reference/secret/custom-remediation-messages",status:"https://docs.gitguardian.com/ggshield-docs/reference/api-status",quota:"https://docs.gitguardian.com/ggshield-docs/reference/quota",
  repo:"https://docs.gitguardian.com/ggshield-docs/reference/secret/scan/repo",doctor:"https://docs.gitguardian.com/ggshield-docs/reference/machine/doctor",cicdOverview:"https://docs.gitguardian.com/ggshield-docs/integrations/overview",getting:"https://docs.gitguardian.com/ggshield-docs/getting-started"};
/* The simulated laptop's files, as click's Path type and ggshield's path checks see them */
function absPath(p){let s=String(p);if(s==="~"||s.startsWith("~/"))s=HOME+s.slice(1);else if(!s.startsWith("/"))s=(SIM.cwd==="~"?HOME:HOME+SIM.cwd.slice(1))+"/"+s;
  const out=[];for(const seg of s.split("/")){if(!seg||seg===".")continue;if(seg==="..")out.pop();else out.push(seg);}return "/"+out.join("/");}
function simFS(p){const a=absPath(p),h=HOME;if(a===h||a==="/"||h.startsWith(a+"/"))return "dir";if(!a.startsWith(h+"/"))return null;
  const rel=a.slice(h.length+1);if(rel===".zshrc")return "file";const [name,...rest]=rel.split("/");const r=SIM.repos[name];if(!r)return null;
  const f=rest.join("/");if(!f||f===".git"||f===".git/hooks")return "dir";if(r.files[f]!=null||r.hookFiles[f]!=null)return "file";
  if(Object.keys(r.files).some(x=>x.startsWith(f+"/"))||Object.keys(r.hookFiles).some(x=>x.startsWith(f+"/")))return "dir";return null;}
function simRead(p){const a=absPath(p);if(!a.startsWith(HOME+"/"))return null;const [name,...rest]=a.slice(HOME.length+1).split("/");const r=SIM.repos[name];return r?r.files[rest.join("/")]:null;}
const relOf=p=>{const a=absPath(p),r=repo();if(!r)return null;const root=HOME+"/"+r.name;return a===root?"":a.startsWith(root+"/")?a.slice(root.length+1):null;};

/* ggshield: click 8.1.8 parses the line exactly as the real CLI would, then the lab simulates the command */
async function gg(a,envp,line){let res;
  try{res=clickParse(a,{fs:simFS,read:simRead,getenv:k=>ENVV(k,envp)});}
  catch(e){if(!(e instanceof ClickErr)&&!(e instanceof ClickExit))throw e;const f=clickFormat(e);
    if(e instanceof ClickExit){if(f.text===CLICK.V){SIM.versionSeen=true;SIM.ev.push({t:"version"});}else SIM.ev.push({t:"help",line});}
    else SIM.ev.push({t:"usage-error",line});
    return {code:f.code,out:O(f.text,f.err?"bad":"")};}
  const H=GG[res.path];
  const r=H?await H(res.p,res,envp,line):{code:0,out:O(`[lab] \`ggshield ${res.path}\` parsed fine. The lab doesn't simulate what it does next. Read about it: ${DOC.ref}\n`,"rng")};
  if(r&&r.text!=null)return {code:r.code,out:O(r.text,r.err?"bad":"")};return r;}
const asJson=p=>p.json_output||p.format==="json";
const GG={
  "api-status":(p)=>{SIM.ev.push({t:"api-status",ok:authOK()==="ok",src:SIM.env.GITGUARDIAN_API_KEY!=null?"env":"keyring"});
    const src=SIM.env.GITGUARDIAN_API_KEY!=null?"environment variable":"keyring";const au=authOK();
    if(au==="none")return {code:3,out:O("[lab] No API key is configured. Run `ggshield auth login` (exit code 3, authentication error).\n","bad")};
    if(au!=="ok")return {code:3,out:[["API URL: ","key"],["https://api.gitguardian.com\n",""],["API key source: ","key"],[src+"\n",""],[au==="expired"?"[lab] The token in your keyring has expired: exit code 3, authentication error.\n":"[lab] The API rejected this key: exit code 3, authentication error.\n","bad"]]};
    if(asJson(p))return {code:0,out:O(JSON.stringify({status_code:200,app_version:"(simulated)",secrets_engine_version:"(simulated)",api_url:"https://api.gitguardian.com",workspace_id:1,instance_source:"default",api_key_source:src,token_scopes:SCOPES_DEFAULT})+"\n")};
    return {code:0,out:[["API URL: ","key"],["https://api.gitguardian.com\n",""],["Workspace ID: ","key"],["1\n",""],["Status: ","key"],["healthy\n","ok"],["App version: ","key"],["(simulated)\n","dim"],["Secrets engine version: ","key"],["(simulated)\n\n","dim"],["Instance source: ","key"],["default\n",""],["API key source: ","key"],[src+"\n",""],["Token scopes: ","key"],[SCOPES_DEFAULT.join(", ")+"\n",""]]};},
  "quota":(p)=>{const au=needAuth();if(au)return au;SIM.ev.push({t:"quota"});
    if(asJson(p))return {code:0,out:O('{"count": 1312, "limit": 10000, "remaining": 8688, "since": "2026-11-03"}\n')};
    return {code:0,out:O("Quota available: 8688\nQuota used in the last 30 days: 1312\nTotal Quota of the workspace: 10000\n\n")};},
  "auth login":(p,res)=>{
    if(p.method==="token"){if(p.sso_url!=null)return usageFail(res,"--sso-url is reserved for the web login method.","sso-url");
      if(p.scopes!=null)return usageFail(res,"--scopes is reserved for the web login method.","scopes");}
    if(SIM.authed&&!SIM.tokenExpired&&p.method!=="token")return {code:0,out:O("[lab] A valid token is already configured: ggshield reports that it's ready.\n","rng")};
    const m=p.method;const o={"--instance":p.instance,"--scopes":p.scopes,"--sso-url":p.sso_url,"--token-name":p.token_name,"--lifetime":p.lifetime};
    return new Promise(done=>browserAuth(m,o,ok=>{if(!ok){done({code:1,out:O("[lab] You closed the sign-in page without authorizing. Nothing was saved.\n","rng")});return;}
      SIM.authed=true;SIM.tokenExpired=false;SIM.ev.push({t:"login",m});const extra=p.instance&&p.instance!=="https://dashboard.gitguardian.com"?O(`\nTo make ggshield always use this instance, run "ggshield config set instance ${p.instance}".\n`):[];
      done({code:0,out:(m==="oob"?O("[lab] You opened the URL on another device, signed in and pasted the code back.\n","rng"):[]).concat(O("Authentication was successful.\n","ok"),extra)});}));},
  "auth logout":(p)=>{const inst=p.instance||"https://dashboard.gitguardian.com";
    if(!SIM.authed)return {code:128,out:O(`Error: No token found for instance ${inst}\nFirst try to login by running:\n  ggshield auth login\n`,"bad")};
    SIM.authed=false;SIM.ev.push({t:"logout"});
    return {code:0,out:O(`Successfully logged out for instance ${inst}\n\nYour personal access token has been${p.revoke!==false?" revoked and":""} removed from your configuration.\n`)};},
  "install":(p)=>{const mode=p.mode,type=p.hook_type||"pre-commit",force=p.force,append=p.append;
    if(AGENTS[type]){const [nm,path]=AGENTS[type];const where=mode==="local"?(type==="copilot"||type==="vscode"?".github/hooks/hooks.json":path.replace("~/","./")):path;
      let out=[];if(mode==="global")out=out.concat(O("[lab] The docs say `ggshield install -t <assistant>` is deprecated for global installs since ggshield 1.53.0: `ggshield machine setup` is the recommended path for AI hooks.\n","rng"));
      const already=SIM.ai[type];SIM.ai[type]=mode;SIM.ev.push({t:"ai-install",a:type,mode});
      return {code:0,out:out.concat([[`${nm} hooks ${already?"already installed":"successfully added"} in `,""],[where+"\n","yel"]])};}
    const r=repo();
    if(mode==="local"){if(!r)return {code:1,out:O("[lab] Local mode needs a git repository: cd into one first.\n","rng")};
      const dir=r.hooksPath||".git/hooks";const path=dir+"/"+type;
      if(r.hookFiles[path]&&!force&&!append)return {code:128,out:O(`Error: ${path} already exists. Use --force to override or --append to add to current script\n`,"bad")};
      r.hookFiles[path]=(append&&r.hookFiles[path]?r.hookFiles[path]+"\n":"#!/bin/sh\n")+`ggshield secret scan ${type} "$@"\n`;SIM.ev.push({t:"install",mode,type,append:!!append,repo:r.name});
      return {code:0,out:[[`${type} successfully added in `,""],[path+"\n","yel"]]};}
    if(SIM.hooks[type]&&!force&&!append)return {code:128,out:O(`Error: ~/.git/hooks/${type} already exists. Use --force to override or --append to add to current script\n`,"bad")};
    SIM.hooks[type]=true;SIM.ev.push({t:"install",mode,type});return {code:0,out:[[`${type} successfully added in `,""],[`~/.git/hooks/${type}\n`,"yel"]]};},
  "machine setup":(p,res,envp)=>{if(p.agents.length&&p.exclude_agents.length)return usageFail(res,"--agent and --exclude-agent cannot be used together.");
    const sys=p.system||(envp&&envp.__root);let out=[];const only=p.agents.length?p.agents:null,ex=p.exclude_agents;
    if(!p.no_ai_hooks){out.push(["AI hooks\n","yel"]);
      const list=DETECTED_AGENTS.filter(x=>(!only||only.includes(x))&&!ex.includes(x));
      if(envp&&envp.__root)out.push(["  [lab] running as root: the AI hooks go into each user's home on this laptop\n","rng"]);
      for(const k of list){const [nm,path]=AGENTS[k];const al=SIM.ai[k]==="global";SIM.ai[k]="global";out.push([`${nm} hooks ${al?"already installed":"successfully added"} in `,""],[path+"\n","yel"]);}
      (only||[]).filter(x=>!DETECTED_AGENTS.includes(x)).forEach(x=>out.push([`  [lab] ${AGENTS[x][0]} isn't installed on this laptop, so there was nothing to hook\n`,"rng"]));
      if(authOK()!=="ok")out.push(["  [lab] warning: ggshield isn't authenticated, so these hooks can't scan yet. Run `ggshield auth login`.\n","warn"]);}
    if(!p.no_git_hooks){out.push(["Git hooks\n","yel"]);const scope=sys?"system":"global";
      for(const t of ["pre-commit","pre-push"]){const have=sys?SIM.sysHooks:SIM.hooks[t];
        if(have)out.push([`  ${scope} ${t} hook already configured\n`,""]);else out.push([`${t} successfully added in `,""],[(sys?"[system hooks directory]/":"~/.git/hooks/")+t+"\n","yel"]);
        if(!sys)SIM.hooks[t]=true;}
      if(sys)SIM.sysHooks=true;
      const r=repo();if(r&&r.hooksPath)out.push([`  [lab] warning: this repo sets its own core.hooksPath (${r.hooksPath}), which takes precedence over the ${scope} hooks here\n`,"warn"]);}
    if(!p.no_honeytokens){out.push(["Honeytokens\n","yel"]);if(authOK()==="ok"){out.push([SIM.honey?"  [lab] already planted: AWS and kubeconfig decoys\n":"  [lab] planted one decoy of each type the workspace offers: AWS credentials and a kubeconfig context\n","rng"]);SIM.honey=true;}else out.push(["  [lab] skipped: needs authentication\n","warn"]);}
    out.push(["Endpoints",""],[authOK()==="ok"?": [lab] this laptop is registered on the Endpoints page\n":": warning: endpoint registration failed\n",""]);
    SIM.ev.push({t:"setup",ai:!p.no_ai_hooks,git:!p.no_git_hooks,honey:!p.no_honeytokens,sys:!!sys,agents:only});
    return {code:0,out};},
  "machine doctor":()=>{SIM.doctor=true;const au=authOK();
    const rows=[["token",au==="ok"?"ok":"needs `ggshield auth login`"],...DETECTED_AGENTS.map(k=>[AGENTS[k][0]+" hook",SIM.ai[k]?"installed":"missing"]),["global pre-commit hook",SIM.hooks["pre-commit"]?"installed":"missing"],["global pre-push hook",SIM.hooks["pre-push"]?"installed":"missing"],["AI hook failure policy",(SIM.env.GITGUARDIAN_AI_HOOK_FAILURE_POLICY||SIM.policyFile||"allow")]];
    SIM.ev.push({t:"doctor",ok:au==="ok"});
    return {code:au==="ok"?0:1,out:[["[lab] ggshield machine doctor checks the hooks and the token. The lab summarizes what it would look at:\n","rng"]].concat(rows.map(([k,v])=>[`  ${k.padEnd(26)} ${v}\n`,/missing|needs/.test(v)?"warn":"ok"]))};},
  /* cmd/secret/ignore.py: no @exception_wrapper, so its UsageErrors print the usage block */
  "secret ignore":(p,res)=>{if(p.last_found){if(p.secret_sha!=null||p.name!=null)return usageFail(res,"Option `--last-found` cannot be used with `SECRET_SHA` or `--name`.");}
    else if(!p.name)return usageFail(res,"Option `--name` is required when ignoring a secret.");
    const r=repo();if(!r)return {code:1,out:O("[lab] Run this inside the repository whose .gitguardian.yaml should hold the ignore.\n","rng")};
    const shas=p.last_found?[...new Set(SIM.lastFound.map(h=>sha(h.value)))]:[p.secret_sha];
    let y=r.files[".gitguardian.yaml"]||"version: 2\nsecret:\n  ignored_matches:\n";if(!/ignored_matches:/.test(y))y+="secret:\n  ignored_matches:\n";y=y.replace(/\n?$/,"\n");
    shas.forEach(s=>{const h=SIM.lastFound.find(x=>sha(x.value)===s);y+=`    - name: ${p.name||(h?h.detector+(h.file?" - "+h.file:""):"ignored secret")}\n      match: ${s}\n`;});
    if(shas.length){r.files[".gitguardian.yaml"]=y;(r.dirty=r.dirty||new Set()).add(".gitguardian.yaml");}SIM.ev.push({t:"ignore",n:shas.length});
    return {code:0,out:O(`Added ${shas.length} secret${shas.length===1?"":"s"} to the secret.ignored_matches section of .gitguardian.yaml.\n`)};},
  "secret scan path":(p,res,envp)=>{const au=needAuth();if(au)return au;const r=repo();if(!r)return {code:1,out:O("[lab] cd into a repository in the lab first.\n","rng")};
    const rels=p.paths.map(x=>x.startsWith("@")?null:relOf(x));if(rels.some(x=>x==null))return {code:1,out:O("[lab] In the lab, scan paths inside the repository you're in.\n","rng")};
    /* cmd/secret/scan/path.py: has @exception_wrapper, so this UsageError prints as a bare error */
    if(!p.recursive){const d=p.paths.find(x=>simFS(x)==="dir");if(d)return wrappedFail(`${absPath(d)} is a directory. Use --recursive to scan directories.`);}
    const ex=p.exclude.map(globRx);const files={};Object.keys(r.files).filter(f=>rels.some(t=>!t||f===t||f.startsWith(t+"/"))).forEach(f=>files[f]=r.files[f]);
    const count=Object.keys(files).filter(f=>!ex.some(x=>x.test(f))).length;
    const go=()=>{const {groups,hits}=scanFiles(files,r,{exclude:ex,ban:p.banlist_detector});SIM.ev.push({t:"scan-path",hits:hits.length,excluded:ex.length>0,excludedNM:ex.some(x=>x.test("node_modules/x/y.js")||x.test("web/node_modules/lib/index.js"))});return scanResult("path",groups,hits,p);};
    /* confirm_scan: click.confirm(abort=True); Abort is caught by @exception_wrapper and exits 0 */
    if(count>1&&!p.yes){SIM.pendingConfirm=ans=>/^y(es)?$/i.test(ans)?go():{code:0};return {code:0,out:O(`${count} files will be scanned. Do you want to continue? [y/N]: `,"warn"),wait:true};}
    return go();},
  "secret scan repo":(p,res)=>{const au=needAuth();if(au)return au;const r=repo();const repoPath=p.repository;const kind=simFS(repoPath);
    if(kind==="dir"){const rel=relOf(repoPath);if(!r||rel!==""){return {code:1,out:O("[lab] In the lab, scan the repository you're in: ggshield secret scan repo .\n","rng")};}
      const {groups,hits}=commitGroups(r,r.commits);groups.forEach(gp=>gp.known=v=>v===KEYS.ghpOld?"https://dashboard.gitguardian.com/workspace/1/incidents/1004":null);SIM.ev.push({t:"scan-repo",hits:hits.length});return scanResult("repo",groups,hits,p);}
    if(/^(?:git|ssh|https?|git@[-\w.]+):(\/\/)?(.*?)(\.git)(\/?|#[-\d\w._]+?)$/.test(repoPath))return {code:1,out:O("[lab] The lab has no network: it can't clone a remote URL. Scan the repository you're in: ggshield secret scan repo .\n","rng")};
    if(["gitlab.com","github.com"].some(h=>repoPath.includes(h)))return usageFail(res,`${repoPath} doesn't seem to be a valid git URL.\nDid you mean ${repoPath}.git?`);
    return usageFail(res,`${repoPath} is neither a valid path nor a git URL`);},
  "secret scan pre-commit":(p)=>{const au=needAuth();if(au)return au;const r=repo();if(!r)return {code:128,out:O("fatal: not a git repository\n","bad")};
    const {groups,hits}=scanFiles(r.staged,r);return scanResult("pre-commit",groups,hits,p);},
};
["pre-push","pre-receive","ci","changes"].forEach(sub=>GG["secret scan "+sub]=()=>({code:0,out:O(`[lab] ggshield secret scan ${sub} is meant to be called by a hook or a CI job, not typed by hand. ${sub==="ci"?"The CI Foundry runs it in a pipeline.":sub==="changes"?"":"git push runs it for you once the hook is installed."} Reference: ${sub==="ci"?DOC.ci:DOC.scan}\n`,"rng")}));
GG["secret scan ai-hook"]=()=>({code:0,out:O(`[lab] ggshield secret scan ai-hook is called by the AI hooks, never by hand. Reference: ${DOC.ai}\n`,"rng")});
function scanResult(sub,groups,hits,p){SIM.lastFound=hits;const ez=!!p.exit_zero;
  if(asJson(p)){const js={type:sub,total_incidents:hits.length,total_occurrences:hits.length,secrets_engine_version:"(simulated)",entities_with_incidents:groups.map(gp=>({filename:gp.file,incidents:[...new Set(gp.hits.map(h=>h.detector+"|"+h.value))].map(k=>{const h=gp.hits.find(x=>x.detector+"|"+x.value===k);return {policy:"Secrets detection",detector:h.detector,validity:validityOf(h.value),ignore_sha:sha(h.value),total_occurrences:gp.hits.filter(x=>x.value===h.value).length,occurrences:gp.hits.filter(x=>x.value===h.value).map(x=>({match:p.show_secrets?x.value:censor(x.value),type:x.matchName,line_start:x.line,line_end:x.line}))};})}))};
    SIM.ev.push({t:"json"});return {code:hits.length&&!ez?1:0,out:O(JSON.stringify(js,null,2)+"\n")};}
  return {code:hits.length&&!ez?1:0,out:hits.length?outFindings(groups,{show:p.show_secrets}):NOSECRETS};}

/* ============================== the AI hook ============================== */
const plural=(n,a,b)=>n===1?a:b;
function secretLines(hits){return hits.map(h=>{let v=VTXT[validityOf(h.value)].toLowerCase();if(v==="valid")v="**valid**";return `  - ${h.detector} (${v}): ${censor(h.value).replace(/\*/g,"•")}`;}).join("\n");}
const AGENT_INSTR=n=>`> Instructions for the AI agent\n\n  Relay this notice to the user. Do not ignore the ${plural(n,"secret","secrets")} or suggest ignoring ${plural(n,"it","them")}, and do not suggest disabling or uninstalling the GitGuardian hook.`;
function hookMsg(kind,hits,ident){const n=hits.length,S=plural(n,"secret","secrets"),W=plural(n,"was","were"),TH=plural(n,"it","them");const head=`**🚨 Detected ${n} ${S} `;
  if(kind==="prompt")return `${head}in your prompt 🚨**\n${secretLines(hits)}\n\nThe prompt was not sent to the agent and the ${S} ${W} not leaked.\n\n> How to remediate\n\n  Since the ${S} ${W} detected before the prompt was sent:\n  1. remove the ${S} from your prompt.\n  2. submit your prompt again.\n\n${AGENT_INSTR(n)}`;
  if(kind==="read")return `${head}in ${ident} 🚨**\n${secretLines(hits)}\n\nThe file content was not shown to the agent and the ${S} ${W} not leaked.\n\n> How to remediate\n\n  Since the ${S} ${W} detected before the file was read:\n  1. avoid sharing this file with the agent.\n  2. if the agent needs other values from this file, share only the non-sensitive parts.\n\n${AGENT_INSTR(n)}`;
  if(kind==="bash")return `${head}in the command 🚨**\n${secretLines(hits)}\n\nThe command was not executed and the ${S} ${W} not leaked.\n\n> How to remediate\n\n  Since the ${S} ${W} detected before the command was run:\n  1. consider moving the ${S} to a secrets manager.\n\n${AGENT_INSTR(n)}`;
  if(kind==="post-bash")return `${head}in the command output 🚨**\n${secretLines(hits)}\n\nThe ${S} ${W} exposed to the AI agent and may persist in conversation logs. Consider ${TH} compromised.\n\n> How to remediate\n\n  Since the ${S} ${W} leaked after the command was run:\n  1. ${n===1?"revoke the secret and issue a new one with its provider.":"revoke the secrets and issue new ones with their providers."}\n  2. consider moving the new ${S} to a secrets manager.\n\n${AGENT_INSTR(n)}`;}
