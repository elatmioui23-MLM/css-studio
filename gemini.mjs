const base='https://generativelanguage.googleapis.com/v1beta';
const failure=(status,message)=>Object.assign(new Error(message),{status});
const headers=key=>({'x-goog-api-key':key,'Content-Type':'application/json'});

function rank(name){
  const n=name.toLowerCase();
  const family=/pro|carbon|neon/.test(n)?0:/flash(?!-lite)|helium/.test(n)?1:2;
  const version=Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1]||0);
  return family*100-version;
}
export async function listGeminiModels(key){
  let token='',models=[];
  for(let page=0;page<5;page++){
    const url=new URL(base+'/models');
    url.searchParams.set('pageSize','1000');
    if(token)url.searchParams.set('pageToken',token);
    let response;
    try{response=await fetch(url,{headers:headers(key),signal:AbortSignal.timeout(30000)})}
    catch{throw failure(502,'Could not connect to Gemini.')}
    if(!response.ok)throw failure(response.status===429?429:502,'Gemini model lookup failed ('+response.status+'). Check the key and project access.');
    const data=await response.json();
    for(const m of data.models||[]){
      const name=String(m.name||'').replace(/^models\//,'');
      if(/^gemini-[a-z0-9.-]+$/.test(name)&&m.supportedGenerationMethods?.includes('generateContent')&&
        !/image|audio|tts|live|embedding|robotics|video|veo|native|computer-use|preview|experimental|exp\b/.test(name)){
        models.push(name);
      }
    }
    token=data.nextPageToken||'';if(!token)break;
  }
  return [...new Set(models)].sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
}
export async function generateGemini(key,settings,preferred,fallback){
  const available=await listGeminiModels(key);
  if(!available.length)throw failure(503,'No compatible Gemini text models were listed for this project.');
  if(preferred&&!available.includes(preferred))throw failure(400,'The selected model is unavailable. Reconnect Gemini.');
  const order=[...(preferred?[preferred]:[]),...available.filter(x=>x!==preferred)];
  const candidates=order.slice(0,fallback?4:1);
  const tried=[];
  for(const model of candidates){
    tried.push(model);
    let response;
    try{
      response=await fetch(base+'/models/'+model+':generateContent',{
        method:'POST',headers:headers(key),signal:AbortSignal.timeout(120000),
        body:JSON.stringify({
          contents:[{role:'user',parts:[{text:'Design a coherent email newsletter CSS stylesheet using these settings. Return CSS in the JSON css field. Include body, table, td, img, p, headings, links, .container, .content-padding and .buttonstyles. Prefer email-compatible CSS. Include a max-width media query only if responsive is true. No HTML, markdown, imports or external URLs.\n'+JSON.stringify(settings)}]}],
          generationConfig:{responseMimeType:'application/json',responseSchema:{type:'OBJECT',properties:{css:{type:'STRING'}},required:['css']},maxOutputTokens:4096}
        })
      });
    }catch{throw failure(502,'Gemini connection timed out or failed.')}
    if(!response.ok){
      if(fallback&&[404,429,500,503].includes(response.status))continue;
      throw failure(response.status===429?429:502,'Gemini generation failed ('+response.status+'). Check project access and quota.');
    }
    const data=await response.json(),candidate=data.candidates?.[0];
    if(candidate?.finishReason!=='STOP')throw failure(502,'Gemini did not complete the stylesheet.');
    const text=(candidate.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');
    let css;
    try{css=JSON.parse(text).css}catch{throw failure(502,'Gemini returned an invalid stylesheet response.')}
    if(typeof css!=='string'||!css.trim()||css.length>50000||/[<>]|@import\b|url\s*\(/i.test(css))
      throw failure(502,'Gemini returned unusable CSS.');
    return {css,model,tried};
  }
  throw failure(429,'Available models are busy, unavailable or over quota. Try again later. Models tried: '+tried.join(', '));
}
