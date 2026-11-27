import { ThemeProvider as NextThemesProvider } from 'next-themes'

/** Classe do tema fixo "Sistema" (petróleo + dourado) no <html>. */
export const SYSTEM_THEME_CLASS = 'petroleo'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      // Temas reais da paleta: light / dark / petroleo (o fixo "Sistema").
      // enableSystem fica desligado: "Sistema" NÃO segue o esquema do aparelho.
      enableSystem={false}
      themes={['light', 'dark', SYSTEM_THEME_CLASS]}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  )
}
