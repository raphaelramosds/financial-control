import { BotaoEntrar } from '@renderer/components/google-drive'
import { Button } from '@renderer/components/ui'
import { CONCLUA_LOGIN, useEntrar, useEntrarComoVisitante } from '@renderer/lib/google'
import logotipo from '../../../../build/icon.svg?inline'

/** Tela inicial de quem ainda não entrou com o Google nem escolheu usar como visitante. */
export function EntrarPage() {
  const entrar = useEntrar()
  const visitante = useEntrarComoVisitante()
  return (
    <main className="grid h-dvh place-items-center p-6">
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        <img src={logotipo} alt="" className="h-24 w-24" />
        <h1 className="mt-5 text-2xl font-semibold">Controle Financeiro</h1>
        <div className="mt-8 flex w-full flex-col gap-2">
          <BotaoEntrar entrar={entrar} disabled={visitante.isPending} />
          {entrar.isPending ? (
            <p className="py-2 text-sm text-muted">{CONCLUA_LOGIN}</p>
          ) : (
            <Button variant="ghost" onClick={() => visitante.mutate([])} disabled={visitante.isPending}>
              Continuar como visitante
            </Button>
          )}
        </div>
      </div>
    </main>
  )
}
