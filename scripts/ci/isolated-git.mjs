// Test helper: run git against throwaway repos without picking up the
// machine's global/system git config or hooks (core.hooksPath, init.templateDir, ...).
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const STRIP=['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_TEMPLATE_DIR','GIT_CONFIG','GIT_CONFIG_COUNT','GIT_CONFIG_PARAMETERS'];

// Returns {git(dir,...args), env, cleanup()}. `base` is the environment to start from.
export function isolatedGit(base=process.env){
 const home=mkdtempSync(join(tmpdir(),'isolated-git-'));
 const hooks=join(home,'hooks');
 const template=join(home,'template');
 mkdirSync(hooks);
 mkdirSync(template);
 const globalConfig=join(home,'gitconfig');
 writeFileSync(globalConfig,'');
 const env={...base};
 for(const k of STRIP)delete env[k];
 Object.assign(env,{HOME:home,USERPROFILE:home,XDG_CONFIG_HOME:home,GIT_CONFIG_GLOBAL:globalConfig,GIT_CONFIG_NOSYSTEM:'1'});
 const pre=['-c','core.hooksPath='+hooks];
 const git=(dir,...args)=>{
  const sub=args[0]==='init'?['init','--template='+template,...args.slice(1)]:args;
  return execFileSync('git',[...pre,'-C',dir,...sub],{stdio:'pipe',env});
 };
 return {git,env,cleanup:()=>rmSync(home,{recursive:true,force:true})};
}
