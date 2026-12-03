import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Pin the independent older Web build and its matching mirror to one immutable
// upstream commit. It is deliberately not mixed with the v223 runtime.
export const REFERENCE_COMMIT = '73a81e041247895c73a1591e1f609e52965f6ef6';
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.dirname(project);
export const referenceDir = path.join(project, '.cache', 'upstream');
const source = '暮光海岛/源码工程_暮光海岛';
const required = ['web/index.html','web/game.js','web/wx-polyfill.js','web/src/settings.f38d5.json','web/subpackages/script/game.js','cdn_mirror/mix-game/mr_wx_online/remote/resources/config.1be56.json','cdn_mirror/mix-game/mr_wx_online/remote/label-plus/config.b5d00.json'];
export function referenceReady(dir=referenceDir){return required.every(p=>fs.existsSync(path.join(dir,p)));}
function run(command,args){ const p=spawnSync(command,args,{cwd:repo,stdio:'inherit'});if(p.error)throw p.error;if(p.status!==0)throw Error(`${command} failed (${p.status})`); }
export async function prepareReference(){
  if(referenceReady()){console.log('参考运行环境已准备：'+referenceDir);return;}
  const probe=spawnSync('git',['cat-file','-e',REFERENCE_COMMIT+'^{commit}'],{cwd:repo,stdio:'ignore'});
  if(probe.status!==0){
    console.log('获取固定版本的 Git 对象；不会切换或修改当前分支。');
    run('git',['fetch','--no-tags','https://github.com/Mack-top/MuGuangHaiDao_new.git',REFERENCE_COMMIT]);
  }
  fs.mkdirSync(path.dirname(referenceDir),{recursive:true});
  const stage=fs.mkdtempSync(path.join(path.dirname(referenceDir),'reference-'));
  try {
    const producer=spawn('git',['archive',REFERENCE_COMMIT,...['web','cdn_mirror','local_fallback','protocol_dump'].map(x=>`${source}/${x}`)],{cwd:repo,stdio:['ignore','pipe','inherit']});
    // GNU tar on Windows treats backslashes as escape characters, so pass a
    // POSIX-style absolute path even though Node produced a Windows path.
    const tarStage = stage.replaceAll('\\', '/');
    const consumer=spawn('tar',['-x','-C',tarStage,'--strip-components=2'],{stdio:['pipe','ignore','inherit']});
    producer.stdout.pipe(consumer.stdin);
    consumer.stdin.on('error',()=>{});
    const exit=p=>new Promise((resolve,reject)=>{p.on('error',reject);p.on('close',code=>code===0?resolve():reject(Error(`进程退出 ${code}`)));});
    await Promise.all([exit(producer),exit(consumer)]);
    if(!referenceReady(stage)) throw Error('提取的参考环境缺少必要文件');
    fs.rmSync(referenceDir,{recursive:true,force:true});
    fs.renameSync(stage,referenceDir);
    console.log('参考运行环境及镜像已提取：'+referenceDir);
  } finally {fs.rmSync(stage,{recursive:true,force:true});}
}
if(process.argv[1] === fileURLToPath(import.meta.url)) prepareReference().catch(e=>{console.error('准备参考环境失败：',e.message);process.exitCode=1;});
