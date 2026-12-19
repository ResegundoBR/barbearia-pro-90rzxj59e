migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('organizations')
    let field
    try {
      field = col.fields.getByName('billing_plan')
    } catch {
      field = null
    }
    if (!field) {
      col.fields.add(
        new Field({
          name: 'billing_plan',
          type: 'select',
          required: true,
          onlyInt: false,
          values: ['simples', 'completo'],
          maxSelect: 1,
        }),
      )
      app.save(col)
    }
    // Organizações EXISTENTES nascem "completo" para nada mudar aos clientes atuais.
    app
      .db()
      .newQuery(
        "UPDATE organizations SET billing_plan = 'completo' WHERE billing_plan IS NULL OR billing_plan = ''",
      )
      .execute()
  },
  (app) => {
    const col = app.findCollectionByNameOrId('organizations')
    try {
      col.fields.removeByName('billing_plan')
      app.save(col)
    } catch {
      /* campo já removido */
    }
  },
)
