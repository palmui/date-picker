import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const archives=process.env.RUNNER_TEMP;
assert.ok(archives,'RUNNER_TEMP must point to the source-built dependency archives');
const npm=process.platform==='win32'?'npm.cmd':'npm';
const consumer=await mkdtemp(resolve(tmpdir(),'palm-date-picker-consumer-'));
const metadata=async path=>JSON.parse(await readFile(resolve(path,'package.json'),'utf8'));
const gitRevision=path=>execFileSync('git',['rev-parse','HEAD'],{cwd:path,encoding:'utf8'}).trim();
const filename=meta=>meta.name.replace(/^@/,'').replace('/','-')+'-'+meta.version+'.tgz';
const definitions=[
 ['palmui/tokens','.dependencies/tokens'],
 ['palmui/styles','.dependencies/styles'],
 ['palmui/core','.dependencies/core'],
 ['palmui/popover','.dependencies/popover'],
 ['Shelamkoff/date-picker','.dependencies/date-picker-engine'],
 ['palmui/date-picker','.'],
];
try{
 const packed=JSON.parse(execFileSync(npm,['pack','--json','--pack-destination',archives],{cwd:root,encoding:'utf8'}))[0];
 const paths=new Set(packed.files.map(file=>file.path));
 for(const path of ['dist/index.js','dist/index.d.ts','dist/civil.js','dist/civil.d.ts','styles/index.css','README.md','LICENSE'])assert.ok(paths.has(path),'Missing '+path);
 assert.ok(![...paths].some(path=>/^(?:tests|node_modules|\.dependencies|test-results)\//.test(path)),'Package contains non-consumer files');

 const packages=[];
 for(const [repository,relative] of definitions){
   const directory=resolve(root,relative),meta=await metadata(directory);
   const archive=filename(meta),bytes=await readFile(resolve(archives,archive));
   packages.push({
     repository,name:meta.name,version:meta.version,revision:gitRevision(directory),filename:archive,
     integrity:'sha512-'+createHash('sha512').update(bytes).digest('base64'),
     sha256:createHash('sha256').update(bytes).digest('hex'),
   });
 }
 const candidate=packages.at(-1);
 assert.equal(candidate.filename,packed.filename);
 assert.equal(candidate.integrity,packed.integrity);
 if(process.env.GITHUB_SHA)assert.equal(candidate.revision,process.env.GITHUB_SHA);
 await writeFile(resolve(consumer,'package.json'),JSON.stringify({name:'palm-date-picker-consumer',private:true,type:'module'}));
 execFileSync(npm,['install','--offline','--ignore-scripts','--no-audit','--no-fund','--strict-peer-deps','--engine-strict','--save-exact',...packages.map(entry=>resolve(archives,entry.filename))],{cwd:consumer,stdio:'inherit'});
 execFileSync(npm,['ls','--omit=dev','--all'],{cwd:consumer,stdio:'inherit'});
 const lock=JSON.parse(await readFile(resolve(consumer,'package-lock.json'),'utf8'));
 for(const entry of packages){
   const installed=await metadata(resolve(consumer,'node_modules',entry.name));
   assert.equal(installed.version,entry.version,'Installed version mismatch: '+entry.name);
   assert.equal(lock.packages['node_modules/'+entry.name]?.integrity,entry.integrity,'Installed archive integrity mismatch: '+entry.name);
 }
 for(const name of ['consumer-smoke.mjs','consumer-types.mts','consumer-civil.mts'])await copyFile(resolve(root,'tests',name),resolve(consumer,name));
 execFileSync(process.execPath,['consumer-smoke.mjs'],{cwd:consumer,stdio:'inherit'});
 const compiler=resolve(root,'node_modules/typescript/bin/tsc');
 for(const [entry,lib] of [['consumer-types.mts','ES2022,DOM,DOM.Iterable'],['consumer-civil.mts','ES2022']]){
   execFileSync(process.execPath,[compiler,'--noEmit','--strict','--exactOptionalPropertyTypes','--noUncheckedIndexedAccess','--target','ES2022','--module','NodeNext','--lib',lib,entry],{cwd:consumer,stdio:'inherit'});
 }
 const output=process.env.RELEASE_PACKAGE_DIR;
 if(output){
   await mkdir(output,{recursive:true});
   for(const entry of packages)await copyFile(resolve(archives,entry.filename),resolve(output,entry.filename));
   await writeFile(resolve(output,'SHA256SUMS'),packages.map(entry=>entry.sha256+'  '+entry.filename).join('\n')+'\n');
   await writeFile(resolve(output,'release.json'),JSON.stringify({revision:candidate.revision,candidate:candidate.name,packages},null,2)+'\n');
 }
 console.log(JSON.stringify({candidate,packages:packages.length,strictPeers:'passed',offlineInstall:'passed',typesWithoutSkipLibCheck:'passed',civilTypesWithoutDOM:'passed'}));
}finally{await rm(consumer,{recursive:true,force:true});}
