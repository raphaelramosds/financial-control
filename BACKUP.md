# Backup e Recuperação

## Onde os dados ficam
Todos os dados ficam num único arquivo SQLite, `financeiro.db`, na pasta de dados do aplicativo:

| Como o app é executado | Arquivo do banco |
|---|---|
| Instalado (instalador `pnpm dist`) | `%APPDATA%\Controle Financeiro\financeiro.db` |
| Desenvolvimento (`pnpm dev`) | `%APPDATA%\controle-financeiro\financeiro.db` |

`%APPDATA%` normalmente é `C:\Users\<usuário>\AppData\Roaming`. O banco é criado automaticamente na primeira execução e lido desse caminho toda vez que o app abre; as migrações de estrutura pendentes são aplicadas nesse momento.

Cada conta Google que entra no app tem o seu banco. A primeira conta fica com o `financeiro.db` (e com os dados que já existiam); as demais usam `financeiro-<id da conta>.db`, na mesma pasta. Sem login (visitante), o app usa o `financeiro.db` enquanto ele não é de nenhuma conta; depois disso, `financeiro-visitante.db`. As contas conectadas ficam em `google.json`, com o acesso cifrado pelo Windows; esse arquivo não entra nos backups nem no Drive.

## Google Drive
- **Salvar no Google Drive** (barra lateral) envia o banco para `Controle Financeiro/financeiro.db` no seu Drive, substituindo o envio anterior. Se o arquivo do Drive foi alterado por outro computador, o app avisa e pede confirmação antes de substituir.
- A sincronização também envia `Controle Financeiro/Resumo financeiro.xlsx`, uma planilha só para consulta. Ela é refeita a cada envio: o que for editado nela se perde e não volta para o app.
- **Configurações → Recuperar dados (Google Drive)** substitui os dados deste computador pelos do Drive. Antes, o app confere o arquivo e salva uma cópia dos dados atuais na pasta `backups`, como na restauração de um backup.

A sincronização é sempre manual e troca o banco inteiro: dados de dois computadores não são combinados. O arquivo no Drive não tem senha própria; quem acessa a sua conta Google consegue abri-lo.

## Fazer backup
O app não faz backups automáticos: o backup em arquivo é sempre manual.

1. Abra **Configurações → Backup → Fazer backup agora**.
2. Escolha onde salvar (sugestão: `financeiro-AAAA-MM-DD.db` na pasta Documentos).

O arquivo gerado é um banco SQLite completo e consistente (usa a API de backup do SQLite, então pode ser feito com o app em uso). Para proteção contra perda do computador, guarde cópias fora dele (pen drive, nuvem).

## Restaurar um backup pelo app
1. Abra **Configurações → Backup → Restaurar backup…** e confirme.
2. Escolha o arquivo `.db`.

O app então:
- confere se o arquivo é um banco válido do Controle Financeiro, íntegro e de uma versão que o app entende (se não for, nada é alterado);
- salva uma cópia dos dados atuais como `financeiro-antes-restauracao-<timestamp>.db` na pasta `backups` dentro da pasta de dados (ex.: `%APPDATA%\Controle Financeiro\backups`);
- substitui o `financeiro.db` pelo backup e recarrega os dados, sem precisar reiniciar.

Backups feitos em versões anteriores do app são atualizados automaticamente (migrações) ao serem restaurados.

## Apagar todos os dados
Em **Configurações → Apagar dados…** é possível remover todos os dados (bancos, saldos, contas, receitas, economias, transporte e configurações), deixando o app como recém-instalado. A operação só é liberada depois de digitar **APAGAR**.

Antes de apagar, o app salva automaticamente uma cópia dos dados atuais como `financeiro-antes-de-apagar-<timestamp>.db` na pasta `backups` dentro da pasta de dados (ex.: `%APPDATA%\Controle Financeiro\backups`). Para desfazer, restaure essa cópia em **Restaurar backup…**.