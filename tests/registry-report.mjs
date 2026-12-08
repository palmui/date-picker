// Read-only registry report. Missing/unreachable versions must not be
// confused with successful offline archive verification.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const directory=process.argv[2];
assert.ok(directory,'Usage: node tests/registry-report.mjs <verified-package-directory>');
const manifest=JSON.parse(await readFile(resolve(directory,'release.json'),'utf8'));
const npm=process.platform==='win32'?'npm.cmd':'npm';
const results=[];
for(const entry of manifest.packages){
 const spec=entry.name+'@'+entry.version;
 const result=spawnSync(npm,['view',spec,'version','dist.integrity','--json','--registry=https://registry.npmjs.org/','--fetch-retries=0','--fetch-timeout=15000'],{
   encoding:'utf8',timeout:20000,maxBuffer:1024*1024,
 });
 let state='unverified',integrity=null,code=null;
 if(result.status===0){
   try{
     const data=JSON.parse(result.stdout);
     if(data.version===entry.version&&typeof data['dist.integrity']==='string'){
       integrity=data['dist.integrity'];
       state=integrity===entry.integrity?'identical-archive':'published-different-archive';
     }
   }catch{}
 }else{
   // npm prints structured errors with --json, but some versions use stderr.
   const output=(result.stdout??'')+'\n'+(result.stderr??'');
   code=output.match(/\b(?:E404|E403|E401|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ETARGET)\b/)?.[0]??null;
   if(code==='E404'||code==='ETARGET')state='version-not-found';
 }
 results.push({name:entry.name,version:entry.version,state,code,registryIntegrity:integrity,sourceIntegrity:entry.integrity});
}
const report={registry:'https://registry.npmjs.org/',revision:manifest.revision,allExactArchivesPublished:results.every(result=>result.state==='identical-archive'),results};
await writeFile(resolve(directory,'registry-audit.json'),JSON.stringify(report,null,2)+'\n');
console.log('Registry audit:',JSON.stringify(report));
if(process.env.GITHUB_STEP_SUMMARY){
 const rows=results.map(result=>'| '+result.name+' | '+result.version+' | '+result.state+' |').join('\n');
 await writeFile(process.env.GITHUB_STEP_SUMMARY,'## Registry audit (read-only)\n\n| Package | Version | State |\n|---|---|---|\n'+rows+'\n\nExact archives all published: **'+report.allExactArchivesPublished+'**. A different checksum does not prove a semantic incompatibility.\n',{flag:'a'});
}
