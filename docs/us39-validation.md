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
| ST39.07 — histórico mobile | Aprovada no emulador | Três cálculos distintos foram persistidos; cancelar preservou as três entradas, limpar apagou todas e o estado vazio resistiu ao reinício do Expo Go. |
| ST39.08 — histórico LoginAPI | Aprovada ponta a ponta | A API autenticada confirmou a contagem `3` antes da limpeza, `3` após cancelar e `0` após confirmar, sempre no escopo da conta de QA. |
| ST39.09 — acessibilidade | Parcial | Semântica automatizada e foco com TalkBack real foram comprovados, mas a síntese TTS falhou no emulador; não há confirmação audível nem de ausência de anúncios duplicados. |
| ST39.10 — validação final | Não aprovada nesta auditoria | A sincronização Web ↔ Mobile não pôde ser executada sem navegador controlável e a validação TalkBack permaneceu parcial. |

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

## Auditoria complementar — 24 de outubro de 2026

Esta seção complementa e prevalece sobre as conclusões anteriores desta página
quando houver divergência. Ela foi executada após sincronizar `CeosApp`,
`Ceos`, `LoginAPICeos` e `MathAPI` com seus respectivos remotos; não havia
mudanças pendentes para baixar.

### Histórico Android — aprovado

No emulador, com uma conta de QA autenticada, foram criadas três entradas por
fluxos reais do app: Funções (`f(4) = 11`), Estatística (média de `1, 2, 3 =
2`) e Matrizes (soma `[[6,10],[8,12]]`). A tela Histórico exibiu as três
entradas e a LoginAPI autenticada confirmou contagem `3`.

O diálogo **Limpar histórico?** foi aberto, cancelado e reaberto. Após
**Cancelar**, a tela e a API continuaram com `3` entradas. Após **Limpar**, a
tela mostrou `Nenhum cálculo salvo` e a API retornou `0`. O Expo Go foi
encerrado e iniciado novamente; a sessão foi restaurada e o Histórico
permaneceu vazio. Isso substitui a amostra anterior de uma única remoção nas
linhas ST39.07 e ST39.08.

### Qualidade e compatibilidade — aprovado

| Verificação | Resultado |
| --- | --- |
| `CeosApp: npm test -- --runInBand` | 6/6 testes aprovados |
| `CeosApp: npx eslint .` | aprovado após ignorar os artefatos gerados `dist/` e `web-build/` |
| `CeosApp: npm run lint` | aprovado; o script usa `eslint .`, compatível com o SDK instalado |
| `CeosApp: npx expo export --platform web` | aprovado; bundle Web e assets gerados em `dist/` |
| `CeosApp: npx expo-doctor` | 21/21 verificações aprovadas, sem problemas detectados |
| `MathAPI: jest --runInBand --forceExit` | 88/88 testes aprovados, 10 suítes |
| `LoginAPICeos: jest --runInBand --forceExit` | 54/54 testes aprovados, 16 suítes |
| Serviços locais | LoginAPI: `database: connected`; MathAPI: HTTP 200 |

O primeiro `expo-doctor` reportou 19 de 21 verificações aprovadas e indicou
`expo-font` ausente e quatro versões Expo fora do patch recomendado. Foram
alinhados `expo` 57.0.31, `expo-constants` 57.0.22, `expo-linking` 57.0.13,
`expo-router` 57.0.29 e `expo-font` 57.0.4. A execução final de
`npx expo-doctor` confirmou **21/21 verificações aprovadas**, sem problemas.

### Acessibilidade TalkBack — parcial

O TalkBack real foi habilitado no emulador. `dumpsys accessibility` confirmou
o serviço ativo, exploração por toque e foco do controle "Início" após
navegação por teclado. Porém, o log do emulador retornou erro de síntese do
Google TTS. Assim, não foi possível confirmar a leitura audível dos rótulos
nem descartar anúncios duplicados. O serviço foi desabilitado ao fim do teste
e o emulador voltou ao estado inicial. ST39.09 passa a **Parcial** nesta
auditoria.

### Histórico compartilhado Web ↔ Mobile — não executado

O navegador controlado exigido para o teste Web não estava disponível nesta
sessão (`agent.browsers.list()` retornou vazio). Por isso não houve evidência
honesta de criação, leitura e remoção cruzadas entre Web e Mobile, nem de
isolamento entre dois usuários pela interface Web. Não foi usado outro meio
como substituto desse teste de interação.

### Decisão desta auditoria

**US39 100% validada: NÃO.** O fluxo Android de histórico e as regressões de
qualidade foram aprovados, mas a paridade Web ↔ Mobile não foi executada e a
validação TalkBack permaneceu parcial. Consequentemente, ST39.10 não é
aceita nesta auditoria e o Jira deve permanecer sem transição: `SCRUM-78` em
**Em andamento** e `SCRUM-362` a `SCRUM-371` em **A fazer**.

## Revalidacao focal - 24 de outubro de 2026

Esta secao prevalece sobre a auditoria complementar imediatamente acima para
ST39.09 e ST39.10. Foram executados somente os fluxos antes pendentes.

### Login e historico compartilhado - aprovado tecnicamente

O endpoint Android `http://10.0.2.2:8081/health` foi aberto no proprio
emulador e respondeu `200` com `database: connected` no banco `ceos_dev`. A
mesma conta de QA autenticou no Web (`http://localhost:3001`) e no Expo Go;
o log Android registrou conexao TCP bem-sucedida para `10.0.2.2:8081`.

O erro anterior de "Usuario nao encontrado" foi uma falha de entrada da
automacao: o campo continha um e-mail parcialmente removido. Com o e-mail
completo, a LoginAPI retornou sessao movel e o cabecalho passou para **Perfil**.
Nao houve recriacao da conta de QA.

| Fluxo real | Evidencia |
| --- | --- |
| Mobile cria -> Web consulta | Funcao com `a=4`, `b=6` gerou `-1.5` no Android e apareceu no Historico Web. |
| Web exclui -> Mobile consulta | As entradas `a=4, b=6` foram removidas pelo Web; apos atualizar a rota, nao existiam no Android. |
| Web cria -> Mobile consulta | O Web calculou `f(9)=7*9+8=71`; a gravacao em `/historicos` retornou HTTP `201` e a entrada apareceu no Android. |
| Mobile exclui -> Web consulta | O Android confirmou a remocao de `a=7, b=8, x=9`; a consulta posterior do Web nao encontrou a entrada. |
| Isolamento | Uma conta temporaria recebeu historico vazio, sem entradas da conta QA; ela foi removida pela API autenticada com HTTP `200` ao fim do teste. |

O navegador integrado nao estava disponivel (`agent.browsers.list()` vazio),
portanto o Web foi exercitado em Edge local via Playwright com os mesmos fluxos
visiveis e endpoints da aplicacao.

### TalkBack e TTS - pendencia de confirmacao auditiva

Foi corrigida a duplicidade potencial entre o leitor interno e TalkBack. O
hook `useTTS` agora consulta `AccessibilityInfo.isScreenReaderEnabled`, reage
a `screenReaderChanged` e interrompe/suprime `expo-speech` quando ha leitor de
tela ativo. Assim, a preferencia "TTS: ON" e preservada sem disputar a locucao
com o TalkBack.

No emulador Android 17, TalkBack foi ligado temporariamente e `dumpsys
accessibility` confirmou `touchExplorationEnabled=true` e o servico vinculado.
O Google TTS foi configurado temporariamente, conectou ao motor e os rotulos
da UI foram inspecionados: **Leitor de voz** (switch), **Central de ajuda**,
**Perfil**, **Limpar historico** e **Remover do historico**. Ao fim, TalkBack
e as configuracoes de TTS foram restaurados ao estado original.

Nao e possivel capturar ou ouvir o audio neste ambiente de automacao. Falta
somente uma confirmacao manual auditiva em dispositivo/emulador com saida de
audio: navegar com TalkBack e confirmar que cada rotulo e ouvido uma vez, sem
fala duplicada do leitor interno.

### Testes focais executados

```powershell
Set-Location CeosApp
node --test tests/ttsAccessibility.test.cjs
npx eslint src/hooks/useTTS.js src/components/CeosHeader.js
```

O teste focal confirma a guarda contra `expo-speech` com leitor de tela; os
fluxos de historico da tabela foram executados por UI Android e UI Web.

### Decisao atual

ST39.10 esta aprovado tecnicamente para login e sincronizacao Web <-> Mobile.
ST39.09 permanece pendente exclusivamente da confirmacao auditiva manual.
Em 24 de outubro de 2026, `SCRUM-371` foi movida para **Concluido**.
`SCRUM-370` e `SCRUM-78` preservam seus estados atuais.

**US39 100% validada: NAO.**

### Ajuste posterior: leitor do sistema como unica fonte de fala

Por decisao de produto, o leitor interno foi removido da interface Mobile e a
dependencia `expo-speech` foi retirada. O app mantem papeis, rotulos e foco
acessiveis; a fala passa a ser responsabilidade exclusiva de TalkBack/VoiceOver.
Isso elimina a duplicidade e evita um controle TTS sem efeito enquanto
TalkBack estiver ativo.

O emulador foi configurado com idioma do sistema `pt-BR`, Google TTS em
`por-BRA` e volume de acessibilidade 12/15. A navegacao por teclado focou os
controles e o motor registrou sintese `pt-BR`. Com TalkBack, um toque anuncia
o controle e um toque duplo o aciona; este e o gesto normal do sistema.
