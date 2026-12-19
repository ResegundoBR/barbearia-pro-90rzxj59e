import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { usePermissions } from '@/hooks/use-permissions'
import { useToast } from '@/hooks/use-toast'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { PLAN_LABELS, type OrgPlan } from '@/lib/plan'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Check, Copy, Store, ArrowLeft, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CreatedAccess {
  admin_name: string
  admin_email: string
  temp_password: string
  reset_link: string
  reset_link_path: string
  billing_plan: OrgPlan
}

export default function NovaBarbearia() {
  const { isSystemOwner, loadingPerms } = usePermissions()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminWhatsapp, setAdminWhatsapp] = useState('')
  const [billingPlan, setBillingPlan] = useState<OrgPlan>('simples')
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState<CreatedAccess | null>(null)
  const [copied, setCopied] = useState<string>('')

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      setTimeout(() => setCopied(''), 2000)
    } catch {
      toast({
        title: 'Não foi possível copiar automaticamente',
        description: 'Selecione o texto e copie manualmente.',
        variant: 'destructive',
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast({ title: 'Informe o nome da barbearia.', variant: 'destructive' })
      return
    }
    if (!adminName.trim()) {
      toast({ title: 'Informe o nome do dono da barbearia.', variant: 'destructive' })
      return
    }
    if (!adminEmail.trim() || !adminEmail.includes('@')) {
      toast({ title: 'Informe um e-mail válido para o acesso.', variant: 'destructive' })
      return
    }

    setSaving(true)
    try {
      const res = await pb.send('/backend/v1/nova-barbearia', {
        method: 'POST',
        body: {
          name: name.trim(),
          admin_name: adminName.trim(),
          admin_email: adminEmail.trim(),
          admin_whatsapp: adminWhatsapp.trim(),
          billing_plan: billingPlan,
        },
      })
      setCreated(res as CreatedAccess)
      toast({ title: `Barbearia "${name.trim()}" criada no plano ${PLAN_LABELS[billingPlan]}!` })
    } catch (err) {
      toast({
        title: 'Erro ao criar barbearia',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (!loadingPerms && !isSystemOwner) {
    return (
      <div className="max-w-xl mx-auto pt-10 animate-fade-in">
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle>Acesso restrito</CardTitle>
            <CardDescription>Apenas o dono do sistema pode criar novas barbearias.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => navigate(-1)}>
              <ArrowLeft className="size-4 mr-2" />
              Voltar
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto pb-10 animate-fade-in space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Store className="size-7 text-primary" />
          Nova Barbearia
        </h2>
        <p className="text-muted-foreground">
          Cadastre um novo cliente do sistema: a barbearia nasce no plano escolhido e o acesso do
          primeiro usuário (Admin) é gerado na hora.
        </p>
      </div>

      {created ? (
        <Card className="border-emerald-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Check className="size-5" />
              Barbearia criada com sucesso!
            </CardTitle>
            <CardDescription>
              Copie os dados abaixo e envie ao cliente. O e-mail automático ainda não está conectado
              — por isso o link e a senha ficam visíveis aqui para cópia manual.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Nome do Admin</Label>
                <div className="flex gap-2">
                  <Input readOnly value={created.admin_name} />
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Copiar nome do admin"
                    onClick={() => copy('name', created.admin_name)}
                  >
                    {copied === 'name' ? <Check className="size-4" /> : <Copy className="size-4" />}
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label>E-mail de acesso</Label>
                <div className="flex gap-2">
                  <Input readOnly value={created.admin_email} />
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Copiar e-mail de acesso"
                    onClick={() => copy('email', created.admin_email)}
                  >
                    {copied === 'email' ? (
                      <Check className="size-4" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Senha provisória</Label>
                <div className="flex gap-2">
                  <Input readOnly value={created.temp_password} />
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Copiar senha provisória"
                    onClick={() => copy('password', created.temp_password)}
                  >
                    {copied === 'password' ? (
                      <Check className="size-4" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Plano</Label>
                <Input readOnly value={PLAN_LABELS[created.billing_plan] || created.billing_plan} />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Link de primeiro acesso</Label>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={created.reset_link_path}
                  className="text-xs font-mono"
                  aria-label="Link de primeiro acesso"
                />
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Copiar link de primeiro acesso"
                  onClick={() => copy('link', created.reset_link_path)}
                >
                  {copied === 'link' ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                O cliente abre este link, define a própria senha e já entra no sistema.
              </p>
            </div>

            <Alert>
              <Info className="size-4" />
              <AlertTitle>Link relativo</AlertTitle>
              <AlertDescription>
                Antes de enviar, adicione o endereço do sistema na frente do link (ex.:{' '}
                <span className="font-mono text-xs">
                  https://seu-dominio.com{created.reset_link_path}
                </span>
                ) — ou use o botão de copiar, que já leva o caminho correto.
              </AlertDescription>
            </Alert>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setCreated(null)
                  setName('')
                  setAdminName('')
                  setAdminEmail('')
                  setAdminWhatsapp('')
                  setBillingPlan('simples')
                }}
              >
                Cadastrar outra barbearia
              </Button>
              <Button asChild>
                <Link to="/settings">Voltar para Configurações</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dados da Barbearia</CardTitle>
              <CardDescription>
                A organização é criada imediatamente com o plano definido aqui.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nb-name">Nome da barbearia *</Label>
                <Input
                  id="nb-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Barbearia do Zé"
                  autoComplete="off"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Plano da barbearia *</Label>
                <p className="text-xs text-muted-foreground">
                  Padrão: Simples. Escolha Completo somente se o cliente contratou todos os módulos.
                </p>
                <div
                  className="grid grid-cols-2 gap-2"
                  role="radiogroup"
                  aria-label="Plano da barbearia"
                >
                  {(['simples', 'completo'] as OrgPlan[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={billingPlan === p}
                      onClick={() => setBillingPlan(p)}
                      className={cn(
                        'rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                        billingPlan === p
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border hover:bg-muted/50',
                      )}
                    >
                      <span className="block text-sm font-semibold">{PLAN_LABELS[p]}</span>
                      <span className="block text-xs text-muted-foreground mt-0.5">
                        {p === 'simples'
                          ? 'Torre de Controle, Agenda, Fila, Clientes, Serviços & Pacotes, Equipe, Checkout e Configurações.'
                          : 'Todos os módulos do sistema.'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Primeiro Acesso (Admin)</CardTitle>
              <CardDescription>
                Usuário dono da barbearia. A senha provisória e o link de acesso aparecem após
                salvar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nb-admin-name">Nome do dono *</Label>
                <Input
                  id="nb-admin-name"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Ex: Zé da Barba"
                  autoComplete="off"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="nb-admin-email">E-mail de acesso *</Label>
                  <Input
                    id="nb-admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="cliente@email.com"
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nb-admin-whatsapp">WhatsApp (opcional)</Label>
                  <Input
                    id="nb-admin-whatsapp"
                    type="tel"
                    value={adminWhatsapp}
                    onChange={(e) => setAdminWhatsapp(e.target.value)}
                    placeholder="(00) 00000-0000"
                    autoComplete="off"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" type="button" asChild>
              <Link to="/settings">Cancelar</Link>
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Criando…' : 'Criar Barbearia'}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
