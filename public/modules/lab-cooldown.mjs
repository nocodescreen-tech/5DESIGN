// Respect app cooldowns without retrying provider, IP, or unrelated failures.
export async function requestLabWithCooldown(request,{budget,active=()=>true,onWait=()=>{},sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 try{return await request();}
 catch(error){
  const seconds=error?.retryAfterSeconds;
  if(error?.status!==429||error.code!=='APP_AI_RATE_LIMIT'||!Number.isInteger(seconds)||seconds<1||seconds>60||!budget||budget.remaining<=0||!active())throw error;
  budget.remaining--;onWait(seconds);
  await sleep(seconds*1000+250);
  if(!active())throw error;
  return request();
 }
}
