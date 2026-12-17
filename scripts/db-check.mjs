import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomBytes, randomUUID} from 'node:crypto'

const databaseUrl=process.env.TEST_DATABASE_URL
if(!databaseUrl) throw new Error('Define TEST_DATABASE_URL con una base PostgreSQL desechable para ejecutar esta prueba.')

function sqlString(value){return "'"+value.replaceAll("'","''")+"'"}
function psql(sql){
  const child=spawn(process.env.PSQL_BIN||'psql',[
    '--no-psqlrc','--quiet','--tuples-only','--no-align','--set','ON_ERROR_STOP=1','--dbname',databaseUrl
  ],{stdio:['pipe','pipe','pipe']})
  let stdout='',stderr=''
  let firstJsonResolve
  const firstJson=new Promise(resolve=>{firstJsonResolve=resolve})
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  child.stdout.on('data',chunk=>{
    stdout+=chunk
    const match=stdout.match(/\{[^\r\n]*"status"[^\r\n]*\}/)
    if(match) firstJsonResolve(match[0])
  })
  child.stderr.on('data',chunk=>{stderr+=chunk})
  child.stdin.end(sql)
  const done=new Promise((resolve,reject)=>{
    child.on('error',reject)
    child.on('close',code=>resolve({code,stdout:stdout.trim(),stderr:stderr.trim()}))
  })
  return {firstJson,done}
}
async function query(sql){
  const result=await psql(sql).done
  if(result.code!==0)throw new Error(`psql falló (${result.code}): ${result.stderr}`)
  return result.stdout
}
const workspace=randomBytes(32).toString('hex')
const eventId='ci-event-'+randomUUID()
const code='PASE-CI-'+randomUUID().replaceAll('-','').toUpperCase()
const payload=JSON.stringify({
  events:[{id:eventId,name:'Evento CI',date:'2026-12-17',capacity:1}],
  tickets:[{id:'ci-ticket-'+randomUUID(),eventId,name:'Invitado de prueba',code,checkedIn:false}]
})
const session=`SET LOCAL ROLE anon;\nSET LOCAL request.headers = '{"x-workspace":"${workspace}"}';\n`
await query(`BEGIN;\n${session}SELECT public.is505_pase(0,${sqlString(payload)}::jsonb);\nCOMMIT;`)

const first=psql(`BEGIN;\n${session}SELECT public.is505_pase_check_in(${sqlString(eventId)},${sqlString(code)});\nSELECT pg_sleep(1);\nCOMMIT;`)
const firstJson=JSON.parse(await first.firstJson)
assert.equal(firstJson.status,'checked_in','La primera lectura debe registrar el ingreso.')
const second=psql(`BEGIN;\n${session}SELECT public.is505_pase_check_in(${sqlString(eventId)},${sqlString(code)});\nCOMMIT;`)
const secondJson=JSON.parse(await second.firstJson)
assert.equal(secondJson.status,'already_used','Una segunda solicitud concurrente debe ser rechazada.')
const [firstDone,secondDone]=await Promise.all([first.done,second.done])
assert.equal(firstDone.code,0,firstDone.stderr)
assert.equal(secondDone.code,0,secondDone.stderr)

const stored=JSON.parse(await query(`BEGIN;\n${session}SELECT public.is505_pase(null,null);\nCOMMIT;`))
assert.equal(stored.data.tickets.find(ticket=>ticket.code===code)?.checkedIn,true)
const reset=JSON.stringify({...JSON.parse(payload),tickets:[{...JSON.parse(payload).tickets[0],checkedIn:false}]})
const attemptedReset=await psql(`BEGIN;\n${session}SELECT public.is505_pase(${stored.revision},${sqlString(reset)}::jsonb);\nCOMMIT;`).done
assert.notEqual(attemptedReset.code,0,'La API de guardado no debe permitir revertir una entrada utilizada.')
console.log('PostgreSQL: primer ingreso aceptado, segundo concurrente rechazado y reversión bloqueada.')
