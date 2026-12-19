import {listGeminiModels,generateGemini} from './gemini.mjs';

const validKey=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{20,200}$/.test(value);
const bound=(value,min,max,fallback)=>Number.isFinite(Number(value))?Math.max(min,Math.min(max,Math.round(Number(value)))):fallback;
const color=(value,fallback)=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value:fallback;
const fonts=['Arial, Helvetica, sans-serif',"Georgia, 'Times New Roman', serif",'Verdana, Geneva, sans-serif'];
function reply(res,status,data){
 res.statusCode=status;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('Cache-Control','no-store');
 res.end(JSON.stringify(data));
}
async function openai(key,settings){
 const response=await fetch('https://api.openai.com/v1/responses',{
  method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  signal:AbortSignal.timeout(50000),
  body:JSON.stringify({
   model:process.env.OPENAI_MODEL||'gpt-4.1-mini',store:false,max_output_tokens:6000,
   instructions:'Design a coherent, email-compatible newsletter stylesheet. Include body, table, td, img, p, headings, links, .container, .content-padding and .buttonstyles. Follow the supplied settings. Include a max-width media query only when responsive is true. Return CSS only in the JSON field. No HTML, imports or external URLs.',
   input:JSON.stringify(settings),
   text:{format:{type:'json_schema',name:'email_stylesheet',strict:true,schema:{type:'object',properties:{css:{type:'string'}},required:['css'],additionalProperties:false}}}
  })
 });
 if(!response.ok)throw Object.assign(Error('OpenAI request failed ('+response.status+'). Check your key, model access and quota.'),{status:response.status===429?429:502});
 const data=await response.json();
 if(data.status!=='completed')throw Error('Generation did not complete.');
 const text=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
 return {css:JSON.parse(text).css};
}
export async function handle(req,res,route){
 if(req.method!=='POST')return reply(res,405,{error:'Use POST.'});
 try{
  const origin=new URL(req.headers.origin||'');
  if(origin.host!==req.headers.host||origin.protocol!=='https:'||!req.headers['content-type']?.startsWith('application/json'))
   return reply(res,403,{error:'Use the CSS Studio page.'});
 }catch{return reply(res,403,{error:'Use the CSS Studio page.'})}
 try{
  const geminiKey=req.headers['x-gemini-key'],openaiKey=req.headers['x-openai-key'];
  if(route==='models'){
   if(!validKey(geminiKey))return reply(res,400,{error:'Enter a valid Gemini API key.'});
   return reply(res,200,{models:await listGeminiModels(geminiKey)});
  }
  let input=req.body;
  if(typeof input==='string'||Buffer.isBuffer(input))input=JSON.parse(input.toString());
  if(!input){let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)return reply(res,413,{error:'Request too large.'})}input=JSON.parse(body)}
  if(!input||typeof input.brief!=='string'||!input.brief.trim())return reply(res,400,{error:'A design brief is required.'});
  const settings={
   brief:input.brief.slice(0,2000),width:bound(input.width,320,900,600),size:bound(input.size,10,32,16),
   padding:bound(input.padding,0,60,16),font:fonts.includes(input.font)?input.font:fonts[0],
   text:color(input.text,'#222222'),accent:color(input.accent,'#245ce0'),
   breakpoint:bound(input.breakpoint,320,768,480),responsive:input.responsive===true
  };
  let result;
  if(input.provider==='gemini'){
   if(!validKey(geminiKey))return reply(res,400,{error:'Enter a valid Gemini API key.'});
   result=await generateGemini(geminiKey,settings,input.model,input.fallback===true);
  }else if(input.provider==='openai'){
   if(!validKey(openaiKey))return reply(res,400,{error:'Enter a valid OpenAI API key.'});
   result=await openai(openaiKey,settings);
  }else return reply(res,400,{error:'Choose an AI provider.'});
  if(typeof result.css!=='string'||!result.css.trim()||result.css.length>50000||/[<>]|@import\b|url\s*\(/i.test(result.css))
   return reply(res,502,{error:'The provider returned unusable CSS.'});
  return reply(res,200,result);
 }catch(error){
  return reply(res,error.status||502,{error:error.status?error.message:'AI generation failed. Check provider access or try again.'});
 }
}
