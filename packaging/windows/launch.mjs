// Portable Windows launcher. The application in ./app is the unmodified Git snapshot.
import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {buildServer} from './app/server.mjs';

const host='127.0.0.1';
const env={SITE_MODE:'demo'};
try {
  const file=parseEnv(readFileSync(new URL('./app/.env',import.meta.url),'utf8'));
  for (const name of ['ENABLE_AI','DEEPSEEK_API_KEY','ENABLE_SEARCH']) env[name]=file[name];
} catch (err) {
  if (err.code !== 'ENOENT') throw Error('无法读取 app/.env，请检查文件格式与权限。');
}

const site=buildServer(env);
async function listen(port) {
  const ready=once(site,'listening');
  site.listen({host,port,exclusive:true});
  await ready;
}
try {
  await listen(3000);
} catch (error) {
  if (!['EADDRINUSE','EACCES'].includes(error.code)) throw error;
  await listen(0);
}
const url='http://'+host+':'+site.address().port+'/';
const version=readFileSync(new URL('./version.txt',import.meta.url),'utf8').trim();
console.log('\n  浙江大学甘肃招生智能辅助平台    '+version+'\n');
console.log('  本机地址    '+url);
console.log('  保留此窗口即可使用，结束时按 Ctrl+C 或关闭窗口。\n');
if (process.argv.includes('--check')) {
  try {
    for (const route of ['', 'ask', 'admissions', 'api/health', 'api/faq', 'api/admissions']) {
      const response=await fetch(url+route,{signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw Error('启动检查未通过 '+route);
      if (route==='api/faq') {
        const info=await response.json();
        if (info.mode!=='demo' || info.ai || !info.items.length) throw Error('请检查问答库和默认配置');
      } else await response.arrayBuffer();
    }
  } finally {
    site.close();
  }
} else if (!process.argv.includes('--no-open')) {
  const opener=spawn(join(process.env.SystemRoot || 'C:\\Windows','System32','rundll32.exe'),
    ['url.dll,FileProtocolHandler',url],{stdio:'ignore',windowsHide:true,detached:true});
  opener.on('error',()=>console.log('  请将上方本机地址复制到浏览器打开。'));
  opener.unref();
}
