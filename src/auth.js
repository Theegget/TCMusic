const ACCOUNTS="https://accounts.theegget.com";
const REDIRECT="https://music.theegget.com/oauth/callback";
const json=(v,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
export async function identity(request,env){
 const token=request.headers.get("Authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
 if(!token)return {error:json({error:"Sign in with TC first."},401)};

 try{
 const options={method:"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json","Cache-Control":"no-store"},redirect:"manual"};
 let endpoint=new URL("/oauth/userinfo",ACCOUNTS);
 let response=await fetch(endpoint.href,options);
 if(response.status>=300&&response.status<400){
   const location=response.headers.get("Location");
   const next=location?new URL(location,endpoint):null;
   console.warn("TC OAuth userinfo redirect",{status:response.status,sameOrigin:next?.origin===endpoint.origin,path:next?.origin===endpoint.origin?next.pathname:undefined});
   if(!next||next.origin!==endpoint.origin||!/^\/oauth\/userinfo\/?$/.test(next.pathname))return {error:json({error:"TC Accounts returned an unexpected identity redirect."},502)};
   response=await fetch(next.href,options);
 }
 console.log("TC OAuth userinfo response",{status:response.status});
 if(!response.ok)return {error:json({error:"TC sign-in could not be verified (HTTP "+response.status+")."},response.status>=500?503:401)};
 const data=await response.json(),id=Number(data.sub);
 if(!Number.isSafeInteger(id)||id<1)return {error:json({error:"Invalid TC identity."},401)};
 if(data.status!==undefined&&data.status!=="active"||data.role===0||data.role==="0"||data.role==="banned")return {error:json({error:"Account unavailable."},403)};
 const username=data.preferred_username||data.username||data.name;
 if(typeof username!=="string"||!username.trim()){console.error("TC OAuth userinfo missing username");return {error:json({error:"TC Accounts did not provide a username."},502)};}
 return {user:{id,username}};
 }catch(e){console.error("TC OAuth userinfo failed",{type:e.name,reason:String(e.message||"").split(token).join("[redacted]").replace(/Bearer\\s+\\S+/gi,"[redacted]").slice(0,240)});return {error:json({error:"TC Accounts unavailable during identity verification."},503)};}
}
export async function auth(request,env,u){
 if(u.pathname==="/api/auth/config"&&request.method==="GET")return env.TC_MUSIC_CLIENT_ID?json({client_id:env.TC_MUSIC_CLIENT_ID,redirect_uri:REDIRECT}):json({error:"TC Music sign-in is not configured."},503);
 if(u.pathname==="/api/auth/me"&&request.method==="GET"){const a=await identity(request,env);return a.error||json({user:a.user});}
 if(u.pathname==="/api/auth/token"&&request.method==="POST"){
 if(!env.TC_MUSIC_CLIENT_ID)return json({error:"TC Music sign-in is not configured."},503);
 const size=Number(request.headers.get("Content-Length"));if(size>8192)return json({error:"Invalid request."},400);
 try{const f=await request.json();if(typeof f.code!=="string"||f.code.length>2048||typeof f.verifier!=="string"||!/^[A-Za-z0-9._~-]{43,128}$/.test(f.verifier))return json({error:"Invalid authorization request."},400);
 const body=new URLSearchParams({grant_type:"authorization_code",code:f.code,code_verifier:f.verifier,client_id:env.TC_MUSIC_CLIENT_ID,redirect_uri:REDIRECT});
 let r;
 try {r=await fetch(ACCOUNTS+"/oauth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Accept:"application/json"},body:body.toString(),redirect:"manual"});}catch(e){console.error("TC OAuth token fetch failed",{type:e.name});return json({error:"TC Accounts token endpoint could not be reached."},503);}
 console.log("TC OAuth token response",{status:r.status,contentType:r.headers.get("Content-Type")});
 if(r.status>=300&&r.status<400){console.error("TC OAuth token endpoint returned a redirect",{status:r.status});return json({error:"TC Accounts token endpoint returned an unexpected redirect."},502);}
 const d=await r.json().catch(()=>null);
 if(!d){console.error("TC OAuth token response was not JSON",{status:r.status});return json({error:"TC Accounts returned a non-JSON token response (HTTP "+r.status+")."},502);}
 if(!r.ok||typeof d.access_token!=="string"){const allowed=["invalid_request","invalid_client","invalid_grant","unauthorized_client","unsupported_grant_type","invalid_scope","server_error","temporarily_unavailable"];const reason=allowed.includes(d.error)?d.error:"unexpected_token_response";console.error("TC OAuth exchange rejected",{status:r.status,reason});return json({error:"TC sign-in failed: "+reason+" (HTTP "+r.status+")."},r.status>=500?503:401);}
 console.log("TC OAuth token exchange succeeded");
 return json({access_token:d.access_token});
 }catch(e){console.error("TC OAuth token request processing failed",{type:e.name});return json({error:"TC sign-in request processing failed."},503); }
 }
 return json({error:"Not found"},404);
}
