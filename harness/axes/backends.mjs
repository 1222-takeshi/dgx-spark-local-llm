import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {SYSTEM,prompt} from './grading.mjs';
export const openAISettings = () => ({temperature:0,top_p:1,seed:1234,max_tokens:4096,stream:true,stream_options:{include_usage:true},chat_template_kwargs:{enable_thinking:false,thinking:false,thinking_mode:'disabled'}});
export function submittedSettings(backend,mode) {
 return backend==='claude'?{route:'claude-cli',env:{CLAUDE_CODE_MAX_OUTPUT_TOKENS:'4096'},temperature:'not sent (CLI default)',top_p:'not sent (CLI default)',seed:'not sent (CLI default)',thinking:'not sent (CLI default)'}:
  backend==='openai'?{route:'openai-chat',...openAISettings()}:{route:'mock',mode};
}
export function mock(p, mode) {
 if(mode==='malformed')return {reply:'{broken'};
 const answer=structuredClone(p.axis==='doc_review'?{issues:p.gold.issues.map(({location,category,reason})=>({location,category,reason}))}:p.gold);
 if(mode==='partial'){
  if(p.axis==='reasoning_math'){const k=Object.keys(answer)[0];answer[k]=typeof answer[k]==='number'?answer[k]+1:typeof answer[k]==='string'?'wrong':['wrong'];}
  else {answer.issues=answer.issues.slice(1);answer.issues.push({location:'UNKNOWN',category:'omission',reason:'canned false positive'});}
 }
 return {reply:`<think>private scratch</think>\n${JSON.stringify(answer)}`,finish:'stop'};
}
export function claudeArgs(model) {
 return ['-p','--model',model,'--tools','','--setting-sources','','--disable-slash-commands',
  '--no-session-persistence','--strict-mcp-config','--system-prompt',SYSTEM,'--output-format','json'];
}
export function askClaude(p,model,timeoutMs) {
 return new Promise(resolve=>{
  const env={...process.env,CLAUDE_CODE_MAX_OUTPUT_TOKENS:'4096'};delete env.API_KEY;delete env.BASE_URL;
  const child=spawn('claude',claudeArgs(model),{cwd:mkdtempSync(join(tmpdir(),'axes-cli-')),env,stdio:['pipe','pipe','pipe']});
  let stdout='',settled=false,timedOut=false;
  const end=r=>{if(settled)return;settled=true;clearTimeout(timer);resolve(r);};
  const timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL');},timeoutMs);
  child.on('error',()=>end({error:'claude spawn failed'}));
  child.stdout.on('data',d=>{stdout+=d;if(stdout.length>2000000){child.kill('SIGKILL');end({error:'claude output limit'});}});
  child.stderr.resume();child.stdin.on('error',()=>{});
  child.on('close',code=>{
   if(timedOut||code!==0)return end({error:timedOut?'claude timeout':`claude exit ${code}`});
   try{const j=JSON.parse(stdout);if(j.is_error)return end({error:'claude reported error'});
    end({reply:String(j.result??''),tokens:j.usage?.output_tokens,finish:j.stop_reason,truncated:j.stop_reason==='max_tokens'||j.usage?.output_tokens>=4096});
   }catch{end({error:'claude envelope parse error'});}
  });
  child.stdin.end(prompt(p));
 });
}
export function endpoint(base) {
 const u=new URL(base);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('Invalid BASE_URL');
 u.pathname=u.pathname.replace(/\/$/,'').replace(/\/v1$/,'')+'/v1/chat/completions';return u;
}
export async function askOpenAI(p,model,timeoutMs) {
 const response=await fetch(endpoint(process.env.BASE_URL),{method:'POST',
  headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.API_KEY}`},
  body:JSON.stringify({model,messages:[{role:'system',content:SYSTEM},{role:'user',content:prompt(p)}],...openAISettings()}),signal:AbortSignal.timeout(timeoutMs)});
 if(!response.ok)return {error:`http ${response.status}`};
 const dec=new TextDecoder();let buf='',reply='',finish,tokens,done=false,reasoningChars=0;
 const feed=line=>{
  if(!line.trim().startsWith('data:'))return;
  const data=line.trim().slice(5).trim();if(data==='[DONE]'){done=true;return;}if(!data)return;
  const j=JSON.parse(data);if(j.error)throw Error('API error');
  const c=j.choices?.[0];reply+=c?.delta?.content??'';reasoningChars+=String(c?.delta?.reasoning_content??'').length;
  if(c?.finish_reason)finish=c.finish_reason;if(j.usage)tokens=j.usage.completion_tokens;
 };
 for await(const chunk of response.body){buf+=dec.decode(chunk,{stream:true});if(buf.length+reply.length>2000000)throw Error('output limit');const lines=buf.split('\n');buf=lines.pop();lines.forEach(feed);}
 buf+=dec.decode();feed(buf);
 if(!done||!finish)return {error:'incomplete SSE stream'};
 return {reply,finish,tokens,reasoningChars,truncated:finish==='length'};
}
