import test from 'node:test'
import assert from 'node:assert/strict'
import { ticketsToCsv } from './csv.js'

test('exports ticket data with quoted CSV columns and Spanish status', () => {
  const csv = ticketsToCsv([
    {name:'Ana "A"', code:'PASE-123', checkedIn:true},
    {name:'Luis, B', code:'PASE-456', checkedIn:false}
  ], 'Evento, Demo')

  assert.equal(csv,
    '\uFEFF"Evento","Participante","Código de entrada","Estado"\r\n' +
    '"Evento, Demo","Ana ""A""","PASE-123","Ingresó"\r\n' +
    '"Evento, Demo","Luis, B","PASE-456","Pendiente"\r\n')
})

test('prefixes spreadsheet formulas in exported text fields', () => {
  const csv = ticketsToCsv([
    {name:'=HYPERLINK("https://example.invalid")', code:'PASE-1', checkedIn:false}
  ], 'Demo')

  assert.match(csv, /"'=HYPERLINK\(""https:\/\/example\.invalid""\)"/)
})
