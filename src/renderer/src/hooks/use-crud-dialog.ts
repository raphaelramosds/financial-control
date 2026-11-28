import { useState } from 'react'

/** Estado de um diálogo de cadastro: fechado, criando um novo ou editando um registro. */
export function useCrudDialog<T extends { id: number }>() {
  const [estado, setEstado] = useState<{ open: boolean; registro: T | null }>({ open: false, registro: null })
  return {
    open: estado.open,
    registro: estado.registro,
    editando: estado.registro !== null,
    novo: () => setEstado({ open: true, registro: null }),
    editar: (registro: T) => setEstado({ open: true, registro }),
    fechar: () => setEstado((e) => ({ ...e, open: false })),
    setOpen: (open: boolean) => setEstado((e) => ({ ...e, open }))
  }
}
