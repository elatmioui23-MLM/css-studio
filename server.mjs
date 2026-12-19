import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { listGeminiModels, generateGemini } from './gemini.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||4174);
const model=process.env.OPENAI_MODEL||'gpt-6.3-astra';
const json=(res,status,data)=>{
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
};
const bounded=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.round(Number(v)))):fallback;
const hex=(v,fallback)=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v)?v:fallback;
const fonts=['Arial, Helvetica, sans-serif',"Georgia, 'Times New Roman', serif",'Verdana, Geneva, sans-serif'];

const server=http.createServer(async(req,res)=>{
  try{
    const hosts=['127.0.0.1:'+port,'localhost:'+port];
    if(!hosts.includes(req.headers.host))return json(res,400,{error:'Invalid host.'});
    if(req.method==='GET'&&(req.url==='/'||req.url==='/index.html')){
      const html=await readFile(path.join(root,'index.html'));
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return;
    }
    if(req.method!=='POST'||!['/api/generate','/api/gemini/models'].includes(req.url))return json(res,404,{error:'Not found.'});
    if(req.headers.origin!=='http://'+req.headers.host||!req.headers['content-type']?.startsWith('application/json'))
      return json(res,403,{error:'Use the local CSS Studio page.'});
    const geminiKey=req.headers['x-gemini-key'];
    const validGemini=typeof geminiKey==='string'&&/^[A-Za-z0-9_-]{20,200}$/.test(geminiKey);
    if(req.url==='/api/gemini/models'){
      if(!validGemini)return json(res,400,{error:'Enter a valid Gemini API key.'});
      try{return json(res,200,{models:await listGeminiModels(geminiKey)})}
      catch(e){return json(res,e.status||502,{error:e.message})}
    }
    let body='';
    for await(const chunk of req){body+=chunk;if(body.length>16000)return json(res,413,{error:'Request too large.'})}
    let input;
    try{input=JSON.parse(body)}catch{return json(res,400,{error:'Invalid JSON.'})}
    if(typeof input.brief!=='string'||!input.brief.trim())return json(res,400,{error:'A design brief is required.'});
    const settings={
      brief:input.brief.slice(0,2000),width:bounded(input.width,320,900,600),
      size:bounded(input.size,10,32,16),padding:bounded(input.padding,0,60,16),
      font:fonts.includes(input.font)?input.font:fonts[0],text:hex(input.text,'#222222'),
      accent:hex(input.accent,'#245ce0'),breakpoint:bounded(input.breakpoint,320,768,480),
      responsive:input.responsive===true
    };
    if(input.provider==='gemini'){
      if(!validGemini)return json(res,400,{error:'Enter a valid Gemini API key.'});
      try{
        const result=await generateGemini(geminiKey,settings,input.model,input.fallback===true);
        return json(res,200,result);
      }catch(e){return json(res,e.status||502,{error:e.message})}
    }
    if(!process.env.OPENAI_API_KEY)return json(res,503,{error:'Set OPENAI_API_KEY before starting the server.'});
    const response=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(120000),
      body:JSON.stringify({
        model,store:false,max_output_tokens:6000,
        instructions:'You are an email CSS designer. Produce only CSS in the requested JSON field. Design a coherent, readable newsletter stylesheet using the supplied settings. Include body, table, td, img, p, headings, links, .container, .content-padding and .buttonstyles rules. Prefer email-compatible CSS and simple selectors. Include a max-width media query only when responsive is true. Use the supplied colors, font and sizing. Do not include HTML, imports, external URLs, scripts or markdown.',
        input:JSON.stringify(settings),
        text:{format:{type:'json_schema',name:'email_stylesheet',strict:true,schema:{type:'object',properties:{css:{type:'string'}},required:['css'],additionalProperties:false}}}
      })
    });
    const data=await response.json();
    if(!response.ok)return json(res,502,{error:'OpenAI API request failed ('+response.status+'). Check your API key, model access and quota.'});
    if(data.status!=='completed')return json(res,502,{error:'Generation did not complete. Try again.'});
    const text=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
    let css;
    try{css=JSON.parse(text).css}catch{return json(res,502,{error:'The model did not return a stylesheet.'})}
    if(typeof css!=='string'||!css.trim()||css.length>50000||/[<>]|@import\b|url\s*\(/i.test(css))
      return json(res,502,{error:'The generated CSS was not usable. Try another brief.'});
    return json(res,200,{css});
  }catch{return json(res,502,{error:'Unable to complete the request. Check the local server and API connection.'})}
});
server.listen(port,'127.0.0.1',()=>console.log('CSS Studio: http://127.0.0.1:'+port));
