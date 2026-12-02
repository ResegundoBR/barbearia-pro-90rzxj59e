// TEMPORÁRIO — rota de autovalidação do hook de sobreposição de agendamentos.
// Cria o cenário real (2 agendamentos 15:00, mesmo barbeiro, org Laboratório),
// confirma que o segundo é recusado com a mensagem PT-BR e limpa os registros.
// SERÁ REMOVIDO após a validação.
routerAdd('POST', '/backend/v1/test-overlap', (e) => {
  const results = []
  const ORG = 'qwc9rf8564p8pev' // Laboratório (org de testes)
  const DAY = '2031-01-05 00:00:00.000Z'
  const TEST_BARBER_ID = 'awmrgg7owuy9uu9' // Luiz França
  const TEST_CLIENT_ID = 'coh94tquw4b7ui7' // Anderson (Demo)
  const TEST_SERVICE_ID = 'z1ysp861ylum31d' // Cabelo

  const collection = $app.findCollectionByNameOrId('appointments')
  const mk = (clientName) => {
    const rec = new Record(collection)
    rec.set('organization_id', ORG)
    rec.set('barber_id', TEST_BARBER_ID)
    rec.set('client_id', TEST_CLIENT_ID)
    rec.set('service_id', TEST_SERVICE_ID)
    rec.set('date', DAY)
    rec.set('time', '15:00')
    rec.set('end_time', '15:30')
    rec.set('status', 'Confirmado')
    rec.set('price', 0)
    return rec
  }

  // 1) criação OK
  try {
    const a1 = mk('teste-overlap-1')
    $app.save(a1)
    results.push({ step: 'criar_1', ok: true, id: a1.id })
  } catch (err) {
    results.push({ step: 'criar_1', ok: false, error: String(err) })
    return e.json(500, { results })
  }

  // 2) segundo no MESMO horário — deve ser RECUSADO
  try {
    const a2 = mk('teste-overlap-2')
    $app.save(a2)
    results.push({ step: 'criar_2', ok: true, id: a2.id, bloq: false })
  } catch (err) {
    results.push({ step: 'criar_2', ok: false, error: String(err), bloq: true })
  }

  // 3) edição do próprio registro (sem mudança) — não deve conflitar consigo mesmo
  try {
    const a1 = $app.findRecordById('appointments', results[0].id)
    $app.save(a1)
    results.push({ step: 'editar_proprio', ok: true })
  } catch (err) {
    results.push({ step: 'editar_proprio', ok: false, error: String(err) })
  }

  // 4) cancelar o 2º registro não deve ser possível — ele nem existe; em vez disso:
  //    mudar status do 1º para Cancelado e tentar criar o 2º de novo — deve PASSAR agora
  try {
    const a1 = $app.findRecordById('appointments', results[0].id)
    a1.set('status', 'Cancelado')
    $app.save(a1)
    const a3 = mk('teste-overlap-3')
    $app.save(a3)
    results.push({ step: 'criar_apos_cancelamento', ok: true, id: a3.id })
  } catch (err) {
    results.push({ step: 'criar_apos_cancelamento', ok: false, error: String(err) })
  }

  // limpeza
  for (const r of results) {
    if (r.id) {
      try {
        $app.delete($app.findRecordById('appointments', r.id))
      } catch (err) {
        console.error('falha ao limpar registro de teste', r.id, String(err))
      }
    }
  }
  return e.json(200, { results })
})
