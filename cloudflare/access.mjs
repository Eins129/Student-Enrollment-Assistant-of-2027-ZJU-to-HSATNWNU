import {createLimiter} from '../http-policy.mjs';

const text=new TextEncoder();
const signingKeys=new WeakMap();
const cookieName='__Host-enroll';
const sessionSeconds=86400;
const historySeconds=6*3600;
const fallbackBurst=createLimiter(75,2400);
const fallbackRead=createLimiter(40,1200);
const fallbackSearch=createLimiter();
const fallbackAI=createLimiter(6,60);

function quota(env){
  return env.USAGE.get(env.USAGE.idFromName('enrollment-production'));
}

// 密钥仅在对象内部生成，冷启动取回后只保留不可导出的 Web Crypto 密钥。
// 不用 DeepSeek 凭据签名，不在对象中存放提问、历史或原始地址。
export async function signingKey(env){
  if(signingKeys.has(env))return signingKeys.get(env);
  const result=await quota(env).fetch('https://usage.internal/key');
  if(!result.ok)throw Error('usage key unavailable');
  const raw=await result.arrayBuffer();
  if(raw.byteLength!==32)throw Error('invalid usage key');
  const key=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  signingKeys.set(env,key);
  return key;
}

async function sign(key,fields){
  const bytes=await crypto.subtle.sign('HMAC',key,text.encode(JSON.stringify(fields)));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function ticket(key,fields,seconds){
  const until=Math.floor(Date.now()/1000)+seconds;
  return until+'.'+await sign(key,[until,...fields]);
}
async function validate(key,value,fields){
  if(!value || !/^\d{10}\.[a-f\d]{64}$/.test(value))return false;
  const [until,hex]=value.split('.');
  if(Number(until)<=Date.now()/1000)return false;
  const bytes=Uint8Array.from(hex.match(/../g),pair=>parseInt(pair,16));
  return crypto.subtle.verify('HMAC',key,bytes,text.encode(JSON.stringify([Number(until),...fields])));
}

export function network(h){
  const ip=h.get('cf-connecting-ip')||'unknown';
  if(!ip.includes(':'))return ip;
  // IPv6 隐私地址会轮换，按同一 /64 计数。
  const [left,right]=ip.split('::');
  const a=left?left.split(':'):[], b=right?right.split(':'):[];
  const parts=right===undefined?a:[...a,...Array(Math.max(0,8-a.length-b.length)).fill('0'),...b];
  return parts.slice(0,4).join(':')+'::/64';
}

export function browserRequest(request,url){
  const h=request.headers, site=h.get('sec-fetch-site'), origin=h.get('origin');
  const ua=h.get('user-agent')||'';
  if(!ua || /(?:bot\b|crawler|spider|scrapy|headlesschrome|python-requests|python-httpx|curl\/|wget\/|go-http-client|libwww-perl|node-fetch|puppeteer|selenium)/i.test(ua))return false;
  if(request.cf?.botManagement?.score===1 && !['localhost','127.0.0.1','[::1]'].includes(url.hostname))return false;
  if(site && site!=='same-origin')return false;
  // no-referrer 可能产生 null，旧版 WebView 还可能没有 Fetch Metadata。
  // 下方要求自定义请求头，本站不允许跨源预检。
  if(origin && origin!=='null' && origin!==url.origin)return false;
  const dest=h.get('sec-fetch-dest');
  return (!dest || dest==='empty') && h.get('x-enrollment-request')==='1';
}

export async function minute(env,ip,kind,reader){
  const key={key:ip};
  if(kind==='burst')return env.API_BURST ? (await env.API_BURST.limit(key)).success : fallbackBurst(ip);
  if(kind==='data')return env.DATA_IP_LIMITER ? (await env.DATA_IP_LIMITER.limit(key)).success : fallbackRead(ip);
  if(kind==='search')return env.SEARCH_IP_LIMITER ? (await env.SEARCH_IP_LIMITER.limit(key)).success : fallbackSearch(ip);
  if(env.AI_BROWSER_LIMITER && !(await env.AI_BROWSER_LIMITER.limit({key:reader})).success)return false;
  if(!env.AI_IP_LIMITER || !env.AI_SITE_LIMITER)return fallbackAI(reader);
  if(!(await env.AI_IP_LIMITER.limit(key)).success)return false;
  return (await env.AI_SITE_LIMITER.limit({key:'all'})).success;
}

function identity(request,ip,reader){
  return ['session-v1',reader,new URL(request.url).host,ip,request.headers.get('user-agent')];
}
function cookieFor(request){
  return (request.headers.get('cookie')||'').split(';').map(v=>v.trim())
    .find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
}
async function readSession(key,request,ip,value){
  if(!value || value.length>120)return;
  const reader=value.slice(0,36);
  if(value[36]!=='.' || !/^[a-f0-9-]{36}$/.test(reader))return;
  if(await validate(key,value.slice(37),identity(request,ip,reader)))return reader;
}
export async function sessionHeaders(key,request,ip){
  const reader=await readSession(key,request,ip,cookieFor(request))||crypto.randomUUID();
  const value=reader+'.'+await ticket(key,identity(request,ip,reader),sessionSeconds);
  return {'Set-Cookie':cookieName+'='+value+'; Path=/; Max-Age='+sessionSeconds+'; Secure; HttpOnly; SameSite=Strict',
    'X-Enrollment-Session':value};
}
export function verified(key,request,ip){
  return readSession(key,request,ip,request.headers.get('x-enrollment-session')||cookieFor(request));
}

// 固定角色与内容顺序，任何伪造、改写或拼接的历史都不能作为助手指令传递。
function transcript(history){
  return ['context-v1',...history.map(m=>[m.role,m.content])];
}
export function verifiedHistory(key,request,body){
  return validate(key,request.headers.get('x-enrollment-context'),transcript(body.history));
}
export async function sealAnswer(key,body,result){
  if(result.ai && !result.refused && !result.truncated){
    const history=[...(body.history||[]),{role:'user',content:body.question},{role:'assistant',content:result.answer}];
    result.contextToken=await ticket(key,transcript(history),historySeconds);
  }
  return result;
}

export async function reserve(env,key,ip,kind,body,session){
  const day=Math.floor((Date.now()+8*3600000)/86400000);
  const client=await sign(key,['network',day,ip]);
  const reader=kind==='ai' ? await sign(key,['browser',day,session]) : undefined;
  const mark=kind==='ai' ? await sign(key,['duplicate',day,client,body.question.normalize('NFKC').trim(),body.history?.length||0]) : undefined;
  const result=await quota(env).fetch('https://usage.internal/consume',{
    method:'POST',body:JSON.stringify({kind,client,reader,mark})
  });
  if(!result.ok)throw Error('quota unavailable');
  return result.json();
}
