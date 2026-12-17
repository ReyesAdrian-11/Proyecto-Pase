const escapeCsv = value => {
  const text = String(value ?? '')
  const safe = /^[\t\r\n ]*[=+\-@]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function ticketsToCsv(tickets, eventName) {
  const rows = [
    ['Evento', 'Participante', 'Código de entrada', 'Estado'],
    ...tickets.map(ticket => [
      eventName,
      ticket.name,
      ticket.code,
      ticket.checkedIn ? 'Ingresó' : 'Pendiente'
    ])
  ]
  return '\uFEFF' + rows.map(row => row.map(escapeCsv).join(',')).join('\r\n') + '\r\n'
}
