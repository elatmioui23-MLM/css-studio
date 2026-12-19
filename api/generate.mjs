import {handle} from '../ai-service.mjs';
export default function handler(req,res){
 const route=new URL(req.url,'https://localhost').searchParams.get('route');
 return handle(req,res,route==='models'?'models':'generate');
}
