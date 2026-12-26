import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,appendFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run as runAxes} from './runner.mjs';
import {suites} from './problems.mjs';
import {extractJSON,verify,grade,validateProblems,metadata,summarize,comparisonKey,comparisonTable,hash} from './grading.mjs';
import {mock,endpoint,claudeArgs,askOpenAI,submittedSettings} from './backends.mjs';
test('all original gold controls and mock modes',()=>{
 assert.ok(validateProblems());
 for(const ps of Object.values(suites))for(const p of ps){assert.equal(grade(p,mock(p,'perfect')).status,'pass');assert.equal(grade(p,mock(p,'partial')).status,'wrong');assert.equal(grade(p,mock(p,'malformed')).status,'parse_error');}
});
test('extract last top-level JSON, strings, arrays and thinking',()=>{
 assert.deepEqual(extractJSON('<think>{"fake":1}</think>```json\n'+JSON.stringify({a:[{x:'} [ "'}]})+'\n```'),{a:[{x:'} [ "'}]});
 assert.deepEqual(extractJSON('{"draft":1} final: [{"b":2}]'),[{b:2}]);
 assert.deepEqual(extractJSON('text '+JSON.stringify({nested:{x:'braces } and "quotes"'}})),{nested:{x:'braces } and "quotes"'}});
 assert.throws(()=>extractJSON('<think>{"hidden":1}'));
 assert.throws(()=>extractJSON('no JSON'));
});
test('JSON incomplete outer containers and string-aware thinking tags',()=>{
 assert.throws(()=>extractJSON('{"draft":{"x":5,"y":6}'));
 assert.deepEqual(extractJSON('{"x":5,"y":6} {"draft":{"x":0'),{x:5,y:6});
 const answer={text:'<think>keep this</think>',escaped:'a"<think>also keep</think>'};
 assert.deepEqual(extractJSON('<think>ignore " quotes { [</think>'+JSON.stringify(answer)),answer);
 assert.throws(()=>extractJSON('[{"x":1}'));
 assert.deepEqual(extractJSON('{"x":1} {"draft":[}'),{x:1});
 assert.throws(()=>extractJSON('{"draft":[{"x":1}]'));
 assert.deepEqual(extractJSON('{"x":1} <think>unfinished'),{x:1});
});
test('strict schemas, normalization, exact numeric values',()=>{
 const p={axis:'reasoning_math',schema:{end:'string'},gold:{end:'12:05'}};assert.ok(verify(p,{end:' １２:０５ '}).ok);
 assert.throws(()=>verify(p,{end:'12:05',extra:1}));
 const n={axis:'reasoning_math',schema:{x:'number'},gold:{x:5}};
 assert.throws(()=>verify(n,{x:'5'}));assert.equal(verify(n,{x:5.000001}).ok,false);
});
const finding=(location,category)=>({location,category,reason:'explanation'});
test('review acceptable attribution, maximum one-to-one matching and duplicates',()=>{
 const p={axis:'doc_review',gold:{issues:[
  {acceptLocations:['S1','S2'],acceptCategories:['numeric','contradiction']},
  {acceptLocations:['S2','S3'],acceptCategories:['boundary','omission']}]}};
 for(const l of ['S1','S2'])for(const c of ['numeric','contradiction'])assert.equal(verify(p,{issues:[finding(l,c)]}).tp,1);
 for(const c of ['boundary','omission'])assert.equal(verify(p,{issues:[finding('S3',c)]}).tp,1);
 const issues=[finding('S1','numeric'),finding('S3','boundary')];
 assert.equal(verify(p,{issues}).f1,1);
 const duplicate=verify(p,{issues:[...issues,issues[0]]});assert.equal(duplicate.tp,2);assert.equal(duplicate.fp,1);
 assert.equal(verify(p,{issues:[finding('UNKNOWN','numeric')]}).tp,0);
 assert.equal(verify(p,{issues:[finding(' Ｓ２ ','numeric')]}).tp,1);
 assert.throws(()=>verify(p,{issues:[{...issues[0],reason:''}]}));
 const overlap={axis:'doc_review',gold:{issues:[{acceptLocations:['S1','S2'],acceptCategories:['numeric']},{acceptLocations:['S1'],acceptCategories:['numeric']}]}};
 assert.equal(verify(overlap,{issues:[finding('S1','numeric'),finding('S1','numeric')]}).fp,1);
 for(const list of [[finding('S1','numeric'),finding('S2','numeric')],[finding('S2','numeric'),finding('S1','numeric')]])assert.equal(verify(overlap,{issues:list}).tp,2);
 assert.equal(verify({axis:'doc_review',gold:{issues:[]}},{issues:[]}).f1,1);
});
test('every enumerated gold attribution is accepted',()=>{
 for(const p of suites.doc_review)for(let index=0;index<p.gold.issues.length;index++){
  const issue=p.gold.issues[index];
  for(const location of issue.acceptLocations)for(const category of issue.acceptCategories){
   const answer={issues:p.gold.issues.map(({location,category,reason})=>({location,category,reason}))};
   answer.issues[index]={location,category,reason:'cross-section explanation'};
   assert.equal(verify(p,answer).ok,true,`${p.id} ${location}/${category}`);
  }
 }
});
test('error classes do not become wrong answers',()=>{
 const p=suites.reasoning_math[0];
 for(const [response,status] of [[{error:'offline'},'transport_error'],[{reply:'{}',finish:'length'},'truncated'],[{reply:'broken'},'parse_error'],[{reply:'{}'},'schema_error']])assert.equal(grade(p,response).status,status);
});
test('latest retry only; missing/error gold remains recall denominator',()=>{
 const m=metadata('doc_review',{}),p=suites.doc_review[0];
 const rows=[{id:p.id,...grade(p,{reply:'bad'})},{id:p.id,...grade(p,mock(p,'perfect'))}];
 const s=summarize(m,rows);assert.equal(s.completed,1);assert.equal(s.graded,1);assert.deepEqual(s.errors,{});assert.equal(s.tp,1);assert.equal(s.fn,s.goldIssues-1);assert.equal(s.missing,15);
});
const complete=(axis,label='spark-2node-deepseek',backend='openai')=>{
 const meta={...metadata(axis,{systemHash:'system',promptVersion:2,promptHash:'prompt-'+axis,graderVersion:2,requested:{maxTokens:4096},submitted:submittedSettings(backend),effective:{route:backend}}),label,model:'model',backend};
 return {...summarize(meta,suites[axis].map(p=>({id:p.id,...grade(p,mock(p,'perfect'))})))};
};
test('comparison combines axes and routes by requested conditions',()=>{
 const pair=[complete('reasoning_math'),complete('doc_review')];
 const cli=pair.map(s=>({...s,label:'claude-sonnet',backend:'claude',conditions:{...s.conditions,submitted:submittedSettings('claude'),effective:{route:'claude-cli'}}}));
 const oneNode=pair.map(s=>({...s,label:'spark-1node-deepseek'}));
 const table=comparisonTable([...pair,...cli,...oneNode]);
 assert.equal((table.match(/Group /g)||[]).length,2);assert.ok(table.includes('24/24'));assert.ok(table.includes('16/16'));assert.ok(table.includes('CLI default'));
 assert.ok(table.includes('spark-1node-deepseek'));assert.ok(table.includes('spark-2node-deepseek'));assert.ok(table.includes('claude-sonnet'));
 assert.notEqual(comparisonKey(pair[0]),comparisonKey(cli[0]));
 assert.equal(comparisonKey(pair[0]),comparisonKey(oneNode[0]));
 assert.ok(table.includes('reasoning_math v1.1.3: 24 problems; doc_review v1.1.3: 16 problems'));
 assert.ok(table.includes('| claude-cli | CLI default (output limit 4096 via env) |'));
 assert.ok(table.includes('temperature=0, top_p=1, seed=1234, max_tokens=4096, thinking=off'));
 assert.ok(!table.includes('[{'));
 for(const change of [{axisVersion:'2'},{problemCount:23,graded:23,passed:23},{problemHash:'other'},{conditions:{...pair[0].conditions,promptHash:'other'}},]) {
  const different=pair.map((s,i)=>({...s,label:'different',...(i===0?change:{})}));
  assert.equal((comparisonTable([...pair,...different]).match(/Group /g)||[]).length,2);
 }
 for(const change of [{graderVersion:3},{requested:{maxTokens:8192}}]){
  const different=pair.map(s=>({...s,label:'different',conditions:{...s.conditions,...change}}));
  assert.equal((comparisonTable([...pair,...different]).match(/Group /g)||[]).length,2);
 }
 assert.equal(hash({a:1,b:2}),hash({b:2,a:1}));assert.notEqual(hash('a  b'),hash('a b'));
});
test('submitted thinking and sampling settings separate comparison groups',()=>{
 const pair=[complete('reasoning_math'),complete('doc_review')];
 const groups=table=>(table.match(/Group /g)||[]).length;
 const relabel=(label,change)=>pair.map(s=>({...s,label,conditions:{...s.conditions,submitted:{...s.conditions.submitted,...change}}}));
 for(const change of [{temperature:0.7},{top_p:0.9},{seed:1},{max_tokens:8192},{chat_template_kwargs:{enable_thinking:true}}]){
  assert.equal(groups(comparisonTable([...pair,...relabel('other',change)])),2,JSON.stringify(change));
  // 同じラベルの別設定は重複扱いにせず、軸をまたいで混ぜない。
  const same=comparisonTable([...pair,...relabel(pair[0].label,change)]);
  assert.equal(groups(same),2);assert.equal((same.match(/^\| spark-2node-deepseek \|/gm)||[]).length,2);assert.ok(!same.includes('duplicate summary'));
  const mixed=comparisonTable([pair[0],relabel(pair[0].label,change)[1]]);
  assert.equal(groups(mixed),0);assert.ok(mixed.includes('inconsistent requested settings'));
 }
 assert.equal(groups(comparisonTable([...pair,...relabel('other',{route:'other-route'})])),1);
 assert.throws(()=>comparisonTable([pair[0],{...pair[1],conditions:{...pair[1].conditions,submitted:undefined}}]));
});
test('unmatched double quote in prose before JSON does not cause parse_error',()=>{
 assert.deepEqual(extractJSON('The 6" limit applies. {"a":1}'),{a:1});
 assert.deepEqual(extractJSON('The 6" limit\n```json\n[{"a":"b"}]\n```'),[{a:'b'}]);
 assert.deepEqual(extractJSON('6" rule <think>draft {</think> {"a":2}'),{a:2});
 assert.deepEqual(extractJSON('6" {"t":"[1]"}'),{t:'[1]'});
 assert.deepEqual(extractJSON('Start with "{" then {"a":1}'),{a:1});
 assert.deepEqual(extractJSON('{"a":1} not "[2]"'),{a:1});
 assert.deepEqual(extractJSON('{"draft":[1]} final: [1]'),[1]);
 assert.throws(()=>extractJSON('6" {"draft":{"x":5}'));
 const p={axis:'reasoning_math',schema:{x:'number'},gold:{x:5}};
 assert.equal(grade(p,{reply:'A 6" pipe. {"x":5}'}).status,'pass');
});
test('comparison rejects summaries without requested metadata',()=>{
 const m=complete('reasoning_math'),d=complete('doc_review');
 assert.throws(()=>comparisonTable([m,{...d,conditions:{...d.conditions,promptHash:undefined}}]));
 assert.throws(()=>comparisonTable([m,{...d,conditions:{...d.conditions,requested:{}}}]));
});
test('incomplete and ambiguous deployments are diagnostic only',()=>{
 const m=complete('reasoning_math'),d=complete('doc_review');
 for(const broken of [{...d,missing:1},{...d,errors:{parse_error:1}},{...d,graded:15},{...d,precision:undefined},{...d,passed:undefined}]){
  const table=comparisonTable([m,broken]);assert.ok(table.includes('Excluded deployments'));assert.ok(!table.includes('| spark-2node-deepseek |'));
 }
 assert.ok(comparisonTable([m,{...d,conditions:{...d.conditions,requested:{maxTokens:8192}}}]).includes('inconsistent requested settings'));
 assert.ok(!comparisonTable([m]).includes('| spark-2node-deepseek |'));
 assert.ok(comparisonTable([m,d,d]).includes('duplicate summary'));
});
test('endpoint and CLI isolation options',()=>{
 assert.equal(endpoint('http://localhost:8888/v1').pathname,'/v1/chat/completions');
 assert.equal(endpoint('http://localhost:8888/').pathname,'/v1/chat/completions');
 assert.throws(()=>endpoint('file:///tmp/endpoint'));
 assert.ok(claudeArgs('test-model').includes('--strict-mcp-config'));
});
test('offline runner emits summaries, resumes, retries and rejects mixed files',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'axes-test-')),out=join(dir,'mock.jsonl');
 const log=console.log,savedLabel=process.env.AXES_LABEL,savedExit=process.exitCode;let output;
 console.log=value=>{output=value;};
 const invoke=async(extra=[],label='test-deployment')=>{
  process.exitCode=undefined;output=undefined;
  try{await runAxes(['mock','perfect',out,'doc_review',...(label===null?[]:[label]),...extra]);return process.exitCode??0;}
  catch{return 1;}
  finally{process.exitCode=savedExit;}
 };
 try{
  assert.equal(await invoke(['--dry-run']),0);
  process.env.AXES_LABEL='env-deployment';assert.equal(await invoke(['--dry-run'],null),0);assert.equal(JSON.parse(output).label,'env-deployment');
  process.env.AXES_LABEL='';assert.equal(await invoke([],null),1);
  assert.equal(await invoke(),0);
  assert.equal(await invoke([],'other-deployment'),1);
  const original=readFileSync(out,'utf8');assert.equal(original.trim().split('\n').length,16);
  assert.equal(await invoke(),0);assert.equal(readFileSync(out,'utf8'),original);
  const first=JSON.parse(original.split('\n')[0]);appendFileSync(out,JSON.stringify({...first,status:'parse_error',ok:undefined})+'\n');
  assert.equal(await invoke(),2);assert.equal(await invoke(['--retry-errors']),0);
  const summary=JSON.parse(readFileSync(out+'.summary.json','utf8'));assert.equal(summary.label,'test-deployment');assert.equal(first.label,'test-deployment');assert.ok(!JSON.stringify(summary).includes('BASE_URL'));assert.equal(summary.graded,16);assert.equal(summary.f1,1);
  appendFileSync(out,JSON.stringify({...first,runKey:'incompatible'})+'\n');assert.equal(await invoke(),1);
  writeFileSync(out,original+'{');assert.equal(await invoke(),1);
 }finally{console.log=log;process.exitCode=savedExit;if(savedLabel===undefined)delete process.env.AXES_LABEL;else process.env.AXES_LABEL=savedLabel;}
});

test('OpenAI streaming contract with simulated fetch, no model calls',async()=>{
 const saved=globalThis.fetch,base=process.env.BASE_URL,key=process.env.API_KEY;
 process.env.BASE_URL='http://localhost:8888/v1';process.env.API_KEY='test-placeholder';
 try {
  let complete=true;
  globalThis.fetch=async(url,opts)=>{
   assert.equal(url.pathname,'/v1/chat/completions');
   const body=JSON.parse(opts.body);const {route,...submitted}=submittedSettings('openai');assert.equal(route,'openai-chat');const {model,messages,...sent}=body;assert.deepEqual(sent,submitted);assert.equal(body.max_tokens,4096);assert.equal(body.temperature,0);assert.equal(body.messages.length,2);
   const text='data: '+JSON.stringify({choices:[{delta:{reasoning_content:'hidden'}}]})+'\n'+
    'data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(suites.reasoning_math[0].gold)},finish_reason:'stop'}]})+'\n'+
    'data: '+JSON.stringify({usage:{completion_tokens:20}})+(complete?'\ndata: [DONE]':'');
   const bytes=new TextEncoder().encode(text);
   return new Response(new ReadableStream({start(c){c.enqueue(bytes.slice(0,29));c.enqueue(bytes.slice(29));c.close();}}));
  };
  const r=await askOpenAI(suites.reasoning_math[0],'test-model',1000);assert.equal(r.reasoningChars,6);assert.equal(r.tokens,20);assert.equal(grade(suites.reasoning_math[0],r).status,'pass');
  complete=false;assert.ok((await askOpenAI(suites.reasoning_math[0],'test-model',1000)).error);
 } finally {globalThis.fetch=saved;if(base===undefined)delete process.env.BASE_URL;else process.env.BASE_URL=base;if(key===undefined)delete process.env.API_KEY;else process.env.API_KEY=key;}
});

test('dry-run records target separately from submitted controls without model calls',async()=>{
 const log=console.log;let output;console.log=value=>{output=JSON.parse(value);};
 try{
  for(const backend of ['claude','openai']){
   await runAxes([backend,'test-model','unused.jsonl','reasoning_math','offline','--dry-run']);
   assert.deepEqual(output.conditions.requested,{temperature:0,top_p:1,seed:1234,maxTokens:4096,thinking:false});
   assert.deepEqual(output.conditions.submitted,submittedSettings(backend));
  }
  const cli=submittedSettings('claude');
  for(const key of ['temperature','top_p','seed','thinking'])assert.equal(cli[key],'not sent (CLI default)');
  assert.deepEqual(cli.env,{CLAUDE_CODE_MAX_OUTPUT_TOKENS:'4096'});
  for(const flag of ['--temperature','--top-p','--seed','--thinking'])assert.ok(!claudeArgs('test-model').includes(flag));
 }finally{console.log=log;}
});
