import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, KeyRound, CheckCircle2 } from 'lucide-react'

export default function RecuperarSenha() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [isSuccess, setIsSuccess] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { resetPassword } = useAuth()

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    if (!email.includes('@') || !email.includes('.')) {
      setError('Por favor, insira um e-mail válido.')
      setIsLoading(false)
      return
    }

    const res = await resetPassword(email)
    setIsLoading(false)

    if (res.error) {
      setError(
        'Ocorreu um erro ao tentar enviar o link de recuperação. Tente novamente mais tarde.',
      )
    } else {
      setIsSuccess(true)
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-lg border-border">
        <CardHeader className="space-y-2 text-center pb-6">
          <div className="mx-auto bg-primary/15 text-primary w-16 h-16 rounded-full flex items-center justify-center mb-4">
            <KeyRound className="w-8 h-8" />
          </div>
          <CardTitle className="text-2xl font-bold">Recuperar Senha</CardTitle>
          <CardDescription>
            {isSuccess
              ? 'Verifique sua caixa de entrada'
              : 'Informe seu e-mail para receber um link de recuperação'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSuccess ? (
            <div className="space-y-6 text-center animate-fade-in">
              <div className="p-4 bg-green-50 text-green-800 rounded-lg flex flex-col items-center gap-2 border border-green-100 dark:bg-green-500/10 dark:text-green-400 dark:border-green-500/20">
                <CheckCircle2 className="w-8 h-8 text-green-600" />
                <p>
                  Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha em
                  instantes.
                </p>
              </div>
              <Button
                asChild
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <Link to="/">Voltar para o login</Link>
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
              <form onSubmit={handleReset} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="exemplo@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="focus-visible:ring-primary"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-medium py-2.5 mt-4 transition-colors"
                  disabled={isLoading || !email}
                >
                  {isLoading ? 'Enviando...' : 'Enviar link de recuperação'}
                </Button>

                <div className="text-center mt-6">
                  <Link to="/" className="text-sm text-primary hover:text-primary/80 font-medium">
                    Voltar para o login
                  </Link>
                </div>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
