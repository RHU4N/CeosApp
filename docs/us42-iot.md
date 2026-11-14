# SCRUM-81 — Meu IoT Mobile

Aba IoT no Expo Router existente, protegida pelo NavigationGate. Cadastro, pareamento, edição/revogação, sensores dinâmicos, indicadores nativos, histórico/paginação/filtros, READ_ONCE, pedidos/cancelamento e notificações persistentes. Puxe para atualizar. O sino global abre a lista; notificações levam ao pedido e evento persistidos.

O Provider global consulta a cada 15 s em foreground e consulta novamente quando AppState retorna a active. Avisos dentro do aplicativo não equivalem a push com o app fechado. A credencial de sessão continua no mecanismo apiClient/Secure Store existente; EXPO_PUBLIC_LOGIN_API_URL contém apenas uma URL pública, nunca chaves.

Documentação lida conforme AGENTS.md: [SDK57](https://docs.expo.dev/versions/v57.0.0/), [índice Expo](https://docs.expo.dev/llms.txt), [Router](https://docs.expo.dev/router/introduction.md). Sem novas dependências nativas ou geração de android/ios. Indicadores mostram valores/datas em componentes nativos; não misturam unidades nem fabricam valores ausentes.

Validação: `npm run lint`, `npm test`, `npx expo export --platform web`. Verificação de fontes JS e imports: `node node_modules/typescript/bin/tsc --noEmit --allowJs --checkJs false --jsx react-native --skipLibCheck --target es2022 --moduleResolution bundler --module preserve "src/app/(app)/iot.js" src/contexts/IoTNotificationContext.js src/services/iotService.js`. O projeto é JavaScript; esse comando verifica parsing/resolução, sem alegar tipagem estática estrita de componentes JS.

Os testes executam cards/indicadores com primitives nativas substituídas para renderização e usam HTTP real local para verificar sessão, paginação e idempotência do client. Export Web não substitui teste no Android/iOS. Evidências visuais e QA de dispositivo devem indicar explicitamente plataforma/versão e ambiente.

[Arquitetura, contrato, limites, firmware, deploy/rollback e matriz Jira](https://github.com/RHU4N/ceos-mensageria/blob/feat/SCRUM-81-iot-multiusuario/docs/us42-platform.md).
