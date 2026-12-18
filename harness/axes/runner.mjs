import {readFileSync,appendFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {suites} from './problems.mjs';
import {validateProblems,metadata,hash,SYSTEM,prompt,grade,isError,summarize,comparisonTable} from './grading.mjs';
import {mock,askClaude,askOpenAI,endpoint,submittedSettings} from './backends.mjs';
export async function run(argv) {
 const dry=argv.includes('--dry-run'),retry=argv.includes('--retry-errors');
 const args=argv.filter(a=>!['--dry-run','--retry-errors'].includes(a));
 const [backend,model,outFile,axis,label=process.env.AXES_LABEL]=args;
 if((args.length!==4&&args.length!==5)||!['openai','claude','mock'].includes(backend)||!model||!outFile||!suites[axis])throw Error('Usage: node harness/axes/runner.mjs <openai|claude|mock> <model|perfect|partial|malformed> <output.jsonl> <reasoning_math|doc_review> [label or AXES_LABEL] [--dry-run] [--retry-errors]');
 if(!label||!/^[-a-zA-Z0-9_]{1,64}$/.test(label))throw Error('A non-sensitive deployment label is required (argument or AXES_LABEL; letters, digits, hyphen, underscore)');
 if(backend==='mock'&&!['perfect','partial','malformed'].includes(model))throw Error('Unknown mock mode');
 validateProblems();
 const timeoutMs=Number(process.env.TIMEOUT_MS??300000);
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<=0)throw Error('Invalid TIMEOUT_MS');
 const conditions={promptVersion:2,graderVersion:2,promptHash:hash(suites[axis].map(prompt)),systemHash:hash(SYSTEM),requested:{temperature:0,top_p:1,seed:1234,maxTokens:4096,thinking:false},
  submitted:submittedSettings(backend,model),
  effective:backend==='claude'?{route:'claude-cli',temperature:'CLI default',top_p:'CLI default',seed:'CLI default',maxTokens:'4096 via CLAUDE_CODE_MAX_OUTPUT_TOKENS',thinking:'CLI default'}:backend==='mock'?{route:'mock',mode:model}:{route:'openai-chat',temperature:0,top_p:1,seed:1234,maxTokens:4096,thinking:false},timeoutMs};
 const meta={...metadata(axis,conditions),model,backend,label,backendLabel:backend};
 meta.runKey=hash(meta);
 if(dry){console.log(JSON.stringify({...meta,plan:suites[axis].map(p=>p.id)},null,2));return;}
 if(backend==='openai'){if(!process.env.BASE_URL||!process.env.API_KEY)throw Error('BASE_URL and API_KEY required');endpoint(process.env.BASE_URL);}
 const rows=[];
 if(existsSync(outFile)){
  const text=readFileSync(outFile,'utf8');
  if(text&&!text.endsWith('\n'))throw Error('Unterminated JSONL tail; preserve file and choose a new output path');
  for(const line of text.split('\n').filter(Boolean)){
   const row=JSON.parse(line);if(row.runKey!==meta.runKey||!suites[axis].some(p=>p.id===row.id))throw Error('Output contains incompatible run or unknown item');rows.push(row);
  }
 }
 const latest=new Map(rows.map(r=>[r.id,r]));
 mkdirSync(dirname(outFile),{recursive:true});
 for(const p of suites[axis]){
  const old=latest.get(p.id);if(old&&(!isError(old)||!retry))continue;
  const started=Date.now();let response;
  try{response=backend==='mock'?mock(p,model):await(backend==='claude'?askClaude(p,model,timeoutMs):askOpenAI(p,model,timeoutMs));}
  catch{response={error:'backend request failed'};}
  const row={...meta,id:p.id,attempt:(old?.attempt??0)+1,ms:Date.now()-started,...response,...grade(p,response)};
  appendFileSync(outFile,JSON.stringify(row)+'\n');rows.push(row);
 }
 const summary=summarize(meta,rows);
 writeFileSync(outFile+'.summary.json',JSON.stringify(summary,null,2)+'\n');
 writeFileSync(outFile+'.summary.md',comparisonTable([summary]));
 console.log(JSON.stringify(summary,null,2));
 if(summary.missing||Object.values(summary.errors).some(Boolean))process.exitCode=2;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
