const fs=require("fs"),vm=require("vm");
const code=fs.readFileSync("../src/p3a_clickdata.js","utf8")+"\n"+fs.readFileSync("../src/p3b_click.js","utf8")+"\nthis.R={clickParse,clickFormat,ClickErr,ClickExit,CLICK_CALLBACKS};";
const box={};vm.createContext(box);vm.runInContext(code,box);const {clickParse,clickFormat}=box.R;
delete box.R.CLICK_CALLBACKS["secret scan path:paths"]; // render_help.py has no ggshield callbacks
const env={fs:p=>{try{return fs.statSync(p).isDirectory()?"dir":"file";}catch(e){return null;}},getenv:k=>undefined,read:()=>""};
function shlex(s){const o=[];let cur="",q=null,any=false;for(const c of s){if(q){if(c===q)q=null;else cur+=c;continue;}if(c==="'"||c==='"'){q=c;any=true;continue;}if(/\s/.test(c)){if(cur||any)o.push(cur);cur="";any=false;continue;}cur+=c;}if(cur||any)o.push(cur);return o;}
let pass=0,fail=0;
for(const file of process.argv.slice(2)){const E=JSON.parse(fs.readFileSync(file)).errors;
  for(const [k,[out,codeExp]] of Object.entries(E)){let r;try{clickParse(shlex(k),env);r={code:0,text:""};}catch(e){if(!(e instanceof box.R.ClickErr)&&!(e instanceof box.R.ClickExit))throw e;r=clickFormat(e);}
    if(r.text===out&&r.code===codeExp)pass++;else{fail++;if(fail<=15)console.log("FAIL",JSON.stringify(k),"\n--exp",codeExp,JSON.stringify(out.slice(-300)),"\n--got",r.code,JSON.stringify(r.text.slice(-300)));}}}
console.log("pass",pass,"fail",fail);
