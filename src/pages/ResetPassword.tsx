import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { pb } from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react'

function getPasswordScore(pw: string): number {
  if (!pw) return 0
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return Math.min(score, 4)
}

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const navigate = useNavigate()
  const { signOut } = useAuth()

  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [tokenMissing, setTokenMissing] = useState(false)

  // Alguns clientes de e-mail abrem o link sem preservar o fragmento (#/).
  // Tenta recuperar o token da hash antes de declará-lo ausente.
  useEffect(() => {
    if (!token && window.location.hash.length > 1) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1))
      const hashToken = hashParams.get('token')
      if (hashToken) {
        const url = new URL(window.location.href)
        url.hash = ''
        url.searchParams.set('token', hashToken)
        window.history.replaceState(null, '', url.toString())
        navigate(0)
      }
    } else if (!token) {
      setTokenMissing(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pwScore = getPasswordScore(password)
  const pwStrength = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'][pwScore] || 'Muito fraca'
  const pwMinOk = password.length >= 8

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!pwMinOk) {
      setError('A senha deve ter no mínimo 8 caracteres.')
      return
    }
    if (password !== passwordConfirm) {
      setError('As senhas não coincidem.')
      return
    }

    setIsLoading(true)
    try {
      // Ao confirmar a alteração de senha, o PocketBase invalida todos os
      // tokens de autenticação anteriores do usuário (incluindo sessões
      // ativas em outros dispositivos).
      await pb.collection('users').confirmPasswordReset(token, password, passwordConfirm)
      setSuccess(true)
      // Garante que nenhum token local (possivelmente antigo) permaneça.
      pb.authStore.clear()
    } catch (err: any) {
      const status = err?.status || err?.response?.status
      if (status === 400) {
        const data = err?.response?.data
        if (data?.passwordConfirm) {
          setError('As senhas não coincidem.')
        } else if (data?.password) {
          setError(
            Array.isArray(data.password)
              ? data.password.join(' ')
              : 'Senha inválida: use no mínimo 8 caracteres.',
          )
        } else {
          setError(
            'Link de redefinição inválido ou expirado. Solicite um novo link na tela de login.',
          )
        }
      } else {
        setError('Não foi possível redefinir a senha. Tente novamente mais tarde.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-lg border-border">
        <CardHeader className="space-y-2 text-center pb-6">
          <div className="mx-auto bg-primary/15 text-primary w-16 h-16 rounded-full flex items-center justify-center mb-4">
            <KeyRound className="w-8 h-8" />
          </div>
          <CardTitle className="text-2xl font-bold">Definir nova senha</CardTitle>
          <CardDescription>
            {tokenMissing
              ? 'Link incompleto. Abra o link recebido no seu e-mail novamente.'
              : 'Escolha uma senha forte para acessar o sistema.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {success ? (
            <div className="space-y-6 text-center animate-fade-in">
              <div className="p-4 bg-green-50 text-green-800 rounded-lg flex flex-col items-center gap-2 border border-green-100 dark:bg-green-500/10 dark:text-green-400 dark:border-green-500/20">
                <CheckCircle2 className="w-8 h-8 text-green-600" />
                <p>Senha redefinida com sucesso! Todas as sessões anteriores foram encerradas.</p>
              </div>
              <Button asChild className="w-full">
                <Link to="/">Ir para o login</Link>
              </Button>
            </div>
          ) : tokenMissing ? (
            <div className="space-y-6 text-center animate-fade-in">
              <div className="p-4 bg-amber-50 text-amber-800 rounded-lg flex items-center gap-3 text-sm border border-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>
                  Token não encontrado no link. Solicite um novo e-mail de redefinição na tela de
                  login.
                </p>
              </div>
              <Button asChild className="w-full">
                <Link to="/recuperar-senha">Solicitar novo link</Link>
              </Button>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-6 p-4 bg-red-50 text-red-800 rounded-lg flex items-center gap-3 text-sm border border-red-100 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20 animate-fade-in">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Nova senha</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {password.length > 0 && (
                    <p
                      className={`text-xs ${
                        pwMinOk ? 'text-muted-foreground' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      Força da senha: {pwStrength} · mínimo 8 caracteres
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="passwordConfirm">Confirmar nova senha</Label>
                  <div className="relative">
                    <Input
                      id="passwordConfirm"
                      type={showConfirm ? 'text' : 'password'}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      required
                      autoComplete="new-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={
                        showConfirm
                          ? 'Ocultar confirmação de senha'
                          : 'Mostrar confirmação de senha'
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                    >
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full font-medium py-2.5 mt-4"
                  disabled={isLoading}
                >
                  {isLoading ? 'Salvando...' : 'Redefinir senha'}
                </Button>
                <div className="flex items-center justify-center gap-2 pt-2 text-sm text-muted-foreground">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Ao salvar, todas as sessões ativas serão encerradas.</span>
                </div>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
