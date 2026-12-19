/**
 * Barbearias novas nascem no plano SIMPLES.
 * O campo billing_plan (select simples|completo) é required sem default no
 * banco; sem este hook, toda criação de organização falharia com "Cannot be
 * blank". O dono do sistema pode migrar a org para Completo depois,
 * em Configurações → Plano da Barbearia.
 */
onRecordCreateRequest((e) => {
  const current = e.record.getString('billing_plan')
  if (!current) {
    e.record.set('billing_plan', 'simples')
  }
  e.next()
}, 'organizations')
