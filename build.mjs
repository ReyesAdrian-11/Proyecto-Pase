import {copyFileSync, mkdirSync} from 'node:fs'
mkdirSync('dist', {recursive: true})
for(const file of ["index.html", "LICENSE", "dashboard.js", "dashboard.css", "csv.js", "store.js", "generador.html", "qrcode.js", "THIRD_PARTY_NOTICES.md"]) copyFileSync(file,'dist/'+file)
