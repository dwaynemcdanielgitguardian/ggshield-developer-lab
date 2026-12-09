/* The simulated laptop's files, as click's Path type and ggshield's path checks see them */
function absPath(p){let s=String(p);if(s==="~"||s.startsWith("~/"))s=HOME+s.slice(1);else if(!s.startsWith("/"))s=(SIM.cwd==="~"?HOME:HOME+SIM.cwd.slice(1))+"/"+s;
  const out=[];for(const seg of s.split("/")){if(!seg||seg===".")continue;if(seg==="..")out.pop();else out.push(seg);}return "/"+out.join("/");}
function simFS(p){const a=absPath(p),h=HOME;if(a===h||a==="/"||h.startsWith(a+"/"))return "dir";if(!a.startsWith(h+"/"))return null;
  const rel=a.slice(h.length+1);if(rel===".zshrc")return "file";const [name,...rest]=rel.split("/");const r=SIM.repos[name];if(!r)return null;
  const f=rest.join("/");if(!f||f===".git"||f===".git/hooks")return "dir";if(r.files[f]!=null||r.hookFiles[f]!=null)return "file";
  if(Object.keys(r.files).some(x=>x.startsWith(f+"/"))||Object.keys(r.hookFiles).some(x=>x.startsWith(f+"/")))return "dir";return null;}
function simRead(p){const a=absPath(p);if(!a.startsWith(HOME+"/"))return null;const [name,...rest]=a.slice(HOME.length+1).split("/");const r=SIM.repos[name];return r?r.files[rest.join("/")]:null;}
const relOf=p=>{const a=absPath(p),r=repo();if(!r)return null;const root=HOME+"/"+r.name;return a===root?"":a.startsWith(root+"/")?a.slice(root.length+1):null;};

/* ggshield: click 8.1.8 parses the line exactly as the real CLI would, then the range simulates the command */
async function gg(a,envp,line){let res;
  try{res=clickParse(a,{fs:simFS,read:simRead,getenv:k=>ENVV(k,envp)});}
  catch(e){if(!(e instanceof ClickErr)&&!(e instanceof ClickExit))throw e;const f=clickFormat(e);
    if(e instanceof ClickExit){if(f.text===CLICK.V){SIM.versionSeen=true;SIM.ev.push({t:"version"});}else SIM.ev.push({t:"help",line});}
    else SIM.ev.push({t:"usage-error",line});
    return {code:f.code,out:O(f.text,f.err?"bad":"")};}
  const H=GG[res.path];
  const r=H?await H(res.p,res,envp,line):{code:0,out:O(`[range] \`ggshield ${res.path}\` parsed fine. The range doesn't simulate what it does next. Read about it: ${DOC.ref}\n`,"rng")};
  if(r&&r.text!=null)return {code:r.code,out:O(r.text,r.err?"bad":"")};return r;}
const asJson=p=>p.json_output||p.format==="json";
const GG={
  "api-status":(p)=>{SIM.ev.push({t:"api-status",ok:authOK()==="ok",src:SIM.env.GITGUARDIAN_API_KEY!=null?"env":"keyring"});
    const src=SIM.env.GITGUARDIAN_API_KEY!=null?"environment variable":"keyring";const au=authOK();
    if(au==="none")return {code:3,out:O("[range] No API key is configured. Run `ggshield auth login` (exit code 3, authentication error).\n","bad")};
    if(au!=="ok")return {code:3,out:[["API URL: ","key"],["https://api.gitguardian.com\n",""],["API key source: ","key"],[src+"\n",""],[au==="expired"?"[range] The token in your keyring has expired: exit code 3, authentication error.\n":"[range] The API rejected this key: exit code 3, authentication error.\n","bad"]]};
    if(asJson(p))return {code:0,out:O(JSON.stringify({status_code:200,app_version:"(simulated)",secrets_engine_version:"(simulated)",api_url:"https://api.gitguardian.com",workspace_id:1,instance_source:"default",api_key_source:src,token_scopes:SCOPES_DEFAULT})+"\n")};
    return {code:0,out:[["API URL: ","key"],["https://api.gitguardian.com\n",""],["Workspace ID: ","key"],["1\n",""],["Status: ","key"],["healthy\n","ok"],["App version: ","key"],["(simulated)\n","dim"],["Secrets engine version: ","key"],["(simulated)\n\n","dim"],["Instance source: ","key"],["default\n",""],["API key source: ","key"],[src+"\n",""],["Token scopes: ","key"],[SCOPES_DEFAULT.join(", ")+"\n",""]]};},
  "quota":(p)=>{const au=needAuth();if(au)return au;SIM.ev.push({t:"quota"});
    if(asJson(p))return {code:0,out:O('{"count": 1312, "limit": 10000, "remaining": 8688, "since": "2026-11-03"}\n')};
    return {code:0,out:O("Quota available: 8688\nQuota used in the last 30 days: 1312\nTotal Quota of the workspace: 10000\n\n")};},
  "auth login":(p,res)=>{
    if(p.method==="token"){if(p.sso_url!=null)return usageFail(res,"--sso-url is reserved for the web login method.","sso-url");
      if(p.scopes!=null)return usageFail(res,"--scopes is reserved for the web login method.","scopes");}
    if(SIM.authed&&!SIM.tokenExpired&&p.method!=="token")return {code:0,out:O("[range] A valid token is already configured: ggshield reports that it's ready.\n","rng")};
    const m=p.method;const o={"--instance":p.instance,"--scopes":p.scopes,"--sso-url":p.sso_url,"--token-name":p.token_name,"--lifetime":p.lifetime};
    return new Promise(done=>browserAuth(m,o,ok=>{if(!ok){done({code:1,out:O("[range] You closed the sign-in page without authorizing. Nothing was saved.\n","rng")});return;}
      SIM.authed=true;SIM.tokenExpired=false;SIM.ev.push({t:"login",m});const extra=p.instance&&p.instance!=="https://dashboard.gitguardian.com"?O(`\nTo make ggshield always use this instance, run "ggshield config set instance ${p.instance}".\n`):[];
      done({code:0,out:(m==="oob"?O("[range] You opened the URL on another device, signed in and pasted the code back.\n","rng"):[]).concat(O("Authentication was successful.\n","ok"),extra)});}));},
  "auth logout":(p)=>{const inst=p.instance||"https://dashboard.gitguardian.com";
    if(!SIM.authed)return {code:128,out:O(`Error: No token found for instance ${inst}\nFirst try to login by running:\n  ggshield auth login\n`,"bad")};
    SIM.authed=false;SIM.ev.push({t:"logout"});
    return {code:0,out:O(`Successfully logged out for instance ${inst}\n\nYour personal access token has been${p.revoke!==false?" revoked and":""} removed from your configuration.\n`)};},
  "install":(p)=>{const mode=p.mode,type=p.hook_type||"pre-commit",force=p.force,append=p.append;
    if(AGENTS[type]){const [nm,path]=AGENTS[type];const where=mode==="local"?(type==="copilot"||type==="vscode"?".github/hooks/hooks.json":path.replace("~/","./")):path;
      let out=[];if(mode==="global")out=out.concat(O("[range] The docs say `ggshield install -t <assistant>` is deprecated for global installs since ggshield 1.53.0: `ggshield machine setup` is the recommended path for AI hooks.\n","rng"));
      const already=SIM.ai[type];SIM.ai[type]=mode;SIM.ev.push({t:"ai-install",a:type,mode});
      return {code:0,out:out.concat([[`${nm} hooks ${already?"already installed":"successfully added"} in `,""],[where+"\n","yel"]])};}
    const r=repo();
    if(mode==="local"){if(!r)return {code:1,out:O("[range] Local mode needs a git repository: cd into one first.\n","rng")};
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
      if(envp&&envp.__root)out.push(["  [range] running as root: the AI hooks go into each user's home on this laptop\n","rng"]);
      for(const k of list){const [nm,path]=AGENTS[k];const al=SIM.ai[k]==="global";SIM.ai[k]="global";out.push([`${nm} hooks ${al?"already installed":"successfully added"} in `,""],[path+"\n","yel"]);}
      (only||[]).filter(x=>!DETECTED_AGENTS.includes(x)).forEach(x=>out.push([`  [range] ${AGENTS[x][0]} isn't installed on this laptop, so there was nothing to hook\n`,"rng"]));
      if(authOK()!=="ok")out.push(["  [range] warning: ggshield isn't authenticated, so these hooks can't scan yet. Run `ggshield auth login`.\n","warn"]);}
    if(!p.no_git_hooks){out.push(["Git hooks\n","yel"]);const scope=sys?"system":"global";
      for(const t of ["pre-commit","pre-push"]){const have=sys?SIM.sysHooks:SIM.hooks[t];
        if(have)out.push([`  ${scope} ${t} hook already configured\n`,""]);else out.push([`${t} successfully added in `,""],[(sys?"[system hooks directory]/":"~/.git/hooks/")+t+"\n","yel"]);
        if(!sys)SIM.hooks[t]=true;}
      if(sys)SIM.sysHooks=true;
      const r=repo();if(r&&r.hooksPath)out.push([`  [range] warning: this repo sets its own core.hooksPath (${r.hooksPath}), which takes precedence over the ${scope} hooks here\n`,"warn"]);}
    if(!p.no_honeytokens){out.push(["Honeytokens\n","yel"]);if(authOK()==="ok"){out.push([SIM.honey?"  [range] already planted: AWS and kubeconfig decoys\n":"  [range] planted one decoy of each type the workspace offers: AWS credentials and a kubeconfig context\n","rng"]);SIM.honey=true;}else out.push(["  [range] skipped: needs authentication\n","warn"]);}
    out.push(["Endpoints",""],[authOK()==="ok"?": [range] this laptop is registered on the Endpoints page\n":": warning: endpoint registration failed\n",""]);
    SIM.ev.push({t:"setup",ai:!p.no_ai_hooks,git:!p.no_git_hooks,honey:!p.no_honeytokens,sys:!!sys,agents:only});
    return {code:0,out};},
  "machine doctor":()=>{SIM.doctor=true;const au=authOK();
    const rows=[["token",au==="ok"?"ok":"needs `ggshield auth login`"],...DETECTED_AGENTS.map(k=>[AGENTS[k][0]+" hook",SIM.ai[k]?"installed":"missing"]),["global pre-commit hook",SIM.hooks["pre-commit"]?"installed":"missing"],["global pre-push hook",SIM.hooks["pre-push"]?"installed":"missing"],["AI hook failure policy",(SIM.env.GITGUARDIAN_AI_HOOK_FAILURE_POLICY||SIM.policyFile||"allow")]];
    SIM.ev.push({t:"doctor",ok:au==="ok"});
    return {code:au==="ok"?0:1,out:[["[range] ggshield machine doctor checks the hooks and the token. The range summarizes what it would look at:\n","rng"]].concat(rows.map(([k,v])=>[`  ${k.padEnd(26)} ${v}\n`,/missing|needs/.test(v)?"warn":"ok"]))};},
  /* cmd/secret/ignore.py: no @exception_wrapper, so its UsageErrors print the usage block */
  "secret ignore":(p,res)=>{if(p.last_found){if(p.secret_sha!=null||p.name!=null)return usageFail(res,"Option `--last-found` cannot be used with `SECRET_SHA` or `--name`.");}
    else if(!p.name)return usageFail(res,"Option `--name` is required when ignoring a secret.");
    const r=repo();if(!r)return {code:1,out:O("[range] Run this inside the repository whose .gitguardian.yaml should hold the ignore.\n","rng")};
    const shas=p.last_found?[...new Set(SIM.lastFound.map(h=>sha(h.value)))]:[p.secret_sha];
    let y=r.files[".gitguardian.yaml"]||"version: 2\nsecret:\n  ignored_matches:\n";if(!/ignored_matches:/.test(y))y+="secret:\n  ignored_matches:\n";y=y.replace(/\n?$/,"\n");
    shas.forEach(s=>{const h=SIM.lastFound.find(x=>sha(x.value)===s);y+=`    - name: ${p.name||(h?h.detector+(h.file?" - "+h.file:""):"ignored secret")}\n      match: ${s}\n`;});
    if(shas.length){r.files[".gitguardian.yaml"]=y;(r.dirty=r.dirty||new Set()).add(".gitguardian.yaml");}SIM.ev.push({t:"ignore",n:shas.length});
    return {code:0,out:O(`Added ${shas.length} secret${shas.length===1?"":"s"} to the secret.ignored_matches section of .gitguardian.yaml.\n`)};},
  "secret scan path":(p,res,envp)=>{const au=needAuth();if(au)return au;const r=repo();if(!r)return {code:1,out:O("[range] cd into a repository on the range first.\n","rng")};
    const rels=p.paths.map(x=>x.startsWith("@")?null:relOf(x));if(rels.some(x=>x==null))return {code:1,out:O("[range] On the range, scan paths inside the repository you're in.\n","rng")};
    /* cmd/secret/scan/path.py: has @exception_wrapper, so this UsageError prints as a bare error */
    if(!p.recursive){const d=p.paths.find(x=>simFS(x)==="dir");if(d)return wrappedFail(`${absPath(d)} is a directory. Use --recursive to scan directories.`);}
    const ex=p.exclude.map(globRx);const files={};Object.keys(r.files).filter(f=>rels.some(t=>!t||f===t||f.startsWith(t+"/"))).forEach(f=>files[f]=r.files[f]);
    const count=Object.keys(files).filter(f=>!ex.some(x=>x.test(f))).length;
    const go=()=>{const {groups,hits}=scanFiles(files,r,{exclude:ex,ban:p.banlist_detector});SIM.ev.push({t:"scan-path",hits:hits.length,excluded:ex.length>0,excludedNM:ex.some(x=>x.test("node_modules/x/y.js")||x.test("web/node_modules/lib/index.js"))});return scanResult("path",groups,hits,p);};
    /* confirm_scan: click.confirm(abort=True); Abort is caught by @exception_wrapper and exits 0 */
    if(count>1&&!p.yes){SIM.pendingConfirm=ans=>/^y(es)?$/i.test(ans)?go():{code:0};return {code:0,out:O(`${count} files will be scanned. Do you want to continue? [y/N]: `,"warn"),wait:true};}
    return go();},
  "secret scan repo":(p,res)=>{const au=needAuth();if(au)return au;const r=repo();const repoPath=p.repository;const kind=simFS(repoPath);
    if(kind==="dir"){const rel=relOf(repoPath);if(!r||rel!==""){return {code:1,out:O("[range] On the range, scan the repository you're in: ggshield secret scan repo .\n","rng")};}
      const {groups,hits}=commitGroups(r,r.commits);groups.forEach(gp=>gp.known=v=>v===KEYS.ghpOld?"https://dashboard.gitguardian.com/workspace/1/incidents/1004":null);SIM.ev.push({t:"scan-repo",hits:hits.length});return scanResult("repo",groups,hits,p);}
    if(/^(?:git|ssh|https?|git@[-\w.]+):(\/\/)?(.*?)(\.git)(\/?|#[-\d\w._]+?)$/.test(repoPath))return {code:1,out:O("[range] The range has no network: it can't clone a remote URL. Scan the repository you're in: ggshield secret scan repo .\n","rng")};
    if(["gitlab.com","github.com"].some(h=>repoPath.includes(h)))return usageFail(res,`${repoPath} doesn't seem to be a valid git URL.\nDid you mean ${repoPath}.git?`);
    return usageFail(res,`${repoPath} is neither a valid path nor a git URL`);},
  "secret scan pre-commit":(p)=>{const au=needAuth();if(au)return au;const r=repo();if(!r)return {code:128,out:O("fatal: not a git repository\n","bad")};
    const {groups,hits}=scanFiles(r.staged,r);return scanResult("pre-commit",groups,hits,p);},
};
["pre-push","pre-receive","ci","changes"].forEach(sub=>GG["secret scan "+sub]=()=>({code:0,out:O(`[range] ggshield secret scan ${sub} is meant to be called by a hook or a CI job, not typed by hand. ${sub==="ci"?"The CI Foundry runs it in a pipeline.":sub==="changes"?"":"git push runs it for you once the hook is installed."} Reference: ${sub==="ci"?DOC.ci:DOC.scan}\n`,"rng")}));
GG["secret scan ai-hook"]=()=>({code:0,out:O(`[range] ggshield secret scan ai-hook is called by the AI hooks, never by hand. Reference: ${DOC.ai}\n`,"rng")});
function scanResult(sub,groups,hits,p){SIM.lastFound=hits;const ez=!!p.exit_zero;
  if(asJson(p)){const js={type:sub,total_incidents:hits.length,total_occurrences:hits.length,secrets_engine_version:"(simulated)",entities_with_incidents:groups.map(gp=>({filename:gp.file,incidents:[...new Set(gp.hits.map(h=>h.detector+"|"+h.value))].map(k=>{const h=gp.hits.find(x=>x.detector+"|"+x.value===k);return {policy:"Secrets detection",detector:h.detector,validity:validityOf(h.value),ignore_sha:sha(h.value),total_occurrences:gp.hits.filter(x=>x.value===h.value).length,occurrences:gp.hits.filter(x=>x.value===h.value).map(x=>({match:p.show_secrets?x.value:censor(x.value),type:x.matchName,line_start:x.line,line_end:x.line}))};})}))};
    SIM.ev.push({t:"json"});return {code:hits.length&&!ez?1:0,out:O(JSON.stringify(js,null,2)+"\n")};}
  return {code:hits.length&&!ez?1:0,out:hits.length?outFindings(groups,{show:p.show_secrets}):NOSECRETS};}
