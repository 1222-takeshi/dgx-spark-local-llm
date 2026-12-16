#!/usr/bin/env python3
"""Extract compact per-model metrics from raw bench dirs. Usage: extract_metrics.py OUT.json label=rawdir [label=rawdir ...]"""
import json,sys,os
out=sys.argv[1];res={}
SHARED=["qa","reason","arith","track","gsm8k"]
for arg in sys.argv[2:]:
    label,d=arg.split("=",1);m={}
    p=d+"/quality-summary.json"
    if os.path.exists(p):
        q=json.load(open(p));c=q["categories"]
        m["quality"]={"overallPct":q.get("overallPct"),"passed":sum(v["passed"] for v in c.values()),"scored":sum(v["scored"] for v in c.values()),
          "total":sum(v["total"] for v in c.values()),"hitMaxTokens":sum(v["hitMaxTokens"] for v in c.values()),"errors":sum(v["errors"] for v in c.values()),
          "shared15_passed":sum(c[k]["passed"] for k in SHARED if k in c),"shared15_scored":sum(c[k]["scored"] for k in SHARED if k in c),
          "categories":{k:[v["passed"],v["scored"],v["hitMaxTokens"]] for k,v in c.items()}}
    p=d+"/sparkdash.jsonl"
    if os.path.exists(p):
        for l in open(p):
            r=json.loads(l)
            if r["category"] in("decode","prefill") and not r.get("error"):
                n=r["completionTokens"];ttft=r["ttftMs"]/1000;last=r["lastTokenMs"]/1000
                e={"prompt_tokens":r["promptTokens"],"completion_tokens":n,"ttft_s":round(ttft,3)}
                if r["category"]=="decode" and n>1 and last>ttft: e["client_tok_s"]=round((n-1)/(last-ttft),2)
                if r["category"]=="prefill": e["client_tok_s"]=round(r["promptTokens"]/ttft,1)
                t=r.get("timings")
                if t: e["server_tok_s"]=round(t["predicted_per_second"] if r["category"]=="decode" else t["prompt_per_second"],2)
                m[r["category"]]=e
    p=d+"/aab-status.jsonl"
    if os.path.exists(p):
        cs=[json.loads(l) for l in open(p)]
        m["autonomy"]={"passed":sum(1 for c in cs if c["status"]=="pass"),"cases":len(cs),
          "detail":[{"case":c["case"],"status":c["status"],"adapter":c.get("adapter"),"tests":"%s/%s"%(c["grade"]["counts"]["pass"],c["grade"]["counts"]["total"]) if c.get("grade") and c["grade"].get("counts") else None,"wall_s":round(c["wall_seconds"])} for c in cs]}
    p=d+"/tool-eval.json"
    if os.path.exists(p):
        t=json.load(open(p));s=t["scores"]
        m["tool_eval"]={"final_score":t["final_score"],"points":"%s/%s"%(s["total_points"],s["max_points"]),"deployability":t.get("deployability"),"responsiveness":t.get("responsiveness"),
          "statuses":[x["status"] for x in s["scenario_results"]]}
    p=os.path.join(os.path.dirname(os.path.abspath(out)),"conc_%s.json"%label)
    for cand in (d+"/../../conc_%s.json"%label,):
        pass
    res[label]=m
json.dump(res,open(out,"w"),indent=1,ensure_ascii=False)
print(json.dumps(res,ensure_ascii=False)[:3000])

