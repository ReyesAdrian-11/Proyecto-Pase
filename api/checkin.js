import { createHash } from 'node:crypto'
import { checkIn } from '../server/db.mjs'

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'private, no-store')
  const reply = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)) }
  const fail = (status, error) => reply(status, {error})
  if(req.method!=='POST'){
    res.setHeader('Allow','POST')
    return fail(405,'Método no admitido.')
  }
  if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'Origen no admitido.')
  const token=(req.headers.cookie||'').match(/(?:^|;\s*)proyecto=([a-f0-9]{64})(?:;|$)/)?.[1]
  if(!token)return fail(401,'Abre la aplicación antes de validar una entrada.')
  let body
  try{
    if(Number(req.headers['content-length'])>4096)return fail(413,'Se superó el tamaño permitido.')
    if(req.body!==undefined)body=typeof req.body==='string'?JSON.parse(req.body):req.body
    else{
      const chunks=[]
      let size=0
      for await(const part of req){
        size+=part.length
        if(size>4096)return fail(413,'Se superó el tamaño permitido.')
        chunks.push(part)
      }
      body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    }
    if(!body||JSON.stringify(body).length>4096) return fail(400,'Revisa el contenido.')
  }catch{return fail(400,'JSON inválido.')}
  const id=createHash('sha256').update(token).digest('hex')
  try{
    const result=await checkIn(id,body.eventId,body.code)
    if(result.status==='already_used')return reply(409,{error:'Esta entrada ya se utilizó. Se rechazó el segundo ingreso.',...result})
    if(result.status==='not_found')return reply(404,{error:'El código no corresponde a este evento.',...result})
    return reply(200,result)
  }catch(e){
    if(e.status===422)return fail(422,e.message)
    console.error('Error de registro de ingreso',e.name)
    return fail(503,'No se pudo registrar el ingreso en la base de datos.')
  }
}
