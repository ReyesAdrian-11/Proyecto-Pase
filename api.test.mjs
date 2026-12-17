import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {example,invalidExample} from './server/domain.mjs'
import handler from './api/workspace.js'
import checkinHandler from './api/checkin.js'

async function start(t,fn){
  const server=createServer(fn)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  return 'http://127.0.0.1:'+server.address().port
}

test('La API valida la petición y envía a Supabase la revisión y el espacio de cada sesión',async t=>{
  const data=new Map()
  process.env.SUPABASE_PUBLISHABLE_KEY='test-key'
  process.env.SUPABASE_URL=await start(t,async(req,res)=>{
    const id=req.headers['x-workspace']
    if(!/^[a-f0-9]{64}$/.test(id)||req.headers.apikey!=='test-key'||req.url!=='/rest/v1/rpc/is505_pase'){
      res.writeHead(400);res.end('{}');return
    }
    const chunks=[]
    for await(const c of req)chunks.push(c)
    const {expected,payload}=JSON.parse(Buffer.concat(chunks).toString())
    const current=data.get(id)||{revision:0,data:null}
    if(payload) {
      if(current.revision!==expected){res.end('{"conflict":true}');return}
      data.set(id,{revision:expected+1,data:payload})
    }
    res.end(JSON.stringify(data.get(id)||current))
  })
  const url=await start(t,handler)+'/api/workspace'
  const first=await fetch(url)
  assert.deepEqual(await first.json(),{revision:0,data:null})
  const cookie=first.headers.get('set-cookie').split(';')[0]
  const send=(revision,record)=>fetch(url,{method:'PUT',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({revision,data:record})})
  assert.equal((await send(0,invalidExample)).status,422)
  assert.equal(data.size,0)
  assert.equal((await send(0,example)).status,200)
  assert.equal((await send(0,example)).status,409)
  const read=()=>fetch(url,{headers:{cookie}}).then(r=>r.json())
  assert.deepEqual(await read(),{revision:1,data:example})
  assert.deepEqual(await (await fetch(url)).json(),{revision:0,data:null})
  const empty=Object.fromEntries(Object.keys(example).map(k=>[k,[]]))
  assert.equal((await send(1,empty)).status,200)
  assert.deepEqual(await read(),{revision:2,data:empty})
})

test('El endpoint de ingreso devuelve éxito una vez y rechaza el segundo intento',async t=>{
  let used=false
  process.env.SUPABASE_PUBLISHABLE_KEY='test-key'
  process.env.SUPABASE_URL=await start(t,async(req,res)=>{
    if(req.url!=='/rest/v1/rpc/is505_pase_check_in'||req.headers.apikey!=='test-key'||!req.headers['x-workspace']){
      res.writeHead(400);res.end('{}');return
    }
    const chunks=[]
    for await(const c of req)chunks.push(c)
    const body=JSON.parse(Buffer.concat(chunks).toString())
    assert.equal(body.p_event_id,'e1')
    assert.equal(body.p_ticket_code,'PASE-PRUEBA')
    if(used){res.end(JSON.stringify({status:'already_used',revision:2}));return}
    used=true
    res.end(JSON.stringify({status:'checked_in',revision:2}))
  })
  const url=await start(t,checkinHandler)+'/api/checkin'
  const cookie='proyecto='+'c'.repeat(64)
  const send=()=>fetch(url,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({eventId:'e1',code:'pase-prueba'})})
  const first=await send()
  assert.equal(first.status,200)
  assert.equal((await first.json()).status,'checked_in')
  const second=await send()
  assert.equal(second.status,409)
  assert.match((await second.json()).error,/ya se utilizó/i)
})
