import sys, json
from playwright.sync_api import sync_playwright

import os
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + os.path.join(HERE, "lab.html")
os.makedirs(os.path.join(HERE, "shots"), exist_ok=True)
errs = []
CLEAN = "The Stripe webhook test keeps failing. Can you check the call?"

def run(width=1400, height=900, shots=True):
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": width, "height": height})
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_" not in m.text else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(400)
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
        if shots: pg.screenshot(path="" + HERE + "/shots/lab_0.png")

        def term(cmd, wait=120):
            pg.evaluate("setTab('term')")
            pg.fill("#tin", cmd); pg.press("#tin", "Enter"); pg.wait_for_timeout(wait)
            if pg.query_selector("#auY"): pg.click("#auY"); pg.wait_for_timeout(150)
        def done(i): return pg.evaluate(f"S.done[{i}]")
        def check_answer(i):
            a = pg.evaluate(f"DRILLS[{i}].check?DRILLS[{i}].check.a:null")
            if a is None: return
            pg.wait_for_timeout(450)
            if not pg.query_selector("#msglayer [data-c]"): pg.click("#qB", timeout=3000); pg.wait_for_timeout(150)
            if shots and i==14: pg.screenshot(path="" + HERE + "/shots/lab_quiz.png")
            wrong = (a+1) % 3
            pg.click(f"#msglayer [data-c='{wrong}']"); pg.wait_for_timeout(100)
            pg.click(f"#msglayer [data-c='{a}']", timeout=3000); pg.wait_for_timeout(150)
            if shots and i==13: pg.screenshot(path="" + HERE + "/shots/lab_quiz2.png")
            pg.click("#qDone"); pg.wait_for_timeout(200)
        def review(shoot=False):
            pg.wait_for_timeout(800)
            if not pg.query_selector("#msglayer [data-q]"): return False
            k=0
            while pg.query_selector("#msglayer [data-q]") and k<8:
                a = pg.evaluate("MQUIZ[RV.m][RV.i].a")
                if k==0: pg.click(f"#msglayer [data-q='{(a+1)%3}']"); pg.wait_for_timeout(80)
                pg.click(f"#msglayer [data-q='{a}']"); pg.wait_for_timeout(80)
                if shoot and k==0: pg.screenshot(path="" + HERE + "/shots/lab_review.png")
                pg.click("#rvNext"); pg.wait_for_timeout(150); k+=1
            if shoot: pg.screenshot(path="" + HERE + "/shots/lab_review_end.png")
            pg.click("#rvOk"); pg.wait_for_timeout(200)
            return True
        reviews=[]
        def go(i):
            pg.evaluate("$('#msglayer').innerHTML=''"); pg.evaluate(f"activate({i})"); pg.wait_for_timeout(120)
        def agent(text=None):
            pg.evaluate("setTab('agent')")
            if text is not None: pg.fill("#ain", text)
            pg.click("#aform button[type=submit]"); pg.wait_for_timeout(1300)
        def dclick(sel, wait=120): pg.click("#dash " + sel); pg.wait_for_timeout(wait)
        def pipe(choices):
            for bi, oi in enumerate(choices): pg.check(f"#pipe input[name='b{bi}'][value='{oi}']")
            pg.click("#bRun"); pg.wait_for_timeout(200)
        def edit():
            pg.click("#uiB"); pg.wait_for_timeout(150); pg.check("#msglayer input[name='e'][value='0']"); pg.click("#eOk"); pg.wait_for_timeout(150)

        n = pg.evaluate("DRILLS.length"); res = {}
        try:
            for i in range(n):
                go(i); d = pg.evaluate(f"({{t:DRILLS[{i}].t,hint:DRILLS[{i}].hint,tab:DRILLS[{i}].tab||'term',quiz:!!DRILLS[{i}].quiz,ui:!!DRILLS[{i}].ui}})")
                t = d["t"]
                if t == "Open the incident sent to you":
                    dclick("[data-inc='1004']"); shots and pg.screenshot(path="" + HERE + "/shots/lab_dash.png")
                elif t == "Tell the dashboard it's a test value":
                    dclick("[data-p='list']"); dclick("[data-inc='1007']"); pg.check("#dash input[value=test]"); pg.fill("#fbN", "Test fixture value"); dclick("#fbF button[type=submit]")
                elif t == "Confirm the incident is real":
                    dclick("[data-p='list']"); dclick("[data-inc='1004']"); pg.check("#dash input[value=real]"); pg.fill("#fbN", "Imagery sync job"); dclick("#fbF button[type=submit]")
                elif t == "Revoke first":
                    dclick("[data-p='gh']"); dclick("#rvB"); dclick("[data-inc='1004']"); dclick("#vB")
                elif t == "Rotate, then resolve":
                    dclick("#rsB"); dclick("[data-p='gh']"); dclick("#gnB"); dclick("#stB"); dclick("[data-inc='1004']")
                    pg.fill("#rsN", "Revoked, rotated into CI secrets"); dclick("#rsB"); shots and pg.screenshot(path="" + HERE + "/shots/lab_resolve.png")
                elif t == "A token for CI":
                    pg.evaluate("setTab('dash')"); pg.check("#dash input[value=scan]"); dclick("#saMake"); dclick("#saStore")
                elif d["tab"] == "pipe":
                    pg.evaluate("setTab('pipe')")
                    pipe({"gha": [1, 0, 0], "gitlab": [0, 0, 0], "soft": [0]}[pg.evaluate(f"DRILLS[{i}].ci")])
                    if t.startswith("Scan pull") and shots: pg.screenshot(path="" + HERE + "/shots/lab_pipe.png")
                elif t == "A key in the prompt":
                    agent(); shots and pg.screenshot(path="" + HERE + "/shots/lab_agent.png"); agent(CLEAN)
                elif t == "When the hook can't scan":
                    for h in d["hint"][:3]: term(h, 300)
                    agent()
                elif d["tab"] == "agent":
                    agent()
                elif d["quiz"]:
                    pass
                else:
                    for h in d["hint"]:
                        if h.startswith("(button)"): edit(); continue
                        term(h, 250)
                    if t == "Get stopped by the hook" and shots: pg.screenshot(path="" + HERE + "/shots/lab_commit.png")
                check_answer(i)
                res[i] = done(i)
                if pg.evaluate(f"modDone(DRILLS[{i}].m)") and i==pg.evaluate(f"modSteps(DRILLS[{i}].m).slice(-1)[0].i"):
                    reviews.append(review(shots and i==6))
                if not res[i]: print("FAIL", i, t)
        except Exception as e:
            print("EXC", e); pg.screenshot(path="" + HERE + "/shots/lab_err.png")
        pg.wait_for_timeout(700)
        ok = sum(1 for v in res.values() if v)
        print(f"{width}x{height}: {ok}/{n}", "reviews", reviews, pg.evaluate("S.mq"))
        # summary modal pops at the end
        print("summary open:", bool(pg.query_selector("#msglayer h2")))
        if shots: pg.screenshot(path="" + HERE + "/shots/lab_end.png")
        # save code round trip
        code = pg.evaluate("encode(S)"); back = pg.evaluate(f"JSON.stringify(decode('{code}').done)==JSON.stringify(S.done)")
        print("save code", code, back)
        pg.evaluate("$('#msglayer').innerHTML=''"); pg.reload(); pg.wait_for_timeout(500)
        print("persist after reload:", pg.evaluate("S.done.filter(Boolean).length"))
        # page doesn't scroll
        print("scroll:", pg.evaluate("[document.documentElement.scrollHeight, innerHeight]"))
        b.close()

run()
run(1100, 800, False)
run(800, 900, False)
print("errors:", errs[:10])
