#!/usr/bin/env python3
"""Concurrency bench: N identical streaming requests at once. Usage: conc_bench.py BASE MODEL LABEL OUTJSON [levels]"""
import json,sys,time,threading,urllib.request
base,model,label,out=sys.argv[1:5]
levels=[int(v) for v in (sys.argv[5] if len(sys.argv)>5 else "1,2,4,8").split(",")]
GEN=256
PROMPT=("Write a detailed, continuous essay about the history and engineering of railway signalling, "
 "covering semaphore signals, track circuits, interlocking, block systems and modern train control. "
 "Do not stop early; keep writing in plain prose without lists.")
extra={}
if "deepseek" in label: extra={"chat_template_kwargs":{"enable_thinking":False,"thinking":False,"thinking_mode":"chat"}}
elif "qwen" in label or "ornith" in label: extra={"chat_template_kwargs":{"enable_thinking":False}}
def one(res,i,tag):
    body={"model":model,"messages":[{"role":"user","content":PROMPT+" (request %s)"%tag}],"max_tokens":GEN,"temperature":0,"stream":True,"stream_options":{"include_usage":True},**extra}
    req=urllib.request.Request(base+"/chat/completions",data=json.dumps(body).encode(),headers={"Content-Type":"application/json"})
    t0=time.time();tf=None;n=0;pt=None;nchunks=0
    try:
        with urllib.request.urlopen(req,timeout=900) as r:
            for line in r:
                line=line.decode().strip()
                if not line.startswith("data:") or line.endswith("[DONE]"): continue
                d=json.loads(line[5:])
                if d.get("usage"): n=d["usage"].get("completion_tokens",n);pt=d["usage"].get("prompt_tokens")
                for c in d.get("choices",[]):
                    dl=c.get("delta",{})
                    if (dl.get("content") or dl.get("reasoning_content") or dl.get("reasoning")):
                        nchunks+=1
                        if tf is None: tf=time.time()
        te=time.time()
        res[i]={"start":t0,"first":tf,"end":te,"tokens":n or nchunks,"prompt_tokens":pt}
    except Exception as e:
        res[i]={"error":repr(e)[:200],"start":t0,"end":time.time()}
def run(n,tag):
    res=[None]*n;th=[threading.Thread(target=one,args=(res,i,"%s-%d"%(tag,i))) for i in range(n)]
    [t.start() for t in th];[t.join() for t in th];return res
results={"label":label,"model":model,"gen_max_tokens":GEN,"prompt":PROMPT,"levels":{}}
run(1,"warmup")  # excluded from results
for n in levels:
    res=run(n,"L%d"%n);ok=[r for r in res if r and "error" not in r and r.get("first")]
    if not ok: results["levels"][n]={"errors":[r.get("error") for r in res if r]};print(n,"FAILED",res[0]);continue
    wall=max(r["end"] for r in ok)-min(r["start"] for r in ok)
    tot=sum(r["tokens"] for r in ok)
    per=[(r["tokens"]-1)/(r["end"]-r["first"]) for r in ok if r["end"]>r["first"] and r["tokens"]>1]
    d={"n":n,"ok":len(ok),"total_tokens":tot,"wall_s":round(wall,2),"agg_tok_s":round(tot/wall,1),
       "per_req_decode_tok_s_avg":round(sum(per)/len(per),1) if per else None,"max_ttft_s":round(max(r["first"]-r["start"] for r in ok),2),
       "prompt_tokens":ok[0]["prompt_tokens"]}
    results["levels"][n]=d;print(json.dumps(d),flush=True)
json.dump(results,open(out,"w"),indent=1)
