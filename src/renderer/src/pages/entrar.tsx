import { BotaoEntrar } from '@renderer/components/google-drive'
import { Button, Card } from '@renderer/components/ui'
import { useEntrar, useEntrarComoVisitante } from '@renderer/lib/google'

/** Tela inicial de quem ainda não entrou com o Google nem escolheu usar como visitante. */
export function EntrarPage() {
  const entrar = useEntrar()
  const visitante = useEntrarComoVisitante()
  return (
    <main className="grid h-full place-items-center p-6">
      <Card className="w-full max-w-sm p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Controle</p>
        <h1 className="text-2xl font-semibold leading-tight">Financeiro</h1>
        <p className="mt-4 text-sm text-muted">
          {entrar.isPending ? 'Conclua o login na aba que abrimos no seu navegador.' : 'Entre com a sua conta Google para guardar uma cópia dos seus dados no seu Google Drive, ou continue sem login.'}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <BotaoEntrar entrar={entrar} disabled={visitante.isPending} />
          {!entrar.isPending && (
            <Button variant="ghost" onClick={() => visitante.mutate([])} disabled={visitante.isPending}>
              Continuar como visitante
            </Button>
          )}
        </div>
        <p className="mt-6 text-xs text-muted">Seus dados ficam neste computador e só vão para o Drive quando você sincroniza. O app não vê os outros arquivos do seu Drive.</p>
      </Card>
    </main>
  )
}
