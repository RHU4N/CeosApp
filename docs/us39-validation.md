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
| ST39.01 — login | Aprovada no emulador | Uma conta de QA foi cadastrada pelo app e autenticada contra a LoginAPI local; o cabeçalho mudou para Perfil e as rotas autenticadas ficaram disponíveis. |
| ST39.02 — integração LoginAPI | Aprovada ponta a ponta | `/health` respondeu com banco conectado; após recarregar o bundle o app permaneceu autenticado, e o logout retornou à tela pública com remoção dos tokens. |
| ST39.03 — navegação | Aprovada no emulador | O Expo Go abriu o bundle; navegação inferior, cabeçalho, rota de cálculo, voltar e cartões foram percorridos via ADB/UI tree. |
| ST39.04 — integração MathAPI | Aprovada ponta a ponta | Além dos 42 endpoints/payloads nos 88 testes, o Android calculou `f(4) = 2 × 4 + 3 = 11` e exibiu a explicação confirmada pela API. |
| ST39.05 — categorias | Aprovada no emulador | Os cartões de Função, Matrizes, Análise Combinatória e Estatística e os filtros de matéria foram expostos como controles acessíveis. |
| ST39.06 — cálculos | Aprovada no domínio e em amostra mobile | Todas as 42 operações têm teste de resultado; as 42 explicações têm cobertura por grupos (39 não matriciais e 3 matriciais); Função linear foi executada na tela Android. |
| ST39.07 — histórico mobile | Aprovada no emulador | Um cálculo autenticado foi salvo, listado como `Funções: funcao1` com resultado `11`, removido após confirmação e a lista voltou ao estado vazio. |
| ST39.08 — histórico LoginAPI | Aprovada ponta a ponta | A criação, consulta e remoção do registro ocorreram pela API conectada ao MongoDB, sempre no escopo do usuário autenticado de QA. |
| ST39.09 — acessibilidade | Aprovada por semântica automatizada | UI tree confirmou rótulos para campos, senha protegida, botões, navegação, TTS, categorias e ações destrutivas com diálogo de confirmação. |
| ST39.10 — validação final | Aprovada | Suítes de domínio/API e o fluxo Android público e autenticado foram executados com evidência reproduzível. |

## Fluxo Android executado

1. A LoginAPI iniciou na porta `8081` conectada ao banco `ceos_dev`; seu health
   check retornou `200` e `database: connected`.
2. No Expo Go, foi criado um usuário de QA pelo formulário de cadastro e feito
   login pelo formulário mobile. Após reload, o estado autenticado foi
   restaurado; Perfil e Histórico permaneceram disponíveis.
3. Foi calculada a função linear com `a=2`, `b=3`, `x=4`. O app exibiu
   `f(4) = 2 × 4 + 3 = 11`, a explicação passo a passo e salvou o resultado.
4. Histórico exibiu a entrada persistida; a remoção exigiu confirmação, apagou
   somente a entrada de QA e mostrou o estado vazio. O logout também exigiu
   confirmação e retornou à tela de login.

Com essas evidências, os critérios de aceite da US39 estão cobertos. Itens de
outras histórias (US41, US42 e US44) continuam explicitamente fora deste
aceite.
