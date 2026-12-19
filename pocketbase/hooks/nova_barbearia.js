/**
 * POST /backend/v1/nova-barbearia
 * Fluxo do DONO DO SISTEMA (Reginaldo/Alisson): cria uma nova organização
 * (barbearia) com o billing_plan escolhido e o primeiro usuário Admin/dono
 * dela, devolvendo o link de primeiro acesso (/reset-password?token=...).
 *
 * O token é um JWT de password-reset gerado server-side (record.newPasswordResetToken()),
 * o mesmo tipo que o PocketBase envia por e-mail — como o e-mail ainda não
 * está conectado a um provedor, o link é exibido na tela para cópia manual.
 */
routerAdd(
  'POST',
  '/backend/v1/nova-barbearia',
  (e) => {
    const auth = e.auth
    if (!auth) throw new UnauthorizedError('Não autenticado.')

    const SYSTEM_OWNERS = ['reginaldo.segundo@planagroup.com.br', 'alissonmayer7@gmail.com']
    const isOwner = SYSTEM_OWNERS.includes(auth.getString('email'))
    if (!isOwner) {
      throw new ForbiddenError('Apenas o dono do sistema pode criar barbearias.')
    }

    const body = e.requestInfo().body || {}
    const orgName = String(body.name || '').trim()
    const adminName = String(body.admin_name || '').trim()
    const adminEmail = String(body.admin_email || '')
      .trim()
      .toLowerCase()
    const adminWhatsapp = String(body.admin_whatsapp || '').trim()
    const plan = body.billing_plan === 'completo' ? 'completo' : 'simples' // default Simples

    if (!orgName) throw new BadRequestError('Informe o nome da barbearia.')
    if (!adminName) throw new BadRequestError('Informe o nome do dono da barbearia.')
    if (!adminEmail || adminEmail.indexOf('@') === -1) {
      throw new BadRequestError('Informe um e-mail válido para o acesso do cliente.')
    }

    // E-mail deve ser único entre os usuários
    try {
      $app.findAuthRecordByEmail('_pb_users_auth_', adminEmail)
      throw new BadRequestError('Já existe um usuário com este e-mail.')
    } catch (err) {
      if (err instanceof BadRequestError) throw err
      // não achou: e-mail livre, segue o fluxo
    }

    const tempPassword = generateSecret(10)

    let orgId = null
    let userId = null
    let resetToken = null

    $app.runInTransaction((txApp) => {
      const orgsCol = txApp.findCollectionByNameOrId('organizations')
      const org = new Record(orgsCol)
      org.set('name', orgName)
      org.set('billing_plan', plan) // hook on_record_create_org só preenche quando vazio
      txApp.save(org)
      orgId = org.id

      const usersCol = txApp.findCollectionByNameOrId('_pb_users_auth_')
      const user = new Record(usersCol)
      user.setEmail(adminEmail)
      user.setPassword(tempPassword)
      user.setVerified(true) // nasce verificado: o primeiro acesso é pelo link de reset
      user.set('name', adminName.split(' ')[0] || adminName)
      user.set('surname', adminName.split(' ').slice(1).join(' '))
      user.set('whatsapp', adminWhatsapp)
      user.set('access_level', 'Admin')
      user.set('is_active', true)
      user.set('organization_id', orgId)
      txApp.save(user)
      userId = user.id

      resetToken = user.newPasswordResetToken()
    })

    const baseUrl = String($os.getenv('SITE_URL') || '').replace(/\/+$/, '')
    const resetLink = baseUrl
      ? baseUrl + '/#/reset-password?token=' + resetToken
      : '/reset-password?token=' + resetToken

    return e.json(200, {
      success: true,
      organization_id: orgId,
      user_id: userId,
      billing_plan: plan,
      admin_name: adminName,
      admin_email: adminEmail,
      temp_password: tempPassword,
      reset_link: resetLink,
      reset_link_path: '/reset-password?token=' + resetToken,
    })
  },
  $apis.requireAuth(),
)
