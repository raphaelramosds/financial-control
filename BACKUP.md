# Backup e Recuperação

## Onde os dados ficam
Todos os dados ficam num único arquivo SQLite, `financeiro.db`, na pasta de dados do aplicativo:

| Como o app é executado | Arquivo do banco |
|---|---|
| Instalado (instalador `pnpm dist`) | `%APPDATA%\Controle Financeiro\financeiro.db` |
| Desenvolvimento (`pnpm dev`) | `%APPDATA%\controle-financeiro\financeiro.db` |

`%APPDATA%` normalmente é `C:\Users\<usuário>\AppData\Roaming`. O banco é criado automaticamente na primeira execução e lido desse caminho toda vez que o app abre; as migrações de estrutura pendentes são aplicadas nesse momento.

## Fazer backup
O app não faz backups automáticos: o backup é sempre manual.

1. Abra **Configurações → Backup → Fazer backup agora**.
2. Escolha onde salvar (sugestão: `financeiro-AAAA-MM-DD.db` na pasta Documentos).

O arquivo gerado é um banco SQLite completo e consistente (usa a API de backup do SQLite, então pode ser feito com o app em uso). Para proteção contra perda do computador, guarde cópias fora dele (pen drive, nuvem).

## Restaurar um backup pelo app
1. Abra **Configurações → Backup → Restaurar backup…** e confirme.
2. Escolha o arquivo `.db`.

O app então:
- confere se o arquivo é um banco válido do Controle Financeiro (se não for, nada é alterado);
- salva uma cópia dos dados atuais como `financeiro-antes-restauracao-<timestamp>.db` na pasta `backups` dentro da pasta de dados (ex.: `%APPDATA%\Controle Financeiro\backups`);
- substitui o `financeiro.db` pelo backup e recarrega os dados, sem precisar reiniciar.

Backups feitos em versões anteriores do app são atualizados automaticamente (migrações) ao serem restaurados.

## Apagar todos os dados
Em **Configurações → Apagar dados…** é possível remover todos os dados (bancos, saldos, contas, receitas, economias, transporte e configurações), deixando o app como recém-instalado. A operação só é liberada depois de digitar **APAGAR**.

Antes de apagar, o app salva automaticamente uma cópia dos dados atuais como `financeiro-antes-de-apagar-<timestamp>.db` na pasta `backups` dentro da pasta de dados (ex.: `%APPDATA%\Controle Financeiro\backups`). Para desfazer, restaure essa cópia em **Restaurar backup…**.