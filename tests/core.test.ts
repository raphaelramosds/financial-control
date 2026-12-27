import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const core = join(__dirname, '../src/core')

it('o núcleo não depende de Node nem de Electron, para rodar também no navegador', () => {
  const fontes = readdirSync(core, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  expect(fontes.length).toBeGreaterThan(5)
  const proibido = /from '(node:|electron|\.\.\/(\.\.\/)?(main|web|renderer)\/)|\bBuffer\b|\bprocess\./
  expect(fontes.filter((f) => proibido.test(readFileSync(join(core, f), 'utf8')))).toEqual([])
})
