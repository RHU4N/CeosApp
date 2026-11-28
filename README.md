# CeosApp

Aplicação mobile do CEOS, construída com React Native e Expo. O projeto `Ceos` continua sendo o front-end web de referência; esta pasta contém exclusivamente a adaptação mobile, com navegação e interação próprias para Android e iOS.

## Tecnologias

- React Native 0.86 e Expo SDK 57
- Expo Router para rotas por arquivos e tabs
- `react-native-safe-area-context` para notch, barra de status e área inferior
- `expo-secure-store` para access e refresh JWT
- AsyncStorage para a cópia não sensível do perfil

## Instalação e execução

```bash
cd CeosApp
npm ci --legacy-peer-deps
Copy-Item .env.example .env
npx.cmd expo start --clear --lan --port 8082
```

O exemplo usa as APIs Azure públicas, que funcionam tanto no emulador quanto no aparelho físico. Para desenvolver com backends locais, configure `.env.local`: no Android Emulator, use `http://10.0.2.2:8081` e `http://10.0.2.2:8080`; em aparelho físico, use um endereço LAN acessível, por exemplo `http://192.168.x.x:8081`. Não use `localhost` para um dispositivo físico. O Expo usa a porta `8082` neste projeto porque a `8081` pode pertencer à LoginAPICeos local.

No terminal do Expo: pressione `a` para Android, `i` para iOS (macOS/Xcode) ou leia o QR Code pelo Expo Go. Os backends locais só precisam ser executados se você tiver escolhido URLs locais.

## Organização

```text
src/
  app/                 rotas Expo Router; tabs e telas de autenticação
  components/          controles reutilizáveis e estados de feedback
  config/              URLs públicas de ambiente
  constants/           tema visual CEOS
  contexts/            sessão e usuário autenticado
  services/            clientes HTTP, autenticação, cálculos e dados pessoais
```

As tabs oferecem Início, Calculadoras, Histórico e Perfil. Favoritos, funções personalizadas e detalhes de calculadoras são telas empilhadas para não sobrecarregar a navegação inferior.

## APIs e autenticação

- **MathAPI:** usa contratos existentes, incluindo `POST /funcao/:tipo`, `POST /analise/:tipo` e `POST /financeiro/...`.
- **LoginAPICeos:** usa `/auth`, `/users`, `/historicos`, `/favorites` e `/custom-functions`. O login mobile envia o cabeçalho `X-CEOS-Client: mobile`; a API retorna o par JWT somente neste fluxo, enquanto o front web preserva o fluxo por cookie HttpOnly.
- O access token e refresh token ficam no SecureStore. O perfil, que não é segredo, é mantido no AsyncStorage. O `AuthContext` restaura a sessão antes de liberar rotas privadas e renova o access token com o refresh token quando necessário.

As variáveis `EXPO_PUBLIC_LOGIN_API_URL` e `EXPO_PUBLIC_MATH_API_URL` são URLs, portanto podem ser expostas no bundle. Não inclua segredos, credenciais nem JWT em variáveis `EXPO_PUBLIC_`.

Produção usa Login `https://loginapi-ceos.azurewebsites.net` e Math `https://mathapi-ceos.azurewebsites.net`, definidos em `.env.production` e como fallback nativo de release. O Mobile acessa Login diretamente com Bearer; `/api/login` é um proxy exclusivo do Web Vercel. Variáveis explícitas do ambiente/EAS ou `.env.local` podem substituir esses valores: confira o ambiente usado ao gerar cada versão. As URLs são incorporadas ao bundle; aplicativos já instalados precisam receber uma nova versão ou uma atualização compatível do bundle para mudar de destino. Referência: [variáveis no Expo](https://docs.expo.dev/guides/environment-variables/).

## Ambientes e APK de teste

| Ambiente | Como | APIs |
|---|---|---|
| Desenvolvimento isolado | `npm run start:isolated` | locais (`localhost`; no emulador vira `10.0.2.2`) — não grava dados reais |
| Desenvolvimento padrão | `npx expo start` com `.env` copiado de `.env.example` | **produção** (grava dados reais; o app avisa no console) |
| Preview (APK interno) | perfil `preview` de `eas.json` | produção, definido explicitamente no perfil |
| Release | `.env.production` | produção |

`eas.json` define apenas o perfil `preview` (distribuição interna, APK). Não há perfil de loja, `channel` nem EAS Update. Identificador Android: `com.rhu4n.ceosapp` (`app.json`). APK pela nuvem: `eas build --platform android --profile preview` (exige `eas login`). APK local (usado na entrega): `npx expo prebuild -p android --clean` e `android/gradlew assembleRelease` com `JAVA_HOME` apontando para um JDK 17, a partir de um caminho sem acentos/espaços (o NDK/CMake falha com caracteres especiais). O Expo SDK 57 documenta JDK 17 para builds locais Android; JDK 25 não é suportado.

## Estado atual e próximas evoluções

A base cobre login, cadastro, perfil, funções/combinações/financeiro, histórico, favoritos e listagem de funções personalizadas. Física, química, criação/edição de funções personalizadas e recuperação de senha permanecem preparadas para stories específicas; seus contratos não foram inventados no mobile.

## Verificação

```bash
npx.cmd expo-doctor
npx.cmd expo lint
npx.cmd expo start --clear
```

O projeto não usa HTML, CSS web, `localStorage` ou `sessionStorage`.
