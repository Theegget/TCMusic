import {identity,auth} from './auth.js';
const STORAGE='https://data.theegget.net/TC%20Music/';
const MAX=20*1024*1024;
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
async function equal(a,b){if(!a||!b||b.length<32)return false;const enc=new TextEncoder();const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))]);const p=new Uint8Array(x),q=new Uint8Array(y);let diff=0;for(let i=0;i<p.length;i++)diff|=p[i]^q[i];return diff===0;}
const token=r=>(r.headers.get('Authorization')||'').replace(/^Bearer /,'');
async function storage(env,folder,name,method,body){const h={Authorization:'Bearer '+env.TC_STORAGE_TOKEN};if(body)h['Content-Type']='application/octet-stream';let response;try{response=await fetch(STORAGE+folder+'/'+encodeURIComponent(name),{method,headers:h,body,redirect:'manual'});}catch(e){console.error('TCSer request failed',{method,folder,type:e.name});throw new Error('storage_connection_failed');}console.log('TCSer response',{method,folder,status:response.status,ray:response.headers.get('cf-ray')});return response;}
async function api(request,env,u){
 if(u.pathname.startsWith('/api/auth/'))return auth(request,env,u);
 if(!env.MUSIC_DB)return json({error:'Music database not configured'},503);
 const db=env.MUSIC_DB;
 if(u.pathname==='/api/tracks'&&request.method==='GET'){const {results}=await db.prepare("SELECT id,title,artist,description,audio_name,texture_name,disc FROM tracks WHERE status='approved' AND visibility='public' ORDER BY created_at DESC LIMIT 100").all();return json({tracks:results.map(t=>({...t,audio_url:STORAGE+'Audio/'+t.audio_name,texture_url:t.texture_name?STORAGE+'DiscTextures/'+t.texture_name:null}))});}
 if(!env.TC_STORAGE_TOKEN||env.TC_STORAGE_TOKEN.length<32)return json({error:'Storage credentials not configured'},503);
 const admin=await equal(token(request),env.TC_MUSIC_ADMIN_TOKEN);
 if(u.pathname==='/api/upload'&&request.method==='POST'){
  const account=await identity(request,env);if(account.error)return account.error;
  const quota=await db.prepare("SELECT COUNT(*) AS count FROM tracks WHERE uploader_id=? AND status<>'upload_failed' AND created_at>=datetime('now','-1 day')").bind(account.user.id).first();if(quota.count>=5)return json({error:'Daily submission limit reached (5).'},429);
  const len=Number(request.headers.get('Content-Length'));if(!Number.isSafeInteger(len)||len<1||len>MAX+2*1024*1024)return json({error:'Invalid upload size'},413);
  const f=await request.formData(),audio=f.get('audio'),texture=f.get('texture'),title=String(f.get('title')||'').trim(),artist=String(f.get('artist')||'').trim(),description=String(f.get('description')||'').trim(),disc=f.get('disc')==='yes';
  if(!title||title.length>120||!artist||artist.length>120||description.length>2000||f.get('rights')!=='yes')return json({error:'Complete metadata and rights confirmation required'},400);
  if(!(audio instanceof File)||audio.size<4||audio.size>MAX||!/\.(ogg|mp3)$/i.test(audio.name))return json({error:'MP3 or OGG, maximum 20 MiB'},400);
  const ext=audio.name.toLowerCase().endsWith('.ogg')?'ogg':'mp3';const bytes=new Uint8Array(await audio.slice(0,4).arrayBuffer());if(ext==='ogg'&&String.fromCharCode(...bytes)!=='OggS'||ext==='mp3'&&!(String.fromCharCode(...bytes.slice(0,3))==='ID3'||bytes[0]===255&&(bytes[1]&224)===224))return json({error:'Audio file signature invalid'},400);
  let hasTexture=texture instanceof File&&texture.size>0;
  if(hasTexture){if(!disc||texture.size>1024*1024||!texture.name.toLowerCase().endsWith('.png'))return json({error:'Disc texture must be PNG, maximum 1 MiB'},400);const sig=new Uint8Array(await texture.slice(0,8).arrayBuffer());if(sig.join(',')!=='137,80,78,71,13,10,26,10')return json({error:'Invalid PNG signature'},400);}
  const id=crypto.randomUUID(),an=id+'.'+ext,tn=hasTexture?id+'.png':null;
  await db.prepare("INSERT INTO tracks(id,title,artist,description,audio_name,texture_name,disc,uploader_id,status) VALUES(?,?,?,?,?,?,?,?,'uploading')").bind(id,title,artist,description,an,tn,disc?1:0,account.user.id).run();
  let stage='audio',upstreamStatus=null;try{let result=await storage(env,'Pending',an,'POST',audio);upstreamStatus=result.status;if(!result.ok)throw Error('storage_rejected');if(tn){stage='texture';result=await storage(env,'Pending',tn,'POST',texture);upstreamStatus=result.status;if(!result.ok)throw Error('storage_rejected');}stage='database';await db.prepare("UPDATE tracks SET status='pending' WHERE id=?").bind(id).run();return json({id,status:'pending'},201);}catch(e){console.error('TC Music submission failed',{id,stage,upstreamStatus,type:e.name});await db.prepare("UPDATE tracks SET status='upload_failed' WHERE id=?").bind(id).run();return json({error:'Storage upload failed; contact staff',id,stage,storage_status:upstreamStatus},502);}
 }
 if(u.pathname==='/api/pending'&&request.method==='GET'){if(!admin)return json({error:'Staff authorization required'},401);const {results}=await db.prepare("SELECT * FROM tracks WHERE status IN ('pending','approving','upload_failed') ORDER BY created_at DESC LIMIT 100").all();return json({tracks:results});}
 const review=/^\/api\/review\/([0-9a-f-]{36})\/(audio|texture)$/.exec(u.pathname);
 if(review&&request.method==='GET'){if(!admin)return json({error:'Staff authorization required'},401);const t=await db.prepare("SELECT * FROM tracks WHERE id=? AND status IN ('pending','approving')").bind(review[1]).first();const name=t?.[review[2]==='audio'?'audio_name':'texture_name'];if(!name)return json({error:'Not found'},404);const r=await storage(env,'Pending',name,'GET');if(!r.ok)return json({error:'File unavailable'},502);return new Response(r.body,{headers:{'Content-Type':r.headers.get('Content-Type')||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
 if(u.pathname==='/api/dash/tracks'&&request.method==='GET'){if(!admin)return json({error:'Staff authorization required'},401);const {results}=await db.prepare("SELECT id,title,artist,status,visibility FROM tracks ORDER BY created_at DESC LIMIT 100").all();return json({tracks:results});}
 if(u.pathname==='/api/dash/visibility'&&request.method==='POST'){if(!admin)return json({error:'Staff authorization required'},401);const d=await request.json();if(typeof d.id!=='string'||!['public','private'].includes(d.visibility))return json({error:'Invalid visibility'},400);const result=await db.prepare("UPDATE tracks SET visibility=? WHERE id=?").bind(d.visibility,d.id).run();return json({ok:true,changes:result.meta.changes});}
 const match=/^\/api\/approve\/([0-9a-f-]{36})$/.exec(u.pathname);
 if(match&&request.method==='POST'){
  if(!admin)return json({error:'Staff authorization required'},401);
  const t=await db.prepare("SELECT * FROM tracks WHERE id=? AND status IN ('pending','approving')").bind(match[1]).first();if(!t)return json({error:'No pending submission'},404);
  await db.prepare("UPDATE tracks SET status='approving' WHERE id=?").bind(t.id).run();
  for(const name of [t.texture_name,t.audio_name].filter(Boolean)){try{if(!(await storage(env,'Pending',name,'MOVE')).ok)return json({error:'Bridge promotion failed; retry after checking bridge',id:t.id},502);}catch{return json({error:'Bridge unavailable; retry approval',id:t.id},502);}}
  await db.prepare("UPDATE tracks SET status='approved' WHERE id=?").bind(t.id).run();return json({id:t.id,status:'approved'});
 }
 return json({error:'Not found'},404);
}

export {api};
