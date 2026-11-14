# SCRUM-81 — Meu IoT Mobile

Aba IoT no Expo Router existente, protegida pelo NavigationGate. Cadastro, pareamento, edição/revogação, sensores dinâmicos, indicadores nativos, histórico/paginação/filtros, READ_ONCE, pedidos/cancelamento e notificações persistentes. Puxe para atualizar. O sino global abre a lista; notificações levam ao pedido e evento persistidos.

O Provider global consulta a cada 15 s em foreground e consulta novamente quando AppState retorna a active. Avisos dentro do aplicativo não equivalem a push com o app fechado. A credencial de sessão continua no mecanismo apiClient/Secure Store existente; EXPO_PUBLIC_LOGIN_API_URL contém apenas uma URL pública, nunca chaves.

Documentação lida conforme AGENTS.md: [SDK57](https://docs.expo.dev/versions/v57.0.0/), [índice Expo](https://docs.expo.dev/llms.txt), [Router](https://docs.expo.dev/router/introduction.md). Sem novas dependências nativas ou geração de android/ios. Indicadores mostram valores/datas em componentes nativos; não misturam unidades nem fabricam valores ausentes.

Validação: `npm run lint`, `npm test`, `npx expo export --platform web`. Verificação de fontes JS e imports: `node node_modules/typescript/bin/tsc --noEmit --allowJs --checkJs false --jsx react-native --skipLibCheck --target es2022 --moduleResolution bundler --module preserve "src/app/(app)/iot.js" src/contexts/IoTNotificationContext.js src/services/iotService.js`. O projeto é JavaScript; esse comando verifica parsing/resolução, sem alegar tipagem estática estrita de componentes JS.

Os dez testes executam cards/indicadores com primitives nativas substituídas para renderização e usam HTTP real local para verificar sessão, paginação, idempotência e renovação concorrente de token. Uma falha temporária no refresh conserva a sessão; refresh inválido a encerra. A renovação usa o Secure Store existente e uma única promessa compartilhada.

QA executado no Pixel_5 com Android17/Expo Go57.0.9: login, estado vazio, cadastro e pareamento, pedido assíncrono, navegação para Calculadoras, toast global, link para quatro medições, marcação como lida e histórico/sessão preservados após force-stop/reabertura. O Backend e o Mongo eram reais e descartáveis; o dispositivo era explicitamente simulado. [Registro e limites](evidence/us42-android-qa.json), [aviso global](evidence/android-global-notification.png), [resultado](evidence/android-iot-result.png), [histórico após reinício](evidence/android-iot-history-after-restart.png). Export Web não substitui teste no Android/iOS. Não houve execução em iOS nem publicação de build assinado.

[Arquitetura, contrato, limites, firmware, deploy/rollback e matriz Jira](https://github.com/RHU4N/ceos-mensageria/blob/main/docs/us42-platform.md). Dispositivos desvinculados com medições próprias continuam disponíveis somente para histórico, com comandos e gestão de credenciais desabilitados.
