// Regression tests for the 2026-12-16 bench tools. Synthetic input only; no server or network.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const tool=(name)=>fileURLToPath(new URL('../../results/2026-12-16/tools/'+name,import.meta.url));
const python=(args)=>{
 const r=spawnSync('python3',args,{encoding:'utf8',timeout:15000});
 assert.equal(r.status,0,r.stderr);
 return r.stdout;
};
const conc=(label,aggregate)=>JSON.stringify({label,model:'m',gen_max_tokens:256,prompt:'p',levels:{'1':{n:1,ok:1,agg_tok_s:aggregate}}});

test('extract_metrics merges concurrency files under the metrics keys',(t)=>{
 const root=mkdtempSync(join(tmpdir(),'extract-metrics-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const out=join(root,'out','metrics.json');
 mkdirSync(join(root,'out'));
 const labels=['ds1','ds2','qwen4','qwen38flash','ornith'];
 const dirs=labels.map((l)=>{const d=join(root,'raw','run',l);mkdirSync(d,{recursive:true});return l+'='+d;});
 // Next to the output file.
 writeFileSync(join(root,'out','conc_deepseek-1bit.json'),conc('deepseek-1bit',8));
 writeFileSync(join(root,'out','conc_qwen4.json'),conc('qwen4',27));
 // Two levels above the raw directory.
 writeFileSync(join(root,'raw','conc_deepseek-2bit.json'),conc('deepseek-2bit',2.5));
 writeFileSync(join(root,'raw','conc_qwen38flash.json'),conc('qwen38flash',34));
 python([tool('extract_metrics.py'),out,...dirs]);
 const m=JSON.parse(readFileSync(out,'utf8'));
 for(const [key,aggregate] of [['ds1',8],['ds2',2.5],['qwen4',27],['qwen38flash',34]]){
  assert.deepEqual(m[key].concurrency,{gen_max_tokens:256,levels:{'1':{n:1,ok:1,agg_tok_s:aggregate}}},key);
 }
 assert.equal('concurrency' in m.ornith,false);
});

// Runs conc_bench.py with urlopen replaced, and returns the request bodies.
const STUB=`
import io,json,runpy,sys,urllib.request
bodies=[]
def fake(req,timeout=None):
    bodies.append(json.loads(req.data))
    return io.BytesIO(b'data: {"choices":[{"delta":{"content":"a"}}]}\\ndata: [DONE]\\n')
urllib.request.urlopen=fake
script,label,out=sys.argv[1:4]
sys.argv=[script,"http://stub.invalid/v1","m",label,out,"1"]
sys.stdout=io.StringIO()
runpy.run_path(script)
sys.__stdout__.write(json.dumps(bodies))
`;

test('conc_bench disables thinking for every benchmarked model label',(t)=>{
 const root=mkdtempSync(join(tmpdir(),'conc-bench-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const expected={
  ornith:{enable_thinking:false},
  qwen4:{enable_thinking:false},
  'deepseek-1bit':{enable_thinking:false,thinking:false,thinking_mode:'chat'},
 };
 for(const [label,kwargs] of Object.entries(expected)){
  const bodies=JSON.parse(python(['-c',STUB,tool('conc_bench.py'),label,join(root,label+'.json')]));
  assert.ok(bodies.length>0);
  for(const body of bodies)assert.deepEqual(body.chat_template_kwargs,kwargs,label);
 }
});
