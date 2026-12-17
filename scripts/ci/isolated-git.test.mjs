// Self-tests for scripts/ci/isolated-git.mjs: a failing machine-global hook
// or config must not reach throwaway test repos. Fully offline.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync,existsSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import {isolatedGit} from './isolated-git.mjs';

const posix=process.platform!=='win32';
const ident=['-c','user.email=t@example.com','-c','user.name=t','-c','commit.gpgsign=false']; // public-check: allow email

// A hostile "machine": global config pointing core.hooksPath at always-failing hooks,
// plus a failing hook in the init template directory.
function hostile(t){
 const root=mkdtempSync(join(tmpdir(),'hostile-git-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const hooks=join(root,'hooks');
 const tmplHooks=join(root,'template','hooks');
 mkdirSync(hooks);
 mkdirSync(tmplHooks,{recursive:true});
 for(const dir of [hooks,tmplHooks]){
  for(const name of ['pre-commit','commit-msg']){
   writeFileSync(join(dir,name),'#!/bin/sh\nexit 1\n');
   chmodSync(join(dir,name),0o755);
  }
 }
 const config=join(root,'gitconfig');
 writeFileSync(config,'[core]\n\thooksPath = '+hooks+'\n');
 return {config,template:join(root,'template'),env:{...process.env,HOME:root,XDG_CONFIG_HOME:root,GIT_CONFIG_GLOBAL:config,GIT_TEMPLATE_DIR:join(root,'template')}};
}
function commit(dir,env,file){
 writeFileSync(join(dir,file),'x');
 execFileSync('git',['-C',dir,'add','-A'],{stdio:'pipe',env});
 return execFileSync('git',[...ident,'-C',dir,'commit','-q','-m','init'],{stdio:'pipe',env});
}

test('control: the hostile global hook does break a plain git commit',{skip:!posix},(t)=>{
 const h=hostile(t);
 const dir=mkdtempSync(join(tmpdir(),'iso-control-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 execFileSync('git',['-C',dir,'init','-q'],{stdio:'pipe',env:h.env});
 assert.throws(()=>commit(dir,h.env,'a.txt'));
});

test('isolatedGit commits despite failing global hooks, config and template',{skip:!posix},(t)=>{
 const h=hostile(t);
 const iso=isolatedGit(h.env);
 t.after(iso.cleanup);
 const dir=mkdtempSync(join(tmpdir(),'iso-repo-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 iso.git(dir,'init','-q');
 assert.equal(existsSync(join(dir,'.git','hooks','pre-commit')),false,'template hook must not be copied');
 writeFileSync(join(dir,'a.txt'),'x');
 iso.git(dir,'add','-A');
 iso.git(dir,...ident,'commit','-q','-m','init');
 assert.equal(iso.git(dir,'rev-list','--count','HEAD').toString().trim(),'1');
});
