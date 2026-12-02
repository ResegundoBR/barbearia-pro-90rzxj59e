// Bloqueia criação/edição de agendamento com sobreposição de horário
// para o mesmo barbeiro na mesma organização (date + time + end_time).
// Status "Cancelado" e "FALTOU" não contam como ocupados; em edição o
// próprio registro é ignorado.
onRecordCreate((e) => {
  const apt = e.record
  const barberId = apt.getString('barber_id')
  const day = (apt.getString('date') || '').split(' ')[0]
  const toMin = (hhmm) => {
    const parts = String(hhmm || '').split(':')
    const h = parseInt(parts[0], 10)
    const m = parseInt(parts[1], 10)
    if (isNaN(h) || isNaN(m)) return null
    return h * 60 + m
  }
  const start = toMin(apt.getString('time'))
  const end = toMin(apt.getString('end_time'))

  if (!barberId || !day || start === null || end === null) return e.next()
  if (end <= start) return e.next() // validação de duração não é responsabilidade deste hook

  const status = apt.getString('status')
  if (status === 'Cancelado' || status === 'FALTOU') return e.next()

  const orgId = apt.getString('organization_id')
  const existing = $app.findRecordsByFilter(
    'appointments',
    `barber_id='${barberId}' && date>='${day} 00:00:00' && date<='${day} 23:59:59' && id!='${apt.id}'`,
    '',
    500,
    0,
  )

  for (let i = 0; i < existing.length; i++) {
    const other = existing[i]
    const oStatus = other.getString('status')
    if (oStatus === 'Cancelado' || oStatus === 'FALTOU') continue
    if (orgId && other.getString('organization_id') !== orgId) continue

    const oStart = toMin(other.getString('time'))
    const oEnd = toMin(other.getString('end_time'))
    if (oStart === null || oEnd === null) continue

    if (start < oEnd && oStart < end) {
      throw new BadRequestError(
        `Este barbeiro já possui um agendamento das ${other.getString('time')} às ${other.getString('end_time')} neste dia.`,
      )
    }
  }
  return e.next()
}, 'appointments')

onRecordUpdate((e) => {
  const apt = e.record
  const barberId = apt.getString('barber_id')
  const day = (apt.getString('date') || '').split(' ')[0]
  const toMin = (hhmm) => {
    const parts = String(hhmm || '').split(':')
    const h = parseInt(parts[0], 10)
    const m = parseInt(parts[1], 10)
    if (isNaN(h) || isNaN(m)) return null
    return h * 60 + m
  }
  const start = toMin(apt.getString('time'))
  const end = toMin(apt.getString('end_time'))

  if (!barberId || !day || start === null || end === null) return e.next()
  if (end <= start) return e.next()

  const status = apt.getString('status')
  if (status === 'Cancelado' || status === 'FALTOU') return e.next()

  const orgId = apt.getString('organization_id')
  const excludeId = apt.original().id
  const existing = $app.findRecordsByFilter(
    'appointments',
    `barber_id='${barberId}' && date>='${day} 00:00:00' && date<='${day} 23:59:59' && id!='${excludeId}'`,
    '',
    500,
    0,
  )

  for (let i = 0; i < existing.length; i++) {
    const other = existing[i]
    const oStatus = other.getString('status')
    if (oStatus === 'Cancelado' || oStatus === 'FALTOU') continue
    if (orgId && other.getString('organization_id') !== orgId) continue

    const oStart = toMin(other.getString('time'))
    const oEnd = toMin(other.getString('end_time'))
    if (oStart === null || oEnd === null) continue

    if (start < oEnd && oStart < end) {
      throw new BadRequestError(
        `Este barbeiro já possui um agendamento das ${other.getString('time')} às ${other.getString('end_time')} neste dia.`,
      )
    }
  }
  return e.next()
}, 'appointments')
