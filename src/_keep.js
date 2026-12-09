const BLOG={
 precommit:["Setting up a pre-commit git hook with ggshield","https://blog.gitguardian.com/setting-up-a-pre-commit-git-hook-with-gitguardian-shield-to-scan-for-secrets/"],
 guardrails:["Local guardrails for secrets security in the age of AI coding assistants","https://blog.gitguardian.com/local-guardrails-for-secrets-security"],
 sprawl:["The State of Secrets Sprawl 2026","https://blog.gitguardian.com/the-state-of-secrets-sprawl-2026/"],
 aifast:["When we use AI to ship fast, secrets spread fast","https://blog.gitguardian.com/ai-secrets-spread-fast/"],
 endpoint:["Extending our mission with Developer Endpoint Protection","https://blog.gitguardian.com/extending-our-mission-with-developer-endpoint-protection"],
 caught:["Get caught up with ggshield","https://blog.gitguardian.com/get-caught-up-with-ggshield"],
 zines:["Security zines: ggshield","https://blog.gitguardian.com/security-zines-3-ggshield"],
 cilogs:["Detect secrets in GitLab CI logs","https://blog.gitguardian.com/detect-secrets-in-gitlab-ci-logs"],
 skills:["Introducing GitGuardian Agent Skills","https://blog.gitguardian.com/introducing-gitguardian-agent-skills"],
 circle:["Automating security testing in your CI pipelines","https://blog.gitguardian.com/automating-security-testing-in-your-ci-pipelines-with-gitguardian-and-circleci/"]};
const DOCN={ref:"ggshield command reference",install:"ggshield install",login:"ggshield auth login",setup:"ggshield machine setup",ai:"Secret scanning for AI coding tools",scan:"ggshield secret scan",
 precommit:"Git hooks: pre-commit",prepush:"Git hooks: pre-push",prereceive:"Git hooks: pre-receive",ignore:"ggshield secret ignore",path:"ggshield secret scan path",ci:"ggshield secret scan ci",gha:"CI/CD: GitHub Actions",gitlab:"CI/CD: GitLab pipelines",
 remed:"Custom remediation messages",status:"ggshield api-status",quota:"ggshield quota",repo:"ggshield secret scan repo",doctor:"ggshield machine doctor",cicdOverview:"Integrations overview",getting:"Getting started with ggshield"};
/* field notes: real rollouts, anonymized */
const FIELD={
 pilot:"A trading platform piloted ggshield on 5 Mac and 5 Windows laptops before pushing it by MDM (Jamf for the Macs, Intune for Windows). IT's first question was whether they could authenticate everyone from the admin side with one token. The CSM said no: a single shared service-account token loses track of who did what, and stays a risk when someone leaves. Each developer signs in; the first commit after the hook lands prompts anyone who hasn't.",
 sso:"A consulting firm set one goal for its developer training: get as many people as possible to install ggshield, sign in through SSO, and set up the pre-commit hook.",
 envvar:"A pharma team's uploads kept failing with authentication errors. A GITGUARDIAN_API_KEY environment variable with a typo in it was overriding the good token in the keyring. Unsetting the variable fixed it.",
 noadmin:"A manufacturer pushing ggshield to about 50 PCs through a packaging tool saw sign-in fail on machines without admin rights. The CSM's first step: run ggshield auth login straight from a terminal, to tell a ggshield problem from a script problem.",
 bedrock:"A luxury brand's digital team runs Claude through its own cloud cluster, and asked for AI hooks before rolling the assistant out widely.",
 win:"A telecom's developers saw Cursor's prompt hook block secrets on Linux but not on Windows. Support traced it to how Cursor on Windows passed input to hooks, and ggshield 1.55.0 shipped a workaround. Keep ggshield current, and test the hooks on every OS you support.",
 copilot:"The same team found the Copilot CLI blocked a secret that Copilot Chat in VS Code let through. An organization policy had turned off preview Copilot features, which disables chat hooks in VS Code, so ggshield was never called. The CLI doesn't read that policy.",
 agentlog:"In an endpoint demo for an HR-software customer, a coding agent fetched an AWS secret from a secrets manager and wrote it, in plain text, to a log file on the laptop.",
 town:"A luxury retailer's digital team ran a live install during its monthly engineering town hall. In a month, ggshield users went from 15 to 35 of about 60 developers, and pre-commit scans were on track to grow fivefold.",
 groups:"A software company rolled GitGuardian out to more than 340 engineers in 30-plus product groups, with one enablement session per group covering the manual pre-commit install, then planned an IT-managed rollout to every machine.",
 mdm96:"An HR-software company reached 96% pre-commit coverage across developer laptops by pushing the hooks through MDM.",
 override:"A content-platform company pushed pre-commit and pre-push hooks to most developers by MDM, then found repos where the developers' own local git hooks took precedence over the global ggshield hook.",
 ignore:"A CSM's cautionary tale: an automotive company let every developer mark findings as false positives. One marked a real secret, and they were breached a week and a half later. In the dashboard, the ignore permission defaults to managers.",
 bypass:"From a 600-developer rollout: developers can bypass the hook for a false positive, knowing the GitGuardian dashboard still catches the secret once it's pushed.",
 prereceive:"At a biotech, a different scanner handled server-side push protection with no way to override it. ggshield's pre-receive hook has a documented one: git push -o breakglass.",
 jenkins:"Asked about ggshield in Jenkins, a GitGuardian engineer confirmed service accounts are the right fit for centralized CI, but not for pre-commit hooks, where you lose per-developer tracking and token rotation gets hard.",
 template:"The luxury retailer also pushed a GitLab CI template with ggshield to the whole organization, non-blocking at first.",
 invalid:"A financial-services team's GitLab pipelines were blocked by secrets they had already ignored as invalid. GitGuardian shipped ggshield 1.45.0 as an emergency release, and the fix on their side was one line: update the ggshield version in CI.",
 nonblock:"A healthcare company's security engineer turned on PR checks in non-blocking mode first. Nobody complained, and they held off on blocking until developers were on the platform.",
 exclude:"A beverage company's Azure pipeline kept flagging files deep under build folders. The fix was the exclude pattern: **/node_modules/** had to become **/node_modules/**/* to cover every subdirectory.",
 endpoint:"An HR-software company already had ggshield on its laptops, so the pilot for endpoint protection was one idempotent command, ggshield machine setup, run before the broader rollout."};

/* repositories on the simulated laptop */
function seedRepo(name){if(SIM.repos[name])return SIM.repos[name];
  if(name==="nonkprougrer-android")return mkRepo(name,{files:{"app/build.gradle":"android {\n    namespace 'com.lossy.nonkprougrer'\n}\n",".env":`DATABASE_URL=postgresql://feed_svc:${KEYS.pgpw}@db-prod.lossy.internal:5432/feed\nFEATURE_FLAGS=beta_onboarding\n`,"README.md":"# Nonkprougrer for Android\n"}});
  if(name==="skoupmouz-repayments"){const r=mkRepo(name,{files:{"README.md":"# Skoupmouz repayments\n","config/payments.py":`import os\n\nSTRIPE_API_VERSION = "2026-10-01"\nSTRIPE_SECRET_KEY = "${KEYS.stripe}"\nCURRENCY = "USD"\n`,"tests/fixtures/webhook_test.py":`# signs fake webhook payloads in unit tests\nWEBHOOK_TEST_TOKEN = "${KEYS.fixture}"\n`}});r.dirty=new Set(["config/payments.py"]);return r;}
  if(name==="biozhe-ios"){const r=mkRepo(name,{hooksPath:".husky",hookFiles:{".husky/pre-commit":"#!/bin/sh\nnpx lint-staged\n"},files:{"package.json":'{\n  "name": "biozhe-ios-tools",\n  "scripts": { "prepare": "husky" }\n}\n',"Biozhe/Config/Notify.swift":`let releaseChannel = "#biozhe-releases"\nlet slackToken = "${KEYS.slack}"\n`}});r.dirty=new Set(["Biozhe/Config/Notify.swift"]);return r;}
  if(name==="steatzhoob-broker-api"){const r=mkRepo(name,{files:{"scripts/deploy.sh":`#!/bin/sh\nexport GH_TOKEN="${KEYS.ghp}"\ngh release create "$1"\n`,"README.md":"# Steatzhoob broker API\n"},history:[{msg:"Initial commit",files:{"README.md":"# Steatzhoob broker API\n"}}]});
    r.commits.push({sha:rnd(40,CH.HEX),msg:"deploy script for releases",author:"Jonah Quispe",email:"jonah.quispe@lossy.example",date:"Wed Dec 2 18:04:12 2026 -0600",files:{"scripts/deploy.sh":r.files["scripts/deploy.sh"]},bypass:true});return r;}
  if(name==="kiponly-platform"){const r=mkRepo(name,{host:ORG.gitlab,remotePR:true,files:{"tests/fixtures/sample_client.py":`# canned values for the client tests\nSAMPLE_API_TOKEN = "${KEYS.hex}"\n`,"README.md":"# Kiponly platform\n"},history:[{msg:"Initial import",files:{"README.md":"# Kiponly platform\n"}}]});
    r.commits.push({sha:rnd(40,CH.HEX),msg:"add client test fixtures",author:"You",email:"you@lossy.example",date:"Thu Dec 3 21:49:00 2026 -0600",files:{"tests/fixtures/sample_client.py":r.files["tests/fixtures/sample_client.py"]}});return r;}
  if(name==="meftqueagbul-tile-server"){const files={"README.md":"# Meftqueagbul tile server\n","src/server.py":"import os\nfrom tiles import serve\n\nserve(port=int(os.environ.get('PORT', 8080)))\n",
      "deploy/values.yaml":`replicaCount: 2\nenv:\n  OPENAI_API_KEY: "${KEYS.openai}"\n`,"node_modules/leaflet-heat/test/fixtures/creds.js":`// vendored test data\nmodule.exports = { accessKeyId: "${KEYS.aws}" };\n`,"node_modules/leaflet-heat/index.js":"module.exports = require('./heat');\n"};
    return mkRepo(name,{files,history:[{msg:"Initial commit",files:{"README.md":files["README.md"]}},{msg:"wire up imagery sync",author:"You",email:"you@lossy.example",date:"Mon Mar 9 08:15:40 2026 -0500",files:{"scripts/sync.sh":`#!/bin/sh\ncurl -H "Authorization: token ${KEYS.ghpOld}" https://api.github.example/repos/lossy/imagery\n`}},{msg:"remove token from sync script",author:"You",email:"you@lossy.example",date:"Mon Mar 9 09:02:11 2026 -0500",files:{"scripts/sync.sh":"#!/bin/sh\ncurl -H \"Authorization: token $GH_TOKEN\" https://api.github.example/repos/lossy/imagery\n"}},{msg:"tile cache tuning",files:{"src/server.py":files["src/server.py"]}}]});}
  return null;}
const evSince=(d,t,f)=>SIM.ev.slice(d.ev0||0).some(e=>e.t===t&&(!f||f(e)));
const atRepo=n=>{seedRepo(n);SIM.cwd="~/"+n;};

/* fixed versions of files, for the editor */
const FIXED={
 "config/payments.py":`import os\n\nSTRIPE_API_VERSION = "2026-10-01"\nSTRIPE_SECRET_KEY = os.environ["STRIPE_SECRET_KEY"]\nCURRENCY = "USD"\n`,
 "scripts/deploy.sh":`#!/bin/sh\n# GH_TOKEN comes from the release job's secret store\ngh release create "$1"\n`};
