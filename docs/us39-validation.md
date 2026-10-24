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
| ST39.01 — login | Bloqueada | A LoginAPI não concluiu a inicialização porque os nós MongoDB de desenvolvimento não aceitam TCP na porta 27017 deste ambiente. |
| ST39.02 — integração LoginAPI | Bloqueada | Sem processo escutando em `8081`, não há como validar sessão, Bearer e renovação de modo fim a fim. |
| ST39.03 — navegação | Aprovada no emulador | O Expo Go abriu o bundle; navegação inferior, cabeçalho, rota de cálculo, voltar e cartões foram percorridos via ADB/UI tree. |
| ST39.04 — integração MathAPI | Aprovada ponta a ponta | Além dos 42 endpoints/payloads nos 88 testes, o Android calculou `f(4) = 2 × 4 + 3 = 11` e exibiu a explicação confirmada pela API. |
| ST39.05 — categorias | Aprovada no emulador | Os cartões de Função, Matrizes, Análise Combinatória e Estatística e os filtros de matéria foram expostos como controles acessíveis. |
| ST39.06 — cálculos | Aprovada no domínio e em amostra mobile | Todas as 42 operações têm teste de resultado; as 42 explicações têm cobertura por grupos (39 não matriciais e 3 matriciais); Função linear foi executada na tela Android. |
| ST39.07 — histórico mobile | Bloqueada | Depende da sessão autenticada e da LoginAPI disponível. |
| ST39.08 — histórico LoginAPI | Bloqueada | Depende do banco de desenvolvimento. |
| ST39.09 — acessibilidade | Parcial | Há rótulos e controles no app; não foi possível realizar a passagem manual completa com TalkBack sem sessão funcional do emulador. |
| ST39.10 — validação final | Não aprovada ainda | Login, histórico e percurso Android de ponta a ponta continuam sem evidência executável. |

## Bloqueios reproduzidos

1. A consulta SRV do Atlas retorna os três nós do cluster, mas
   `Test-NetConnection <nó> -Port 27017` devolveu `False` para todos. A
   LoginAPI registra a tentativa de conexão com MongoDB, permanece aguardando
   o driver e não abre a porta `8081`. É preciso liberar o IP/rede do ambiente
   no Atlas ou fornecer uma instância MongoDB acessível.
2. O bloqueio transitório do Expo Go foi resolvido nesta execução: Metro em
   `127.0.0.1:8082` foi carregado pelo emulador em `10.0.2.2`, sem erro
   JavaScript no logcat. A jornada pública e um cálculo real foram validados.

Esses fatos não demonstram defeito no cálculo nem autorizam afirmar conclusão
integral da US39. Para aprovar a história, é necessário liberar o acesso de
rede ao cluster de desenvolvimento (ou fornecer uma URI de banco acessível) e
concluir a jornada autenticada com login e histórico.
