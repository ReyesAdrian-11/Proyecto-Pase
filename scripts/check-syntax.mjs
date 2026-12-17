import {spawnSync} from 'node:child_process'

const files=[
  'api/workspace.js','api/checkin.js','server/db.mjs','server/domain.mjs',
  'server/local.mjs','store.js','dashboard.js','build.mjs'
]
for(const file of files){
  const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'})
  if(result.status!==0){
    process.stderr.write(result.stderr||result.stdout)
    process.exit(result.status||1)
  }
}
console.log(`Sintaxis correcta en ${files.length} archivos JavaScript.`)
