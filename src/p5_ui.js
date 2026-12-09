
/* ============================== progress ============================== */
let S=null;
const N=DRILLS.length;
const fresh=()=>({cur:0,done:new Array(N).fill(false),hinted:new Array(N).fill(false),mq:new Array(5).fill(false)});
const modSteps=m=>DRILLS.filter(d=>d.m===m);
const modDone=m=>modSteps(m).every(d=>S.done[d.i]);
const unlocked=m=>m===0||modDone(m-1)||modSteps(m).some(d=>S.done[d.i]);
const cur=()=>DRILLS[S.cur];
const lane=()=>S?cur().m:0;
const WS="Lossy Inc.";
function newLab(){SIM=newSim();SIM.coName=WS;SIM.setupRan=new Set();SIM.dash={page:"list"};}
function rebuild(){newLab();DRILLS.forEach(d=>{if(S.done[d.i]){if(d.setup&&!d.agent)try{d.setup();}catch(e){}d.fx();}});SIM.host="dev@lossyinc";SIM.ev=[];SIM.dash={page:"list"};activate(S.cur,true);}
function activate(i,quiet){const fromHost=SIM.host;S.cur=i;const d=DRILLS[i];
  if(!S.done[i]&&d.setup&&!SIM.setupRan.has(i)){d.setup();SIM.setupRan.add(i);}
  const h=d.host||"dev@lossyinc";if(SIM.host!==h){SIM.host=h;if(/\.git$/.test(SIM.cwd))SIM.cwd="~";}
  d.ev0=SIM.ev.length;d.hintStep=0;d.passed=false;d.checked=false;
  if(d.agent)AG.loaded=false;
  if(SIM.host!==fromHost&&!quiet)tprint([[`\n[lab] You're now on ${SIM.host}: ${HOSTS[SIM.host]||""}\n`,"rng"]]);
  setTab(d.tab||"term",true);refresh();closeOutline();
  if(d.quiz&&!S.done[i]&&!quiet)setTimeout(()=>{if(S.cur===i)openCheck(d);},350);
  if(!quiet)$("#live").textContent=`Step ${i+1}: ${d.t}. ${d.task.replace(/<[^>]+>/g,"")}`;}
const HOSTS={"contractor@kiponly-laptop":"a contractor's laptop with no ggshield hooks. Its pushes go through the GitLab server's pre-receive check.",
 "dev@lossyinc":"your own developer laptop again, with its global ggshield hooks."};
function check(){if(!S)return;const d=cur();if(S.done[d.i]||d.passed)return;
  let ok=false;try{ok=!!d.goal(d);}catch(e){ok=false;}
  if(!ok)return;d.passed=true;if(d.check&&!d.checked){renderGuide();openCheck(d);return;}complete(d);}
function complete(d){const first=!S.done[d.i];S.done[d.i]=true;refresh();
  if(first){$("#live").textContent=`Step done: ${d.t}.`+(modDone(d.m)?` ${MODS[d.m].n} module complete.`:"");
    const all=DRILLS.every(x=>S.done[x.i]);
    if(modDone(d.m)&&!S.mq[d.m])setTimeout(()=>openReview(d.m,all?summary:null),450);else if(all)setTimeout(summary,500);}}
function nextStep(){for(let k=S.cur+1;k<N;k++)if(!S.done[k]&&unlocked(DRILLS[k].m))return k;for(let k=0;k<N;k++)if(!S.done[k]&&unlocked(DRILLS[k].m))return k;return null;}
function resetStep(d){(d.rs||[]).forEach(n=>delete SIM.repos[n]);DRILLS.forEach(x=>{if(x.i<d.i&&S.done[x.i]&&(x.rs||[]).some(n=>(d.rs||[]).includes(n)))x.fx();});SIM.setupRan.delete(d.i);activate(d.i,true);tprint([["[lab] Step reset: the repository is back the way it started.\n","rng"]]);focusWork();}

/* ============================== chrome ============================== */
function status(){if(!S)return;const n=S.done.filter(Boolean).length;
  $("#prog").innerHTML=`<span>${n} of ${N} steps done</span><span class="bar" aria-hidden="true"><i style="width:${Math.round(n/N*100)}%"></i></span>`;
  $("#tps").textContent=prompt();$("#tHost").textContent=SIM.host;persist();}
function renderOutline(){const o=$("#outline");
  o.innerHTML=MODS.map((M,m)=>{const u=unlocked(m),ds=modSteps(m),dn=ds.filter(d=>S.done[d.i]).length;
    return `<h2>${m+1}. ${esc(M.n)} <span>${dn}/${ds.length}</span></h2><ol>${ds.map(d=>`<li><button type="button" class="st${S.done[d.i]?" done":""}" data-d="${d.i}"${d.i===S.cur?' aria-current="step"':""}${u?"":" disabled"}><span class="ck" aria-hidden="true">${S.done[d.i]?"✓":d.i===S.cur?"›":"·"}</span><span>${esc(d.t)}${S.done[d.i]?'<span class="sr"> (done)</span>':""}</span></button></li>`).join("")}${modDone(m)?`<li><button type="button" class="st rev${S.mq[m]?" done":""}" data-rev="${m}"><span class="ck" aria-hidden="true">${S.mq[m]?"✓":"?"}</span><span>Module review${S.mq[m]?'<span class="sr"> (done)</span>':""}</span></button></li>`:""}</ol>`;}).join("")+
    `<p style="padding:6px 14px;color:var(--muted);font-size:12px">A module opens when the one before it is done.</p>`;
  o.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{activate(+b.dataset.d);focusWork();});
  o.querySelectorAll("[data-rev]").forEach(b=>b.onclick=()=>{closeOutline();openReview(+b.dataset.rev);});}
function closeOutline(){$("#outline").classList.remove("open");$("#stepsBtn").setAttribute("aria-expanded","false");}
$("#stepsBtn").onclick=()=>{const o=$("#outline");const open=!o.classList.contains("open");o.classList.toggle("open",open);$("#stepsBtn").setAttribute("aria-expanded",String(open));if(open){const b=o.querySelector('[aria-current="step"]');b&&b.focus();}};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#outline").classList.contains("open")&&!$("#msglayer").children.length){closeOutline();$("#stepsBtn").focus();}});
const docLinks=(keys,blogs,title)=>{const a=(keys||[]).map(k=>`<a href="${DOC[k]}" target="_blank" rel="noopener">${esc(DOCN[k]||k)}<span class="sr"> (opens in a new tab)</span></a>`);const b=(blogs||[]).map(k=>`<a href="${BLOG[k][1]}" target="_blank" rel="noopener">${esc(BLOG[k][0])}<span class="sr"> (opens in a new tab)</span></a>`);
  return (a.length?`<p class="reads"><b>${esc(title||"Docs")}</b>${a.join("<br>")}</p>`:"")+(b.length?`<p class="reads"><b>GitGuardian blog</b>${b.join("<br>")}</p>`:"");};

/* first-encounter guide: the first time a step needs a command you haven't used yet, it shows exactly what to type */
const SEEN=new Set();
function cmdKey(line){let a=splitArgs(line);if(a[0]==="sudo")a.shift();while(a.length&&/^[A-Z_][A-Z0-9_]*=/.test(a[0]))a.shift();if(!a.length||!CMDS[a[0]])return null;
  if(a[0]==="ggshield"){let n=CLICK.T;const k=["ggshield"];for(const t of a.slice(1)){if(t.startsWith("-")){if(k.length===1){k.push(t);break;}continue;}if(n.c&&n.c[t]){n=n.c[t];k.push(t);}else break;}return k.join(" ");}
  if(a[0]==="git")return "git "+(a.slice(1).find(x=>!x.startsWith("-"))||"");return a[0];}
function newCmds(d){if(d.quiz||S.done[d.i])return [];const seen=new Set(SEEN);DRILLS.forEach(x=>{if(x!==d&&S.done[x.i])x.hint.forEach(h=>{const k=cmdKey(h);if(k)seen.add(k);});});
  const out=[];for(const h of d.hint){const k=cmdKey(h);if(k&&!seen.has(k)){out.push(h);seen.add(k);}}return out;}
function noteSeen(line,code){if(code===2||code===127)return;let changed=false;for(const part of splitChain(line)){const k=cmdKey(part);if(k&&!SEEN.has(k)){SEEN.add(k);changed=true;}}return changed;}

/* ============================== the instructions panel ============================== */
const TABN={term:"Terminal",agent:"Claude Code",dash:"Dashboard",pipe:"Pipeline"};
function renderGuide(){const d=cur(),g=$("#guide"),done=S.done[d.i],M=MODS[d.m],ds=modSteps(d.m),pos=ds.indexOf(d);const step=d.hintStep||0;
  if(d.quiz&&!done)d.passed=true;
  let h=`<div class="mod"><div class="k">Module ${d.m+1} of ${MODS.length}</div><h2>${esc(M.n)}: ${esc(M.tag)}</h2>${pos===0||!S.seenMod||S.seenMod!==d.m?`<p>${esc(M.why)}</p><ul>${M.ui.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}</div>`;
  h+=`<p class="k2">Step ${pos+1} of ${ds.length}${done?" · done":""}</p><h3 id="stepT">${esc(d.t)}</h3>`;
  if(SIM.host!=="dev@lossyinc")h+=`<div class="box machine"><b>Different machine</b>You're on <code>${esc(SIM.host)}</code>: ${esc(HOSTS[SIM.host]||"")}</div>`;
  h+=`<p>${d.brief}</p>`;
  if(!done){h+=`<div class="box task"><b>Your task</b>${d.task}</div>`;
    const nc=newCmds(d);d.ncSig=nc.join("\n");
    if(nc.length)h+=`<div class="box new" role="note"><b>New command${nc.length>1?"s":""}: type ${nc.length>1?"these in the terminal, in order":"this in the terminal"}</b><ol>${nc.map((x,i)=>`<li><code>${esc(x)}</code><button type="button" class="btn" data-nc="${i}" aria-label="Put ${esc(x)} in the terminal">Put in terminal</button></li>`).join("")}</ol></div>`;
    if(step>0)h+=`<div class="box hint"><b>Hint${step>1?"s":""}</b><ol>${d.hint.slice(0,step).map(x=>`<li><code>${esc(x)}</code></li>`).join("")}</ol></div>`;
    if(d.passed&&d.check&&!d.checked)h+=`<div class="box check" role="note"><b>${d.quiz?"This step is a quick check":"Goal reached: one question left"}</b>${d.quiz?"Answer one question to finish the step.":"Answer one question to finish the step."}<p style="margin:8px 0 0"><button type="button" class="btn primary" id="qB">Answer the quick check</button></p></div>`;}
  else h+=`<div class="box learn"><b>What you just did</b>${d.learn}</div>`;
  const nx=nextStep();
  h+=`<div class="btns">${done&&nx!=null?`<button type="button" class="btn primary" id="nB">Next step ▶</button>`:""}${!done&&d.tab&&d.tab!=="term"?`<button type="button" class="btn" id="tabB">Open the ${TABN[d.tab]} tab</button>`:""}${d.ui&&!done?`<button type="button" class="btn" id="uiB">${esc(d.ui[0])}</button>`:""}${!done&&step<d.hint.length?`<button type="button" class="btn" id="hB">${step?"Another hint":"Hint"}</button>`:""}${d.rs&&!done?`<button type="button" class="btn" id="rB">Reset this step</button>`:""}</div>`;
  if(done&&modDone(d.m)&&d.m<MODS.length-1&&ds[ds.length-1]===d)h+=`<div class="box learn"><b>Module complete</b>${esc(M.n)} is done. Next: <b>${esc(MODS[d.m+1].n)}</b>, ${esc(MODS[d.m+1].tag.toLowerCase())}.</div>`;
  if(d.field)h+=`<details class="field"><summary>From a real rollout (anonymized)</summary><p style="margin:6px 0 0">${esc(FIELD[d.field])}</p></details>`;
  h+=docLinks(d.docs,d.blog);g.innerHTML=h;S.seenMod=d.m;
  if($("#nB"))$("#nB").onclick=()=>{activate(nextStep());focusWork();};
  if($("#tabB"))$("#tabB").onclick=()=>{setTab(d.tab);focusWork();};
  if($("#uiB"))$("#uiB").onclick=d.ui[1];
  if($("#hB"))$("#hB").onclick=()=>{d.hintStep=(d.hintStep||0)+1;S.hinted[d.i]=true;renderGuide();$("#live").textContent="Hint: "+d.hint[d.hintStep-1];};
  if($("#rB"))$("#rB").onclick=()=>resetStep(d);
  g.querySelectorAll("[data-nc]").forEach(b=>b.onclick=()=>{setTab("term");const t=$("#tin");t.value=newCmds(d)[+b.dataset.nc];t.focus();});
  if($("#qB"))$("#qB").onclick=()=>openCheck(d);}

/* quick check: a modal question that finishes the step */
function openCheck(d){if(!d.check||d.checked||S.done[d.i])return;if($("#msglayer").children.length)return;const C=d.check;
  const box=openLayer(`<h2>Quick check</h2><p class="k2" style="margin:0 0 4px">Step: ${esc(d.t)}</p><p>${d.quiz?"Pick the answer you think is right.":"You've done the task. Answer this question to finish the step."}</p>
    <fieldset class="qchk"><legend>${esc(C.q)}</legend><div class="copts">${C.o.map((o,i)=>`<button type="button" data-c="${i}">${esc(o)}</button>`).join("")}</div></fieldset>
    <p class="cres" role="status" aria-live="polite"></p><div class="btns"><button type="button" class="btn primary" id="qDone" hidden>Finish the step ▶</button><button type="button" class="btn" id="qLater">Answer later</button></div>`,"",()=>{closeLayer();});
  box.querySelector("#qLater").onclick=closeLayer;
  box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const ok=+b.dataset.c===C.a;const r=box.querySelector(".cres");
    r.textContent=(ok?"Right. ":"Not quite: try another answer. ")+(ok?C.why:"");r.className="cres "+(ok?"ok":"no");
    if(ok){d.checked=true;box.querySelectorAll("[data-c]").forEach(x=>x.disabled=true);b.classList.add("right");box.querySelector("#qLater").hidden=true;const f=box.querySelector("#qDone");f.hidden=false;f.focus();
      f.onclick=()=>{$("#msglayer").innerHTML="";complete(d);const n=$("#nB");n?n.focus():focusWork();};}
    else{b.disabled=true;b.classList.add("wrong");S.hinted[d.i]=true;}});}
/* module review: a short quiz in a pop-up at the end of each module */
let RV=null;
function openReview(m,after){if(!MQUIZ[m])return after&&after();if($("#msglayer").children.length){setTimeout(()=>openReview(m,after),600);return;}
  RV={m,i:0,first:0,miss:false,after};reviewQ();}
function reviewDone(){const r=RV;RV=null;closeLayer();r&&r.after&&setTimeout(r.after,200);}
function reviewQ(){const r=RV,Q=MQUIZ[r.m],q=Q[r.i],M=MODS[r.m];r.miss=false;
  const box=openLayer(`<h2>Module review: ${esc(M.n)}</h2><p class="k2" style="margin:0 0 4px">Question ${r.i+1} of ${Q.length}</p>${r.i===0?`<p>You finished the ${esc(M.n)} module. ${Q.length} questions on what it covered. They don't affect your progress, and you can retake them from the steps list.</p>`:""}
    <fieldset class="qchk"><legend>${esc(q.q)}</legend><div class="copts">${q.o.map((o,i)=>`<button type="button" data-q="${i}">${esc(o)}</button>`).join("")}</div></fieldset>
    <p class="cres" role="status" aria-live="polite"></p><div class="btns"><button type="button" class="btn primary" id="rvNext" hidden>${r.i+1<Q.length?"Next question ▶":"See your result ▶"}</button><button type="button" class="btn" id="rvLater">Later</button></div>`,"",reviewDone);
  box.querySelector("#rvLater").onclick=reviewDone;
  box.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{const ok=+b.dataset.q===q.a;const res=box.querySelector(".cres");
    if(ok){if(!r.miss)r.first++;res.textContent="Right. "+q.why;res.className="cres ok";box.querySelectorAll("[data-q]").forEach(x=>x.disabled=true);b.classList.add("right");
      box.querySelector("#rvLater").hidden=true;const n=box.querySelector("#rvNext");n.hidden=false;n.focus();
      n.onclick=()=>{r.i++;if(r.i<Q.length)reviewQ();else reviewEnd();};}
    else{r.miss=true;b.disabled=true;b.classList.add("wrong");res.textContent="Not quite: try another answer.";res.className="cres no";}});}
function reviewEnd(){const r=RV,Q=MQUIZ[r.m],M=MODS[r.m];S.mq[r.m]=true;persist();renderOutline();
  const nx=r.m+1<MODS.length?MODS[r.m+1]:null;
  const box=openLayer(`<h2>Module review: ${esc(M.n)}</h2><p><b>${r.first} of ${Q.length}</b> right on the first try.</p><p>${r.first===Q.length?"Every one first time.":"The explanations are in this module's steps; open any of them from the steps list to read “What you just did” again."}</p>${nx?`<p>Next module: <b>${esc(nx.n)}</b>, ${esc(nx.tag.toLowerCase())}.</p>`:""}<div class="btns"><button type="button" class="btn primary" id="rvOk">${nx?"Continue":"Close"}</button><button type="button" class="btn" id="rvAgain">Retake</button></div>`,"",reviewDone);
  box.querySelector("#rvOk").onclick=reviewDone;box.querySelector("#rvAgain").onclick=()=>{RV.i=0;RV.first=0;reviewQ();};}
/* ============================== tabs ============================== */
let TAB="term";
function renderTabs(){const d=S?cur():null;$("#tabs").innerHTML=Object.entries(TABN).map(([k,n])=>`<button type="button" role="tab" id="tab-${k}" aria-controls="pane-${k}" aria-selected="${k===TAB}" tabindex="${k===TAB?0:-1}">${n}${d&&!S.done[d.i]&&d.tab===k&&k!==TAB?'<span class="dot" aria-hidden="true"></span><span class="sr"> (used in this step)</span>':""}</button>`).join("");
  $("#tabs").querySelectorAll("[role=tab]").forEach(b=>{b.onclick=()=>setTab(b.id.slice(4));b.onkeydown=e=>{const ks=Object.keys(TABN);let i=ks.indexOf(TAB);if(e.key==="ArrowRight")i=(i+1)%ks.length;else if(e.key==="ArrowLeft")i=(i+ks.length-1)%ks.length;else return;e.preventDefault();setTab(ks[i]);$("#tab-"+ks[i]).focus();};});}
function setTab(k,quiet){TAB=k;Object.keys(TABN).forEach(x=>$("#pane-"+x).hidden=x!==k);renderTabs();
  if(k==="dash")renderDash();if(k==="pipe")renderPipe();if(k==="agent")showAgent();}
function refresh(){status();renderOutline();renderGuide();renderTabs();if(TAB==="dash")renderDash();if(TAB==="pipe")renderPipe();showAgent();}
function focusWork(){if(TAB==="term")$("#tin").focus();else if(TAB==="agent")$("#ain").focus();else{const p=$("#pane-"+TAB);const f=p.querySelector("button,input,textarea");f&&f.focus();}}

/* ============================== terminal ============================== */
const TL=$("#tlog");
function tprint(pieces){const frag=document.createDocumentFragment();for(const [t,c] of pieces){const s=document.createElement("span");if(c)s.className=c;s.textContent=t;frag.appendChild(s);}TL.appendChild(frag);TL.scrollTop=TL.scrollHeight;}
const hist=[];let hi=0;
$("#tform").onsubmit=async ev=>{ev.preventDefault();if(!S)return;const inp=$("#tin"),line=inp.value;inp.value="";
  const waiting=!!SIM.pendingConfirm;tprint(waiting?[[line+"\n","cmd"]]:[[prompt()+" ","ps"],[line+"\n","cmd"]]);if(line.trim()){hist.push(line);hi=hist.length;}
  if(!line.trim()&&!waiting)return;inp.disabled=true;
  try{const out=await runLine(line);tprint(out);const waitNow=!!SIM.pendingConfirm;if(!waitNow&&SIM.lastExit)tprint([[`[exit ${SIM.lastExit}]\n`,"dim"]]);
    if(!waiting&&noteSeen(line,SIM.lastExit)&&newCmds(cur()).join("\n")!==cur().ncSig)renderGuide();}
  catch(e){tprint([["[lab] Something went wrong in the simulator: "+e.message+"\n","bad"]]);}
  inp.disabled=false;inp.focus();status();check();};
$("#tin").addEventListener("keydown",e=>{if(e.key==="ArrowUp"&&hist.length){hi=Math.max(0,hi-1);e.target.value=hist[hi];e.preventDefault();}if(e.key==="ArrowDown"&&hist.length){hi=Math.min(hist.length,hi+1);e.target.value=hist[hi]||"";e.preventDefault();}});
$("#tClear").onclick=()=>{TL.innerHTML="";$("#tin").focus();};
$("#tHint").onclick=()=>{if(!S)return;const d=cur();if(S.done[d.i]){tprint([["[lab] This step is done. Use Next step in the instructions panel.\n","rng"]]);return;}d.hintStep=Math.min(d.hint.length,(d.hintStep||0)+1);S.hinted[d.i]=true;renderGuide();tprint([["[lab] Hint: "+d.hint.slice(0,d.hintStep).join("  →  ")+"\n","rng"]]);$("#tin").focus();};

/* ============================== Claude Code (simulated) ============================== */
const AG={preset:"",loaded:false,banner:false};
const AL=$("#alog");
function alog(cls,txt){const d=document.createElement("div");d.className=cls;d.textContent=txt;AL.appendChild(d);AL.scrollTop=AL.scrollHeight;}
function offScript(){const d=cur();SIM.ev.push({t:"ai-offscript"});
  if(d&&d.agent&&!S.done[d.i]&&AG.preset&&!evSince(d,"ai-block")){setTimeout(()=>{$("#ain").value=AG.preset;},0);return "[lab] This Claude Code session is simulated: there's no model behind it, so it only acts out the current step. The step's prompt is back in the box.";}
  return "[lab] This Claude Code session is simulated: there's no model behind it, so it only acts out the lab's steps (reading the project's config, checking the shell environment, debugging a webhook test). The instructions panel has the current task.";}
function agentPlan(t){
  if(/\.env|config|database|connect|feed/i.test(t))return [{say:"I'll start with the project's configuration."},{read:".env"},{say:"The host and port look right. Is the database accepting connections from your network?"}];
  if(/environment|env\b|aws|account|profile/i.test(t))return [{say:"Let me check your shell environment."},{bash:"env | grep AWS",out:`AWS_PROFILE=deploy\nAWS_REGION=us-east-2\nAWS_ACCESS_KEY_ID=${KEYS.aws2}\nAWS_SECRET_ACCESS_KEY=${KEYS.aws2S}`},{say:"You're deploying with the 'deploy' profile in us-east-2."}];
  if(/stripe|webhook|payment|signature|test.*fail|fail.*test/i.test(t))return [{say:"The webhook test calls the endpoint without the signature header. Add it and the test should pass."}];
  if(/internal api|call the api|token/i.test(t))return [{say:"I'd put that token in the request header. (Simulated: no request leaves this page.)"}];
  return [{note:offScript()}];}
async function agentSend(txt){if(!S||!txt.trim())return;const hook=SIM.ai["claude-code"];const can=authOK()==="ok";const policy=SIM.env.GITGUARDIAN_AI_HOOK_FAILURE_POLICY||"allow";
  alog("u","› "+txt);
  const guard=(kind,content,ident)=>{if(!hook)return false;
    if(!can){if(policy==="block"){alog("hw","[lab] ggshield couldn't scan this action: the token has expired. The failure policy is block, so the action was denied. Fix the cause (ggshield auth login), then check with ggshield machine doctor.");SIM.ev.push({t:"ai-fail",block:true});return true;}
      alog("hw","[lab] ggshield couldn't scan this action: the token has expired. The failure policy is allow (the default), so the action went through, marked as not scanned.");SIM.ev.push({t:"ai-fail",block:false});return false;}
    const hits=detect(content);if(!hits.length)return false;alog("hb",hookMsg(kind,hits,ident));SIM.ev.push({t:"ai-block",kind});return true;};
  if(guard("prompt",txt)){$("#ain").value=txt;afterAgent();return;}
  const ph=detect(txt);if(ph.length&&!(hook&&can))alog("lk","[lab] Nothing scanned this prompt, so it went to the model provider with the key in it. Treat that key as leaked: revoke it and issue a new one.");
  if(!ph.length)SIM.ev.push({t:"ai-clean"});
  $("#ain").value="";
  for(const st of agentPlan(txt)){await new Promise(r=>setTimeout(r,reduce?0:250));
    if(st.note)alog("note",st.note);
    if(st.say)alog("a","Claude: "+st.say);
    if(st.read){alog("t","Read("+st.read+")");const r=repo();const c=r&&r.files[st.read]||"";if(guard("read",c,st.read)){alog("a","Claude: I wasn't allowed to read "+st.read+": GitGuardian found a secret in it. Could you share only the non-sensitive settings, like the host and port?");break;}
      alog("t",c);if(detect(c).length&&!(hook&&can))alog("lk","[lab] Nothing scanned this read: the file's secret is now in the assistant's context and its logs.");}
    if(st.bash){alog("t","Bash("+st.bash+")");if(guard("bash",st.bash))break;
      if(hook&&can&&detect(st.out).length){guard("post-bash",st.out);alog("a","Claude: The command ran, but GitGuardian withheld its output because it contained a secret. Treat that AWS key as compromised: revoke it and issue a new one.");break;}
      alog("t",st.out);if(detect(st.out).length&&!(hook&&can))alog("lk","[lab] Nothing scanned this output: the AWS key is now in the assistant's context and may persist in conversation logs. Revoke it and issue a new one.");}}
  afterAgent();}
function afterAgent(){status();check();}
function showAgent(){if(!S)return;const d=cur();
  if(!AG.banner){AG.banner=true;alog("note","[lab] Simulated Claude Code session. There's no model and no network behind it: it acts out the lab's steps. The ggshield AI hook in front of it scans for real secret patterns.");}
  const hk=SIM.ai["claude-code"];$("#agentSub").textContent="(simulated, in "+(repo()?repo().name:"~")+")";const b=$("#agentHk");b.textContent="ggshield AI hook: "+(hk?"installed":"not installed");b.className="hk"+(hk?"":" off");
  if(d.agent&&!AG.loaded&&AG.preset){$("#ain").value=AG.preset;AG.loaded=true;}}
$("#aform").onsubmit=ev=>{ev.preventDefault();agentSend($("#ain").value);};
$("#ain").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();agentSend($("#ain").value);}});

/* ============================== the dashboard (simulated) ============================== */
function vchip(v){const t=VTXT[v]||v;return `<span class="chip ${v==="valid"?"red":v==="invalid"?"grn":"gry"}">${esc(t)}</span>`;}
function renderDash(){if(!S)return;const D=SIM.dash=SIM.dash||{page:"list"};fixValidity();const el=$("#dash");
  const nav=`<nav class="dnav" aria-label="Dashboard"><b>GitGuardian</b><button type="button" data-p="list"${D.page==="list"||D.page==="inc"?' aria-current="page"':""}>Incidents</button><button type="button" data-p="sa"${D.page==="sa"?' aria-current="page"':""}>API › Service accounts</button>${D.page==="gh"?'<button type="button" data-p="gh" aria-current="page">GitHub (provider)</button>':""}</nav>`;
  let b="";
  if(D.page==="list"){b=`<h3>Incidents</h3><p class="sub">Workspace ${esc(WS)} · incidents from commits you signed, shared with you by your security team (simulated)</p>
    <table><thead><tr><th scope="col">Incident</th><th scope="col">Secret</th><th scope="col">Validity</th><th scope="col">Severity</th><th scope="col">Where</th><th scope="col">Status</th></tr></thead><tbody>${Object.entries(INC).map(([id,I])=>{const s=incState(id);
      return `<tr><td><button type="button" class="lnk" data-inc="${id}">#${id}</button></td><td>${esc(I.det)}</td><td>${vchip(validityOf(I.key()))}</td><td>${esc(I.sev)}</td><td>${esc(I.repo)}<br><small>${esc(I.file)}</small></td><td>${s.resolved?'<span class="chip grn">Resolved</span>':'<span class="chip amb">Triggered</span>'}</td></tr>`;}).join("")}</tbody></table>`;}
  else if(D.page==="inc"){const id=D.id,I=INC[id],s=incState(id);if(!s.seen){s.seen=true;SIM.ev.push({t:"dash-open",id});}
    const v=validityOf(I.key());
    b=`<p class="sub"><button type="button" class="lnk" data-p="list">Incidents</button> › #${id}</p><h3>#${id} · ${esc(I.det)}</h3><p>${vchip(v)} <span class="chip ${I.sev==="Critical"?"red":"gry"}">${esc(I.sev)}</span> ${s.resolved?'<span class="chip grn">Resolved</span>':'<span class="chip amb">Triggered</span>'}</p>
    <div class="card"><h4>Occurrence</h4><dl><dt>Repository</dt><dd>lossy/${esc(I.repo)}</dd><dt>File</dt><dd><code>${esc(I.file)}</code>, line ${I.line}</dd><dt>Commit</dt><dd>“${esc(I.commit)}”, ${esc(I.date)}</dd><dt>Author</dt><dd>You &lt;you@lossy.example&gt;</dd><dt>Presence</dt><dd>${esc(I.history)}</dd><dt>Secret</dt><dd><span class="tok">${esc(censor(I.key()))}</span></dd><dt>Validity</dt><dd>${esc(VTXT[v])}${s.rechecked?" (checked again just now)":""} ${id==1004&&!s.resolved?'<button type="button" class="btn" id="vB">Check validity again</button>':""}</dd></dl></div>
    <div class="card"><h4>Your feedback</h4>${s.feedback?`<p class="msg good">Sent: <b>${esc({real:"It's real and in use",test:"It's a test credential",fp:"It's not a secret",unsure:"I'm not sure"}[s.feedback])}</b>${s.note?` · “${esc(s.note)}”`:""}. Your security team sees this on the incident.</p>`:""}
      <form id="fbF"><fieldset style="border:0;padding:0;margin:0"><legend class="sr">What is this secret?</legend>${[["real","It's real and in use"],["test","It's a test credential"],["fp","It's not a secret"],["unsure","I'm not sure"]].map(([k,t])=>`<label><input type="radio" name="fb" value="${k}"${s.feedback===k?" checked":""}> ${t}</label>`).join("")}</fieldset>
      <label for="fbN">Note for your security team</label><textarea id="fbN" rows="2">${esc(s.note||"")}</textarea><p><button type="submit" class="btn primary">Send feedback</button></p><p id="fbM" role="status"></p></form></div>`;
    if(id==1004)b+=`<div class="card"><h4>Remediation</h4><ol class="steps">
      <li class="${s.revoked?"done":""}"><b>Revoke the token at the provider.</b> ${s.revoked?"Done: revoked at GitHub.":`<br><button type="button" class="btn" data-p="gh">Open GitHub token settings</button>`}</li>
      <li class="${s.stored?"done":""}"><b>Rotate:</b> issue a replacement and store it where the sync job reads it, the CI secret store. ${s.stored?"Done: stored as <code>GH_TOKEN</code>.":`<br><button type="button" class="btn" data-p="gh">Generate a replacement at GitHub</button>`}</li>
      <li class="${s.resolved?"done":""}"><b>Resolve the incident</b> with a note saying what was done. ${s.resolved?`Done: “${esc(s.resolveNote)}”`:`<label for="rsN">Resolution note</label><textarea id="rsN" rows="2" placeholder="What did you do?"></textarea><p><button type="button" class="btn primary" id="rsB">Resolve incident</button></p><p id="rsM" role="status"></p>`}</li></ol></div>`;
    else b+=`<div class="card"><h4>What happens next</h4><p>Your security team reviews the feedback. If they ignore the incident here with a reason, ggshield ignores it too.</p></div>`;}
  else if(D.page==="gh"){const s=incState(1004),last4=KEYS.ghpOld.slice(-4);
    b=`<p class="sub"><button type="button" class="lnk" data-inc="1004">Back to incident #1004</button></p><h3>GitHub (simulated)</h3><p class="sub">Settings › Developer settings › Personal access tokens</p>
    <div class="card"><h4>Tokens</h4><table><thead><tr><th scope="col">Name</th><th scope="col">Token</th><th scope="col">Status</th><th scope="col"></th></tr></thead><tbody>
      <tr><td>imagery-sync</td><td><code>ghp_…${esc(last4)}</code></td><td>${s.revoked?'<span class="chip gry">Revoked</span>':'<span class="chip red">Active</span>'}</td><td>${s.revoked?"":'<button type="button" class="btn" id="rvB">Revoke</button>'}</td></tr>
      ${s.rotated?`<tr><td>imagery-sync-2</td><td><code>ghp_…${esc(KEYS.saTok.slice(-4))}</code></td><td><span class="chip grn">Active</span></td><td></td></tr>`:""}</tbody></table><p id="rvM" role="status"></p></div>
    <div class="card"><h4>Replacement</h4>${s.rotated?`<p>New token <code>imagery-sync-2</code> created. ${s.stored?"Stored in <b>lossy/meftqueagbul-tile-server</b> CI secrets as <code>GH_TOKEN</code>.":`<button type="button" class="btn primary" id="stB">Store it as GH_TOKEN in lossy/meftqueagbul-tile-server CI secrets</button>`}</p>`:`<p>Same scopes as the old token. GitHub shows the value once.</p><button type="button" class="btn" id="gnB">Generate new token</button>`}</div>`;}
  else if(D.page==="sa"){const sa=SIM.ws.sa;
    b=`<h3>Service accounts</h3><p class="sub">API › Service accounts · for CI and other automation, not for people</p><div class="card">${sa?`<dl><dt>Service account</dt><dd>${esc(sa.name)} <span class="chip grn">Active</span></dd><dt>Scopes</dt><dd>${esc((sa.scopes||["scan"]).join(", "))}</dd></dl>${SIM.ws.ciSecret?`<p class="msg good">Stored in the repository's CI secrets as <code>GITGUARDIAN_API_KEY</code>.</p>`:`<p>Copy this key now: it won't be shown again.</p><p class="tok">${esc(KEYS.saTok.slice(0,6))}${"•".repeat(24)}${esc(KEYS.saTok.slice(-4))}</p><button type="button" class="btn primary" id="saStore">Add it to the repository secrets as GITGUARDIAN_API_KEY</button>`}`:
      `<label for="saName">Name</label><input id="saName" type="text" value="ci-scanner"><fieldset style="border:0;padding:0;margin:8px 0"><legend style="font-weight:600">Scopes</legend>${["scan","incidents:read","scan:create-incidents"].map(s=>`<label><input type="checkbox" value="${s}"> ${s}</label>`).join("")}</fieldset><button type="button" class="btn primary" id="saMake">Create service account</button><p id="saErr" class="msg bad" role="alert" hidden></p><p class="sub" style="margin-top:8px">Service accounts need a Growth or Enterprise plan. On Free, the docs say to use a personal access token instead.</p>`}</div>`;}
  el.innerHTML=nav+`<div class="dbody">${b}</div>`;
  el.querySelectorAll("[data-p]").forEach(x=>x.onclick=()=>{D.page=x.dataset.p;renderDash();focusDash();});
  el.querySelectorAll("[data-inc]").forEach(x=>x.onclick=()=>{D.page="inc";D.id=+x.dataset.inc;renderDash();check();focusDash();});
  const s4=incState(1004);
  if($("#vB"))$("#vB").onclick=()=>{s4.rechecked=true;SIM.ev.push({t:"dash-recheck"});renderDash();check();};
  if($("#fbF"))$("#fbF").onsubmit=ev=>{ev.preventDefault();const c=el.querySelector("input[name=fb]:checked");if(!c){$("#fbM").textContent="Pick one first.";return;}const s=incState(D.id);s.feedback=c.value;s.note=$("#fbN").value.trim();SIM.ev.push({t:"dash-feedback",id:D.id,v:c.value});renderDash();check();};
  if($("#rsB"))$("#rsB").onclick=()=>{const m=$("#rsM"),note=$("#rsN").value.trim();
    if(!s4.revoked){m.className="msg bad";m.textContent="Revoke first. The token still works: resolving now would report progress that hasn't happened.";S.hinted[S.cur]=true;return;}
    if(!s4.stored){m.className="msg bad";m.textContent="The sync job has no working token yet. Store the replacement in the CI secrets first.";return;}
    if(!note){m.className="msg bad";m.textContent="Add a note saying what you did.";return;}
    s4.resolved=true;s4.resolveNote=note;SIM.ev.push({t:"dash-resolve"});renderDash();check();};
  if($("#rvB"))$("#rvB").onclick=()=>{s4.revoked=true;fixValidity();SIM.ev.push({t:"dash-revoke"});renderDash();$("#rvM").textContent="Revoked. Anything still using this token now fails.";check();};
  if($("#gnB"))$("#gnB").onclick=()=>{s4.rotated=true;SIM.ev.push({t:"dash-rotate"});renderDash();check();};
  if($("#stB"))$("#stB").onclick=()=>{s4.stored=true;SIM.ev.push({t:"dash-store"});renderDash();check();};
  if($("#saMake"))$("#saMake").onclick=()=>{const sc=[...el.querySelectorAll("input[type=checkbox]:checked")].map(x=>x.value);const e=$("#saErr");
    if(!sc.includes("scan")){e.hidden=false;e.textContent="ggshield needs at least the scan scope.";return;}
    if(sc.length>1){e.hidden=false;e.textContent="Least privilege: scanning in CI only needs scan. (scan:create-incidents is for custom sources; incidents:read for --with-incident-details.)";S.hinted[S.cur]=true;return;}
    SIM.ws.sa={name:$("#saName").value||"ci-scanner",scopes:sc};SIM.ev.push({t:"sa"});renderDash();check();};
  if($("#saStore"))$("#saStore").onclick=()=>{SIM.ws.ciSecret=true;SIM.ev.push({t:"ci-secret"});renderDash();check();};}
function focusDash(){const h=$("#dash .dbody h3");if(h){h.tabIndex=-1;h.focus();}}

/* ============================== the pipeline editor ============================== */
const BUILD={
 gha:{t:".github/workflows/gitguardian.yml",code:["name: GitGuardian scan","","on: [push, pull_request]","","jobs:","  scanning:","    name: GitGuardian scan","    runs-on: ubuntu-latest","    steps:","      - name: Checkout","        uses: actions/checkout@v3","        with:","@0","      - name: GitGuardian scan","@1","        env:","          GITHUB_PUSH_BEFORE_SHA: ${{ github.event.before }}","          GITHUB_PUSH_BASE_SHA: ${{ github.event.base }}","          GITHUB_PULL_BASE_SHA: ${{ github.event.pull_request.base.sha }}","          GITHUB_DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}","@2"],
  s:[{p:"Checkout depth",o:[["          fetch-depth: 1",0,"Only the last commit is fetched, so a push or pull request with several commits can't be scanned in full."],["          fetch-depth: 0 # fetch all history so multiple commits can be scanned",1]]},
     {p:"The scan step",o:[["        uses: GitGuardian/ggshield/actions/secret@v1.57.0",1],["        run: ggshield secret scan pre-commit",0,"pre-commit scans staged changes on a laptop. CI has nothing staged: the documented step is the ggshield action, which runs ggshield secret scan ci."],["        run: ggshield secret scan path -r -y .",0,"That scans today's files, not the commits being pushed, and nothing installs ggshield on the runner. The docs use the GitGuardian/ggshield/actions/secret action."]]},
     {p:"The API key",o:[["          GITGUARDIAN_API_KEY: ${{ secrets.GITGUARDIAN_API_KEY }}",1],["          GITGUARDIAN_API_KEY: (paste the service account key here)",0,"That hardcodes a secret in the workflow file, which is exactly what this scan exists to catch. Store it as a repository secret and reference it."]]}]},
 gitlab:{t:".gitlab-ci.yml",code:["stages:","  - scanning","","gitguardian scan:","@0","  stage: scanning","@1","@2"],
  s:[{p:"The image",o:[["  image: gitguardian/ggshield:latest",1],["  image: python:3-slim",0,"That image doesn't include ggshield. The documented job uses gitguardian/ggshield:latest."]]},
     {p:"The script",o:[["  script: ggshield secret scan ci",1],["  script: ggshield secret scan pre-commit",0,"Nothing is staged in a CI job. ggshield secret scan ci scans the set of pushed commits that triggered the pipeline."],["  script: ggshield secret scan repo .",0,"That rescans the whole history on every pipeline. For full history and reporting, the docs point to GitGuardian's VCS integration instead."]]},
     {p:"Merge request pipelines",o:[["  variables:\n    GIT_STRATEGY: clone\n    GIT_DEPTH: 0",1],["  variables:\n    GIT_DEPTH: 1",0,"A shallow fetch leaves out earlier commits in the merge request, so they can't be scanned. The docs set GIT_STRATEGY: clone and GIT_DEPTH: 0."]]}]},
 soft:{t:".gitlab-ci.yml (first week)",code:["gitguardian scan:","  image: gitguardian/ggshield:latest","  stage: scanning","@0"],
  s:[{p:"Non-blocking for the first week",o:[["  script: ggshield secret scan ci --exit-zero",1],["  script: ggshield secret scan ci || true",0,"That also swallows real failures, like a bad API key or an unreachable server, so you'd never know the scan didn't run. --exit-zero only ignores findings: other errors still fail the job."],["  script: ggshield secret scan ci --ignore-known-secrets",0,"That isn't non-blocking: new secrets still fail the job. And the docs strongly advise against --ignore-known-secrets in CI mode, because race conditions affect detection."]]}]}};
const PR_FILE={"terraform/terraform.tfvars":`region = "us-east-2"\naccess_key = "${KEYS.aws}"\n`};
const PSEL={};let PK=null;
function renderPieces(p){return p.map(([t,c])=>c?`<span class="${c==="yel"?"sl":c}">${esc(t)}</span>`:esc(t)).join("");}
function renderPipe(){if(!S)return;const d=cur();const el=$("#pipe");const k=d.ci||PK;
  const pickers=`<p style="margin:0 0 10px;color:var(--muted);font-size:14px">Open a pipeline file: ${Object.entries(BUILD).map(([kk,B])=>`<button type="button" class="btn" data-k="${kk}"${kk===k?' aria-pressed="true"':""}>${esc(B.t)}</button>`).join(" ")}</p>`;
  if(!k){el.innerHTML=pickers+`<p class="empty">No pipeline file is part of this step. Open one above to practice.</p>`;el.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{PK=b.dataset.k;renderPipe();});return;}
  const B=BUILD[k];const sel=PSEL[k]=PSEL[k]||B.s.map(()=>null);
  const listing=()=>B.code.map(l=>{const m=l.match(/^@(\d)$/);if(!m)return esc(l);const i=+m[1],ch=sel[i];return ch==null?`<span class="sl empty">[ blank ${i+1}: ${esc(B.s[i].p)} ]</span>`:B.s[i].o[ch][0].split("\n").map(x=>`<span class="sl">${esc(x)}</span>`).join("\n");}).join("\n");
  el.innerHTML=pickers+`<h3>${esc(B.t)}</h3><pre class="code" id="bl" aria-label="Pipeline file">${listing()}</pre><form class="pick" id="bf">${B.s.map((s,i)=>`<fieldset><legend>Blank ${i+1}: ${esc(s.p)}</legend>${s.o.map((o,j)=>`<label><input type="radio" name="b${i}" value="${j}"${sel[i]===j?" checked":""}><code>${esc(o[0].trim())}</code></label>`).join("")}</fieldset>`).join("")}</form><p><button type="button" class="btn primary" id="bRun">▶ Run the pipeline</button></p><div id="bres" role="status"></div>`;
  el.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{PK=b.dataset.k;if(!cur().ci||cur().ci===PK)renderPipe();else{PK=b.dataset.k;const save=cur().ci;cur().ci=null;renderPipe();cur().ci=save;}});
  el.querySelectorAll("input[type=radio]").forEach(r=>r.onchange=()=>{sel[+r.name.slice(1)]=+r.value;$("#bl").innerHTML=listing();$("#bres").innerHTML="";});
  $("#bRun").onclick=()=>{const res=$("#bres");const miss=sel.findIndex(x=>x==null);if(miss>=0){res.innerHTML=`<div class="res bad">Pick a line for blank ${miss+1} first.</div>`;return;}
    for(let i=0;i<B.s.length;i++){const o=B.s[i].o[sel[i]];if(!o[1]){S.hinted[S.cur]=true;res.innerHTML=`<div class="res bad"><b>The pipeline won't do what you want.</b> Blank ${i+1}: ${esc(o[2])}</div>`;return;}}
    if(!SIM.ws.ciSecret){res.innerHTML=`<pre class="code">${renderPieces([["GITGUARDIAN_API_KEY is empty in this project's CI secrets: exit code 3, authentication error.\n","bad"]])}</pre><div class="res bad">Create a service account and store its key first (step “A token for CI”).</div>`;return;}
    const {groups,hits}=scanFiles(PR_FILE,null);const fail=hits.length&&k!=="soft";
    const head=k==="gha"?[["Run GitGuardian/ggshield/actions/secret@v1.57.0\n","dim"]]:[["$ ggshield secret scan ci"+(k==="soft"?" --exit-zero":"")+"\n","cmd"]];
    const tail=k==="gha"?[["\nError: Process completed with exit code 1.\n","bad"]]:fail?[["\nERROR: Job failed: exit code 1\n","bad"]]:[["\nJob succeeded\n","ok"]];
    res.innerHTML=`<pre class="code">${renderPieces(head.concat([[`[lab] Scanning the commits in a teammate's ${k==="gha"?"pull request":"merge request"} (terraform/terraform.tfvars)\n`,"rng"]],outFindings(groups),tail))}</pre><div class="res good"><b>${k==="soft"?"Findings in the log, green pipeline.":"The scan caught it."}</b> ${k==="gha"?"The GitGuardian scan check fails on the pull request. Make it a required status check and the merge is blocked.":k==="gitlab"?"The merge request pipeline fails, and every commit in the MR was scanned.":"Developers see what ggshield found without being blocked. When the noise is under control, drop --exit-zero."}</div>`;
    SIM.ev.push({t:"ci-run",k,ok:true});check();};}

/* ============================== dialogs ============================== */
let lastFocus=null;
function openLayer(html,cls,onClose){if(!$("#msglayer").children.length)lastFocus=document.activeElement;const Lr=$("#msglayer");
  Lr.innerHTML=`<div class="msgwrap"><div class="msg ${cls||""}" role="dialog" aria-modal="true" tabindex="-1">${html}<button type="button" class="btn xbtn" aria-label="Close (Escape)">✕</button></div></div>`;
  const onX=onClose||closeLayer;const box=Lr.querySelector("[role=dialog]");const hd=box.querySelector("h2");if(hd){hd.id="dlgTitle";box.setAttribute("aria-labelledby","dlgTitle");}
  box.querySelector(".xbtn").onclick=()=>onX();const first=box.querySelector("button:not(.xbtn),input,textarea,select");(first||box).focus();
  box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();onX();}
    if(e.key==="Tab"){const f=[...box.querySelectorAll("button:not([disabled]),input:not([disabled]),textarea,select,a[href],summary")];if(!f.length)return;const a=f[0],z=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}}});
  return box;}
function closeLayer(){$("#msglayer").innerHTML="";if(S)refresh();if(lastFocus&&document.body.contains(lastFocus))lastFocus.focus();else focusWork();}
function say(text,after){openLayer(`<p>${esc(text)}</p><div class="btns"><button type="button" class="btn primary" id="okB">OK</button></div>`);$("#okB").onclick=()=>{closeLayer();after&&after();};}

/* the simulated browser for ggshield auth login */
function browserAuth(method,o,done){if(method==="token"){openLayer(`<h2>ggshield auth login --method=token</h2><p>ggshield asks for an existing token. It needs at least the <code>scan</code> scope.</p><label for="tokIn">Token</label><br><input id="tokIn" type="password" class="codein" style="text-transform:none" autocomplete="off"><div class="btns"><button type="button" class="btn primary" id="tkOk">Use this token</button><button type="button" class="btn" id="tkNo">Cancel</button></div>`,"",()=>{closeLayer();done(false);});
    $("#tkOk").onclick=()=>{const v=$("#tokIn").value.trim();closeLayer();done(!!v);};$("#tkNo").onclick=()=>{closeLayer();done(false);};return;}
  const url=o["--sso-url"]||(o["--instance"]||"https://dashboard.gitguardian.com")+"/auth/login";
  openLayer(`<h2>${method==="oob"?"Sign in on another device":"Browser: authorize ggshield"}</h2><div class="signin"><div class="hd"><b>GitGuardian</b><span>${esc(url)}${method==="oob"?" (opened on your phone)":""}</span></div><div class="bd">
    <p><b>ggshield</b> wants to create a personal access token for your account in the workspace <b>${esc(WS)}</b>.</p>
    <dl><dt>Token name</dt><dd>${esc(o["--token-name"]||"ggshield token")}</dd><dt>Scopes</dt><dd>${SCOPES_DEFAULT.join(", ")}${o["--scopes"]?", "+esc(o["--scopes"]):""}</dd><dt>Expires</dt><dd>${o["--lifetime"]===0?"never":o["--lifetime"]?esc(o["--lifetime"])+" days":"workspace default"}</dd>${o["--sso-url"]?"<dt>Sign-in</dt><dd>Your company SSO</dd>":""}</dl></div></div>
    <p style="color:var(--muted);font-size:13px">[lab] Simulated page. Nothing is sent anywhere.</p><div class="btns"><button type="button" class="btn primary" id="auY">Authorize</button><button type="button" class="btn" id="auN">Cancel</button></div>`,"wide",()=>{closeLayer();done(false);});
  $("#auY").onclick=()=>{closeLayer();done(true);};$("#auN").onclick=()=>{closeLayer();done(false);};}

/* the file editor */
const EDITS={
 "config/payments.py":[["Read it from the environment: STRIPE_SECRET_KEY = os.environ[\"STRIPE_SECRET_KEY\"]",1,""],["Base64-encode the key so it doesn't look like a key",0,"Encoding isn't encryption: anyone with the repo can decode it in one command, and the live key would still ship in git."],["Split it into two strings and join them at runtime",0,"The key is still in the code, just harder to read. Anyone with the repo can put it back together."]],
 "scripts/deploy.sh":[["Delete the export: the release job's secret store provides GH_TOKEN",1,""],["Move the token to a .env file and commit that instead",0,"A committed .env file is still the repo. The token would leave with the next push."],["Add a # nosec comment on the line",0,"A comment doesn't change what's in the file. The token would still be pushed."]]};
function editFix(rn,file){const r=seedRepo(rn);if(!r){say("That repository isn't on this laptop yet.");return;}SIM.cwd="~/"+rn;const txt=r.files[file];
  const hits=detect(txt);const lines=txt.split("\n").map((l,i)=>hits.some(h=>h.line===i+1)?`<span class="hl">${esc(hits.filter(h=>h.line===i+1).reduce((s,h)=>s.slice(0,h.col)+censor(h.value)+s.slice(h.col+h.len),l))}</span>`:esc(l)).join("\n");
  const box=openLayer(`<h2>Edit ${esc(file)}</h2>${hits.length?`<div class="editor">${lines}</div><form class="pick" id="ef" style="margin-top:10px"><fieldset><legend>How do you get the secret out of the code?</legend>${EDITS[file].map((o,i)=>`<label><input type="radio" name="e" value="${i}"><span>${esc(o[0])}</span></label>`).join("")}</fieldset></form><div id="eres" role="status"></div>`:`<div class="editor">${esc(txt)}</div><p>No secret left in this file.</p>`}<div class="btns">${hits.length?`<button type="button" class="btn primary" id="eOk">Apply</button>`:""}<button type="button" class="btn" id="eNo">Close</button></div>`,"wide");
  $("#eNo").onclick=closeLayer;if($("#eOk"))$("#eOk").onclick=()=>{const c=box.querySelector("input:checked");const res=$("#eres");if(!c){res.innerHTML=`<div class="res bad">Pick one first.</div>`;return;}const o=EDITS[file][+c.value];
    if(!o[1]){res.innerHTML=`<div class="res bad"><b>Not that one.</b> ${esc(o[2])}</div>`;S.hinted[S.cur]=true;return;}
    r.files[file]=FIXED[file];(r.dirty=r.dirty||new Set()).add(file);SIM.ev.push({t:"fix",file});closeLayer();setTab("term");tprint([[`[lab] You edited ${file}: the secret is gone from the working copy. Stage it again before you commit.\n`,"rng"]]);$("#tin").focus();};}

/* ============================== summary, help ============================== */
function summary(){const done=DRILLS.filter(d=>S.done[d.i]);const keys=[...new Set(done.flatMap(d=>d.docs||[]))],bl=[...new Set(done.flatMap(d=>d.blog||[]))];
  openLayer(`<h2>What you've covered</h2>${DRILLS.every(x=>S.done[x.i])?`<div class="box learn"><b>Every step done</b>You've worked through the full flow: Monitor, Detect, Remediate, Prevent. Ready for the real thing? Start with <a href="${DOC.getting}" target="_blank" rel="noopener">Getting started with ggshield</a>.</div>`:""}
    ${MODS.map((M,m)=>{const ds=modSteps(m).filter(d=>S.done[d.i]);return ds.length?`<h3 style="font-size:15px;margin:14px 0 6px">${m+1}. ${esc(M.n)}</h3>`+ds.map(d=>`<div class="box learn"><b>${esc(d.t)}</b>${d.learn}</div>`).join(""):"";}).join("")||"<p>Nothing yet. Each step you finish adds its summary here.</p>"}
    ${docLinks(keys,bl,"Docs you've used")}<div class="btns"><button type="button" class="btn" id="okB">Close</button></div>`,"wide");$("#okB").onclick=closeLayer;}
function help(){openLayer(`<h2>How this lab works</h2><ul>
  <li><b>It's a safe sandbox.</b> No ggshield runs, there's no network, and every key is fake, generated in your browser. You can't break anything, so experiment.</li>
  <li><b>The order follows how GitGuardian rolls out:</b> set up, then Monitor, Detect, Remediate, Prevent. The steps list is on the left; a module opens when the one before it is done.</li>
  <li><b>The instructions panel</b> on the right has each step's context and task. The first time a step needs a command you haven't used, it shows exactly what to type. Hints are free.</li>
  <li><b>The tabs</b> are your tools: <b>Terminal</b> (a simulated laptop shell), <b>Claude Code</b> (a scripted coding assistant behind ggshield's AI hook), <b>Dashboard</b> (incidents, the provider's token page, service accounts) and <b>Pipeline</b> (CI files). A dot marks the tab a step uses.</li>
  <li><b>ggshield behaves like ggshield 1.57.0:</b> commands, options, help pages (<code>-h</code>) and error messages come from its source. Lines marked <code>[lab]</code> are the simulator explaining something.</li>
  <li><b>Keys:</b> Up and Down recall earlier commands. Ctrl+Enter sends a prompt. Escape closes dialogs.</li>
  <li><b>Module reviews</b> pop up when you finish a module: a few questions on what it covered. They don't affect your progress, and you can retake them from the steps list.</li>
  <li><b>Progress saves in this browser.</b> Save code carries it to another device; Start over wipes it.</li></ul><div class="btns"><button type="button" class="btn primary" id="okB">Got it</button></div>`,"wide");$("#okB").onclick=closeLayer;}

/* ============================== saving ============================== */
const STORE="gg-developer-lab:v1";
function storeGet(){try{const v=localStorage.getItem(STORE);return v?JSON.parse(v):null;}catch(e){return null;}}
function persist(){try{if(!S)return;localStorage.setItem(STORE,JSON.stringify({code:encode(S),seen:[...SEEN]}));}catch(e){}}
function forget(){try{localStorage.removeItem(STORE);}catch(e){}}
const B32="0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function bits(arr){let v=0n;arr.forEach((b,i)=>{if(b)v|=1n<<BigInt(i);});return v;}
function sum8(v){let s=0n;let x=v;while(x>0n){s=(s*31n+(x&255n)+7n)%256n;x>>=8n;}return Number((s+BigInt(N))%256n);}
const LEN=2*N+6+5;
function encode(st){let v=(bits(st.done)<<BigInt(N))|bits(st.hinted);v=(v<<6n)|BigInt(st.cur);v=(v<<5n)|bits(st.mq||[]);v=(1n<<BigInt(LEN+8))|(v<<8n)|BigInt(sum8(v));
  let s="";while(v>0n){s=B32[Number(v&31n)]+s;v>>=5n;}return "DL-"+s.match(/.{1,4}/g).join("-");}
function decode(code){const raw=code.toUpperCase().replace(/^\s*DL/,"").replace(/[^0-9A-Z]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");if(!raw)return null;let v=0n;
  for(const ch of raw){const i=B32.indexOf(ch);if(i<0)return null;v=(v<<5n)|BigInt(i);}let len;if((v>>BigInt(LEN+8))===1n)len=LEN;else if((v>>BigInt(2*N+6+8))===1n)len=2*N+6;else return null;
  const sm=Number(v&255n);v=(v>>8n)&((1n<<BigInt(len))-1n);if(sum8(v)!==sm)return null;
  const st=fresh();if(len===LEN){for(let m=0;m<5;m++)st.mq[m]=!!((v>>BigInt(m))&1n);v>>=5n;}const c=Number(v&63n);v>>=6n;for(let i=0;i<N;i++){st.hinted[i]=!!((v>>BigInt(i))&1n);st.done[i]=!!((v>>BigInt(N+i))&1n);}if(c>=N)return null;st.cur=c;return st;}
function saveCode(){const c=encode(S);openLayer(`<h2>Save code</h2><p class="savecode">${c}</p><p>This browser already remembers your progress. Use the code to continue on another device or browser: open the lab there and choose Load code.</p><p id="cpM" role="status"></p><div class="btns"><button type="button" class="btn primary" id="cpB">Copy code</button><button type="button" class="btn" id="okB">Close</button></div>`);
  $("#okB").onclick=closeLayer;$("#cpB").onclick=()=>{try{navigator.clipboard.writeText(c).then(()=>{$("#cpM").textContent="Copied.";},()=>{$("#cpM").textContent="Copy didn't work here. Select the code and copy it by hand.";});}catch(e){$("#cpM").textContent="Copy didn't work here. Select the code and copy it by hand.";}};}
function loadDlg(){openLayer(`<h2>Load a save code</h2><form id="lf"><label for="ci">Save code</label><br><input class="codein" id="ci" autocomplete="off" spellcheck="false" placeholder="DL-XXXX-XXXX-…" aria-describedby="le"><p id="le" class="err" role="alert"></p><div class="btns"><button type="submit" class="btn primary">Load</button><button type="button" class="btn" id="bB">Cancel</button></div></form>`);
  $("#bB").onclick=closeLayer;$("#lf").onsubmit=ev=>{ev.preventDefault();const st=decode($("#ci").value);if(!st){$("#le").textContent="That code doesn't check out. Check for typos and try again.";return;}
    S=st;rebuild();closeLayer();tprint([["[lab] Progress loaded: finished steps are restored, and the laptop is set up to match.\n","rng"]]);focusWork();};}
function startOver(){openLayer(`<h2>Start over?</h2><p>This forgets the progress saved in this browser and starts again at step 1. Copy your save code first if you might want it back.</p><div class="btns"><button type="button" class="btn" id="soK">Keep going</button><button type="button" class="btn" id="soC">Copy my save code first</button><button type="button" class="btn primary" id="soY">Start over</button></div>`);
  $("#soK").onclick=closeLayer;$("#soC").onclick=saveCode;$("#soY").onclick=()=>{SEEN.clear();forget();$("#tlog").innerHTML="";AL.innerHTML="";AG.banner=false;Object.keys(PSEL).forEach(k=>delete PSEL[k]);PK=null;$("#msglayer").innerHTML="";begin(null);};}
function topnav(){const items=[["Summary",summary],["Save code",saveCode],["Load code",loadDlg],["Help",help],["Start over",startOver]];
  const n=$("#topnav");n.innerHTML=items.map(([t],i)=>`<button type="button" class="btn" data-i="${i}">${t}</button>`).join("");n.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>items[+b.dataset.i][1]());}

/* ============================== start ============================== */
function motd(){tprint([["GitGuardian Developer Lab · simulated developer laptop (dev@lossyinc)\n","key"],["[lab] Nothing here is real: ggshield doesn't run, there's no network, and every key is fake. Type ","rng"],["help","yel"],[" to see what this terminal understands, or follow the instructions on the right.\n\n","rng"]]);}
function begin(st,seen){S=st||fresh();(seen||[]).forEach(k=>SEEN.add(k));
  if(st){rebuild();motd();tprint([["[lab] Welcome back. Your finished steps are restored and the laptop is set up to match.\n","rng"]]);}
  else{newLab();motd();activate(0,true);}
  $("#live").textContent=`Step ${S.cur+1}: ${cur().t}.`;$("#tin").focus();}
addEventListener("scroll",()=>{if(scrollY||scrollX)scrollTo(0,0);});
topnav();
(()=>{const v=storeGet();const st=v&&v.code?decode(v.code):null;begin(st,st?v.seen:null);})();
</script>
</body>
</html>
