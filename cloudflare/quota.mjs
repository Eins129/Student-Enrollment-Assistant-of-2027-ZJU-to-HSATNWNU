// 全站共用一个 SQLite Durable Object。只有内部绑定可调用它，不对公网暴露路由。
const dayMs=86400000;
const offset=8*3600000;
const defaults={ai:[120,3000],search:[600,12000],data:[1200,15000]};
function setting(raw,fallback){
  const value=Number(raw);
  return Number.isSafeInteger(value) && value>=0 ? value : fallback;
}

export class DailyUsage {
  constructor(ctx,env){
    this.storage=ctx.storage;
    this.env=env;
    const {sql}=this.storage;
    sql.exec('CREATE TABLE IF NOT EXISTS config (id INTEGER PRIMARY KEY, day INTEGER, signing BLOB)');
    sql.exec('CREATE TABLE IF NOT EXISTS counts (id TEXT PRIMARY KEY, n INTEGER NOT NULL, last INTEGER, mark TEXT) WITHOUT ROWID');
    sql.exec('INSERT OR IGNORE INTO config VALUES (1, -1, ?)',crypto.getRandomValues(new Uint8Array(32)).buffer);
  }
  consume({kind,client,reader,mark},now){
    const {sql}=this.storage;
    const day=Math.floor((now+offset)/dayMs);
    const remaining=Math.ceil((dayMs-(now+offset)%dayMs)/1000);
    const prefix=kind.toUpperCase();
    const [ipDefault,siteDefault]=defaults[kind];
    const perIP=setting(this.env[prefix+'_DAILY_IP'],ipDefault);
    const total=setting(this.env[prefix+'_DAILY_SITE'],siteDefault);
    // 不在读写间 await。先检查两项上限，再在同一事务内同时扣减。
    return this.storage.transactionSync(()=>{
      if(sql.exec('SELECT day FROM config WHERE id=1').one().day!==day){
        sql.exec('DELETE FROM counts');
        sql.exec('UPDATE config SET day=? WHERE id=1',day);
      }
      const id=kind+':'+client;
      const count=key=>sql.exec('SELECT * FROM counts WHERE id=?',key).toArray()[0];
      const browserId='browser:'+reader;
      const previous=kind==='ai' ? count(browserId) : null;
      if((count(kind)?.n||0)>=total || (count(id)?.n||0)>=perIP ||
        (kind==='ai' && (previous?.n||0)>=setting(this.env.AI_DAILY_BROWSER,20))){
        return {wait:remaining,daily:true};
      }
      if(kind==='ai' && previous){
        const pause=previous.mark===mark ? 15000 : 1500;
        const left=previous.last+pause-now;
        if(left>0)return {wait:Math.ceil(left/1000)};
      }
      const write=(key,fingerprint)=>sql.exec(
        'INSERT INTO counts(id,n,last,mark) VALUES(?,1,?,?) ON CONFLICT(id) DO UPDATE SET n=n+1,last=excluded.last,mark=excluded.mark',
        key,now,fingerprint);
      write(kind,null);
      write(id,null);
      if(kind==='ai')write(browserId,mark);
      return {wait:0};
    });
  }
  async fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/key' && request.method==='GET'){
      return new Response(this.storage.sql.exec('SELECT signing FROM config WHERE id=1').one().signing);
    }
    if(path!=='/consume'||request.method!=='POST')return new Response(null,{status:404});
    const data=await request.json();
    if(!Object.hasOwn(defaults,data.kind)||!/^[a-f0-9]{64}$/.test(data.client)||
      (data.kind==='ai'&&![data.mark,data.reader].every(v=>/^[a-f0-9]{64}$/.test(v))))return new Response(null,{status:400});
    return Response.json(this.consume(data,Date.now()));
  }
}
