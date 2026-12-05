# CEOS Mobile — Calculadora Universal (Android)

Aplicativo Android do **CEOS — Calculadora Universal**, projeto integrador da Fatec Cotia, construído com React
Native e Expo. Oferece as mesmas 12 calculadoras da versão web, a conta de usuário (histórico, favoritos e
funções personalizadas) e o painel IoT, consumindo as APIs publicadas na Azure.

**Download do APK (versão validada 1.0.4):**
https://github.com/RHU4N/CeosApp/releases/download/v1.0.4/CEOS-Android.apk
([página da release](https://github.com/RHU4N/CeosApp/releases/tag/v1.0.4); as versões anteriores continuam
disponíveis na página de releases)

## Papel no ecossistema CEOS

| Repositório | Função |
|---|---|
| [Ceos](https://github.com/RHU4N/Ceos) | Interface web (React), hospedada na Vercel |
| **CeosApp (este)** | Aplicativo Android |
| [LoginAPICeos](https://github.com/RHU4N/LoginAPICeos) | Autenticação, histórico, favoritos, funções personalizadas e IoT |
| [MathAPI](https://github.com/RHU4N/MathAPI) | Cálculos |
| [ceos-mensageria](https://github.com/RHU4N/ceos-mensageria) | Ingestão IoT (ESP32/Wokwi, Azure Functions e Queue Storage) |

## Funcionalidades

- **12 calculadoras**, com o mesmo catálogo da Web (paridade verificada por teste):
  - Matemática: Função, Matrizes, Análise Combinatória, Estatística e Matemática Financeira.
  - Física: Cinemática, Dinâmica, Energia e Ponto de Orvalho.
  - Química: Soluções, Estequiometria e Termoquímica.
- **Explicações em pt-BR** (fórmula, substituição e resolução) e leitura em voz alta (TTS). As mensagens de
  erro vêm da API (por exemplo, "O intervalo de tempo deve ser diferente de zero.").
- **Conta de usuário**: cadastro, login, logout e perfil. O cadastro segue as mesmas regras da API e da Web
  (`src/domain/accountRules.js`): senha de 8 a 64 caracteres, sem exigir maiúscula ou símbolo; telefone
  opcional; erro mostrado no campo; botão mostrar/ocultar senha e preenchimento automático do Android.
- **Histórico**, **favoritos** e **funções personalizadas**: criar, editar, executar e excluir.
- **Meu IoT** (mesmo fluxo e mesmos textos da Web, `src/components/iot/presentation.js` idêntico):
  - "Adicionar dispositivo" em uma tela: usar o simulador (abre o projeto Wokwi pronto) ou um ESP32, digitar
    o código `XXXX-XXXX` e confirmar; um equipamento que reiniciou é reconhecido e reconectado com o histórico;
  - lista de dispositivos e painel com as medições, com orientação quando não há dispositivos;
  - histórico filtrado por sensor e período (24 h, 7 dias, 30 dias), sem identificadores técnicos;
  - pedido de leitura, notificações, desconectar e remover;
  - ponto de orvalho calculado a partir de uma medição IoT.
- **Sessão segura**:
  - o login envia `X-CEOS-Client: mobile` e recebe o par JWT (access e refresh);
  - os tokens ficam no `expo-secure-store` (Keystore do Android); só o perfil, que não é segredo, vai para o
    AsyncStorage;
  - a sessão é restaurada ao abrir o app e o access token é renovado com o refresh token.

## Tecnologias

- React Native 0.86 e Expo SDK 57
- Expo Router (rotas por arquivo, com abas)
- `expo-secure-store` e AsyncStorage
- ESLint (`eslint-config-expo`) e testes com `node:test`
- Build Android com Gradle (via `expo prebuild`) e JDK 17

## Estrutura de pastas

```text
src/
  app/                rotas do Expo Router
    (app)/            abas e telas autenticadas: início, calculadoras, histórico, favoritos,
                      funções personalizadas, IoT e perfil
    calculator/       telas das calculadoras ([kind], matrizes, estequiometria, termoquímica, ponto de orvalho)
    login.js, register.js, forgot-password.js, faq.js
  components/         componentes reutilizáveis (FormInput com mostrar/ocultar senha, iot/IoTPairDevice)
  config/             URLs públicas das APIs por ambiente
  constants/          catálogo de calculadoras e tema visual
  contexts/           sessão e notificações IoT
  domain/, hooks/     regras compartilhadas e hooks (ex.: TTS)
  services/           clientes HTTP (MathAPI e LoginAPICeos), autenticação, armazenamento e IoT
tests/                testes node:test (paridade com a Web, sessão, IoT, explicações, acessibilidade)
scripts/              start-isolated.cjs (desenvolvimento sem tocar a produção)
```

## Pré-requisitos

- Node.js 22 ou superior e npm.
- Para Android local: Android Studio com um emulador (AVD) ou aparelho com depuração USB.
- Para gerar o APK localmente: **JDK 17** (o JDK 25 não é suportado pelo Expo SDK 57) e um caminho de projeto
  **sem acentos nem espaços** (o NDK/CMake falha com caracteres especiais).

## Instalação e execução

```bash
git clone https://github.com/RHU4N/CeosApp.git
cd CeosApp
npm ci --legacy-peer-deps
cp .env.example .env          # no PowerShell: Copy-Item .env.example .env
npx expo start --port 8082    # pressione "a" para abrir no emulador Android
```

A porta 8082 é usada porque a 8081 costuma estar ocupada pela LoginAPICeos local.

| Variável | Uso |
|---|---|
| `EXPO_PUBLIC_LOGIN_API_URL` | URL da LoginAPICeos |
| `EXPO_PUBLIC_MATH_API_URL` | URL da MathAPI |

As variáveis `EXPO_PUBLIC_*` entram no bundle: use apenas URLs, nunca credenciais.

| Ambiente | Comando | APIs |
|---|---|---|
| Desenvolvimento isolado | `npm run start:isolated` | locais (`localhost`; no emulador vira `10.0.2.2`). Não grava dados reais |
| Desenvolvimento padrão | `npx expo start` com `.env` copiado do exemplo | **produção** (grava dados reais) |
| Release (APK) | `.env.production` | produção: `https://loginapi-ceos.azurewebsites.net` e `https://mathapi-ceos.azurewebsites.net` |

Em aparelho físico com APIs locais, use o IP da rede local (por exemplo, `http://192.168.x.x:8081`), não
`localhost`.

## Testes e verificação

```bash
npm run lint
npm test             # node --test tests/**/*.test.cjs
npx expo-doctor
```

Resultados em 28/11/2026: lint sem erros, 35 testes aprovados e `expo-doctor` 21/21. O workflow
`IoT mobile` (GitHub Actions) executa esses passos, além de uma checagem de tipos dos módulos IoT e de
`expo export --platform web`, em cada push e pull request.

## Geração do APK

Identificador Android: `com.rhu4n.ceosapp` (versão 1.0.4, `versionCode` 5, em `app.json`).

**Build local** (o método usado na release publicada):

```bash
npx expo prebuild -p android --clean
cd android
./gradlew assembleRelease    # Windows: gradlew.bat assembleRelease, com JAVA_HOME apontando para um JDK 17
# saída: android/app/build/outputs/apk/release/app-release.apk
```

**Build na nuvem (EAS)**: `eas build --platform android --profile preview`. Exige `eas login`; o perfil `preview`
de `eas.json` gera APK de distribuição interna.

Sobre a assinatura da release publicada:

- os APKs 1.0.1 a 1.0.4 foram assinados com a mesma chave de depuração local, para distribuição interna e
  acadêmica; por isso cada versão instala por cima da anterior;
- não há keystore versionada no repositório;
- uma publicação em loja exigiria uma chave de upload própria.

## Validação da versão publicada

**1.0.4** (commit `a9478ba`, árvore idêntica à tag `v1.0.4`; SHA-256
`f8e0638c675d9fb89591d54c934d9e2f629b8be6665d0536d1d1d459d9220e8d`): validada em 05/12/2026 num emulador Android 17,
instalada por cima da 1.0.3, com contas descartáveis criadas pelo próprio app e excluídas ao final.

- **Conta:** *Criar conta grátis* no Início, no login e no Perfil; depois do cadastro, o login abre com o e-mail
  preenchido e "Conta criada!".
- **Favoritos e funções:** atalhos *Favoritos*, *Minhas funções* e *Histórico* no Início; o cartão *Funções
  Personalizadas* vem primeiro em Calcular; favoritar calculadora e função; criar e executar função com vírgula.
- **Regressão:** "Sair da conta", links privados sem sessão e calculadoras com vírgula, sem erro fatal.
- **Publicação:** o APK baixado da release tem o mesmo SHA-256.

**1.0.3** (commit `7d37da3`, árvore idêntica à tag `v1.0.3`; SHA-256
`82ab6f5fa775e2b7ec24145a6ec864f4e65dff9ceecd7297923d1c8121d81bce`): validada em 04/12/2026 num emulador Android 17,
instalada por cima da 1.0.2.

- **Links para telas privadas:** a reprodução que fechava a 1.0.2 (link `ceosapp://` com o app aberto e sem sessão)
  não teve nenhuma queda em 24 aberturas. As telas privadas ficam em `Tabs.Protected`, guardadas pela sessão.
- **Calculadoras:** Função, Estatística, Ponto de Orvalho, Dinâmica, Matrizes, Termoquímica e Estequiometria, com
  vírgula decimal também no passo a passo.
- **Conta:** com uma conta descartável, autorizada e excluída ao final: login, cálculo salvo e histórico com nomes
  legíveis, favoritos, funções personalizadas, "Sair da conta" duas vezes, link privado depois de sair e novo login,
  sem erro fatal.
- **Publicação:** o APK baixado da release tem o mesmo SHA-256.

**1.0.2** (commit `03f8bb3`, SHA-256 `5269db5c218f9f90035c7ca05f2f2d67595b8ae4143ff35063fab1b82c21dab3`):
homologada em 04/12/2026 num emulador Android 17, instalada por cima da 1.0.1.

- **Calculadoras:** as 12 foram conferidas com casos válidos, vírgula decimal, campos vazios e entradas inválidas.
- **Conta:** os testes usaram uma conta descartável, autorizada e excluída ao final:
  - login, e login inválido recusado;
  - sessão mantida ao reabrir o app;
  - cálculo salvo no histórico e visível na Web;
  - histórico da Web visível no app;
  - Meu IoT com dispositivos, medições e notificações.
- **Publicação:** o APK baixado da release tem o mesmo SHA-256.

**1.0.1** (28/11/2026, SHA-256 `4f76c19ddd2ac818c32436c364b9430423c2ad26ab2644deadeaa765062183e4`):
- instalou e abriu sem falhas;
- calculou pela MathAPI de produção;
- exibiu as mensagens de erro da API;
- contém apenas as URLs HTTPS de produção.

## Limitações conhecidas

- Apenas Android foi validado. O projeto Expo pode ser executado em iOS, mas não houve build nem teste em iOS.
- A recuperação de senha por e-mail não está disponível, porque a API não tem essa rota.
- Aplicativos já instalados só mudam de API com uma nova versão: as URLs são incorporadas ao bundle.
- Até a 1.0.2, um link externo `ceosapp://` para uma tela privada, sem sessão e com o app aberto, fechava o app.
  Corrigido na 1.0.3.
- `npm audit` aponta vulnerabilidades moderadas em `minimatch`, usado por ferramentas de build do Expo. Não fazem
  parte do APK, e a correção sugerida rebaixaria o Expo.

## Equipe

Projeto Integrador VI — Fatec Cotia:

- Leonardo Torres
- Maurício Maia
- Rhuan Silva
- Vitor Bastos

Contato: ceoscalculadora.suporte@gmail.com

## Licença

O arquivo [LICENSE](LICENSE) é a licença MIT herdada do template do Expo (copyright 650 Industries). A equipe
ainda não definiu uma licença própria para o código do CEOS.
