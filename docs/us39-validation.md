# US39 — matriz de validação do CEOS Mobile

Data da auditoria: 24 de outubro de 2026.

## Escopo confirmado no Jira

O item `SCRUM-78` pede o aplicativo mobile com autenticação, calculadoras por
categoria, integração com MathAPI, histórico, navegação e uso seguro em tela
mobile. As subtarefas `SCRUM-362` a `SCRUM-371` ainda estavam em **A fazer**
quando esta auditoria foi iniciada; este documento não altera o Jira.

O inventário ativo tem 42 operações: 2 de funções, 3 de matrizes, 4 de análise
combinatória, 3 de estatística, 4 de matemática financeira, 12 de cinemática,
4 de dinâmica, 5 de energia e 5 de soluções. Favoritos e funções
personalizadas pertencem à US41; IoT é US42; paridade integral com o Web é
US44. Eles não são usados para declarar a US39 concluída.

## Evidência executável

| Área | Evidência | Resultado |
| --- | --- | --- |
| Contrato das 42 operações | `MathAPI/__tests__/mobileOperationsInventory.test.js` chama endpoint e payload de cada operação e confere o resultado | Aprovado: 88 testes Jest, 10 suítes |
| Explicação mobile | `CeosApp/tests/explanations.test.cjs` confere fórmula, valores substituídos, resultado final e as três operações matriciais | Aprovado: 6 testes |
| Regressão visual de resultado | Ao editar um campo ou célula, o app limpa resultado e explicação antigos | Coberto no código em `src/app/calculator/[kind].js` e `matrizes.js` |
| Qualidade estática | ESLint em `src` e `tests` | Aprovado sem diagnóstico |

Comandos executados:

```powershell
Set-Location MathAPI
& '.\node_modules\.bin\jest.cmd' --runInBand --forceExit

Set-Location ..\CeosApp
npm.cmd test
& '.\node_modules\.bin\eslint.cmd' src tests
```

## Matriz de aceite

| Subtarefa | Situação nesta execução | Justificativa objetiva |
| --- | --- | --- |
| ST39.01 — login | Bloqueada | A LoginAPI não concluiu a inicialização porque o DNS do MongoDB de desenvolvimento não resolve. |
| ST39.02 — integração LoginAPI | Bloqueada | Sem processo escutando em `8081`, não há como validar sessão, Bearer e renovação de modo fim a fim. |
| ST39.03 — navegação | Parcial | A estrutura mobile foi verificada em execução anterior; nesta execução o Expo Go permaneceu no splash, impedindo nova jornada completa. |
| ST39.04 — integração MathAPI | Aprovada no contrato de API | Os 42 endpoints/payloads foram executados contra a API em 88 testes. A travessia pelo cliente no emulador fica pendente enquanto o Expo Go não carrega. |
| ST39.05 — categorias | Parcial | Rotas e cartões existem no app, mas a revisão visual completa depende da mesma sessão do emulador. |
| ST39.06 — cálculos | Aprovada no domínio/contrato | Todas as 42 operações têm teste de resultado; as 42 explicações têm cobertura por grupos (39 não matriciais e 3 matriciais). |
| ST39.07 — histórico mobile | Bloqueada | Depende da sessão autenticada e da LoginAPI disponível. |
| ST39.08 — histórico LoginAPI | Bloqueada | Depende do banco de desenvolvimento. |
| ST39.09 — acessibilidade | Parcial | Há rótulos e controles no app; não foi possível realizar a passagem manual completa com TalkBack sem sessão funcional do emulador. |
| ST39.10 — validação final | Não aprovada ainda | Login, histórico e percurso Android de ponta a ponta continuam sem evidência executável. |

## Bloqueios reproduzidos

1. `Resolve-DnsName ceos.htu7dfp.mongodb.net` falhou ao resolver o host
   `mongodb.net`. A LoginAPI registra a tentativa de conexão com MongoDB, mas
   não abre a porta `8081`.
2. Metro respondeu em `127.0.0.1:8082` e `/status` retornou
   `packager-status:running`; o emulador alcançou `10.0.2.2`. Mesmo com
   `adb reverse tcp:8082 tcp:8082`, o Expo Go SDK 57.0.9 permaneceu no splash.
   Não foram encontrados erros JavaScript do React Native no logcat.

Esses fatos não demonstram defeito no cálculo nem autorizam afirmar conclusão
integral da US39. Para aprovar a história, é necessário restaurar a resolução
do cluster de desenvolvimento (ou fornecer uma URI de banco acessível) e
concluir a jornada Android em uma sessão Expo Go/dev build que carregue o
bundle.
