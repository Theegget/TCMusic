const ACCOUNTS="https://accounts.theegget.com";
const REDIRECT="https://music.theegget.com/oauth/callback";
const json=(v,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
export async function identity(request,env){
 const token=request.headers.get("Authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
 if(!token)return {error:json({error:"Sign in with TC first."},401)};
 if(!env.TC)return {error:json({error:"TC Accounts database not configured."},503)};
 try{
 const response=await fetch(ACCOUNTS+"/oauth/userinfo",{headers:{Authorization:"Bearer "+token,Accept:"application/json"},redirect:"error",cf:{cacheTtl:0}});
 if(!response.ok)return {error:json({error:"TC sign-in could not be verified."},response.status>=500?503:401)};
 const data=await response.json(),id=Number(data.sub);
 if(!Number.isSafeInteger(id)||id<1)return {error:json({error:"Invalid TC identity."},401)};
 const user=await env.TC.prepare("SELECT id,username,status,role FROM users WHERE id=?").bind(id).first();
 if(!user||user.status!=="active"||Number(user.role)<1||!Number.isFinite(Number(user.role)))return {error:json({error:"Account unavailable."},403)};
 return {user:{id:user.id,username:user.username}};
 }catch{return {error:json({error:"TC Accounts unavailable."},503)};}
}
export async function auth(request,env,u){
 if(u.pathname==="/api/auth/config"&&request.method==="GET")return env.TC_MUSIC_CLIENT_ID?json({client_id:env.TC_MUSIC_CLIENT_ID,redirect_uri:REDIRECT}):json({error:"TC Music sign-in is not configured."},503);
 if(u.pathname==="/api/auth/me"&&request.method==="GET"){const a=await identity(request,env);return a.error||json({user:a.user});}
 if(u.pathname==="/api/auth/token"&&request.method==="POST"){
 if(!env.TC_MUSIC_CLIENT_ID)return json({error:"TC Music sign-in is not configured."},503);
 const size=Number(request.headers.get("Content-Length"));if(size>8192)return json({error:"Invalid request."},400);
 try{const f=await request.json();if(typeof f.code!=="string"||f.code.length>2048||typeof f.verifier!=="string"||!/^[A-Za-z0-9._~-]{43,128}$/.test(f.verifier))return json({error:"Invalid authorization request."},400);
 const body=new URLSearchParams({grant_type:"authorization_code",code:f.code,code_verifier:f.verifier,client_id:env.TC_MUSIC_CLIENT_ID,redirect_uri:REDIRECT});
 const r=await fetch(ACCOUNTS+"/oauth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Accept:"application/json"},body,redirect:"error"});
 const d=await r.json();if(!r.ok||typeof d.access_token!=="string")return json({error:"TC sign-in failed."},r.status>=500?503:401);
 return json({access_token:d.access_token});
 }catch{return json({error:"TC sign-in unavailable."},503);}
 }
 return json({error:"Not found"},404);
}
