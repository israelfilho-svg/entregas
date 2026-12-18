# Entregas — notas para o Claude Code

Veja o README.md para a estrutura. Regras do projeto:

- JavaScript puro (ES5 com `var` e funções), sem framework e sem etapa de build. As páginas usam caminhos relativos, porque o GitHub Pages serve o app numa subpasta.
- O repositório vai ser **público**. Nunca commitar `backend/Config.gs`, `.clasp.json` nem dados de clientes. `js/config.js` pode ir para o repositório, porque guarda só a URL e a segurança vem do login.
- Backend: toda ação nova entra na tabela `ACOES` em `backend/Api.gs` com os perfis permitidos. Ações por filial devem chamar `exigirFilial`/`filiaisPermitidas`.
- Colunas novas: acrescente no fim da lista em `backend/Esquema.gs` e rode `instalar()` de novo (ela só cria o que falta).
- Escritas que podem colidir (aceitar pedido, criar ID) ficam dentro de `comTrava`.
- Depois de mudar o backend: `node tests/backend.test.js`, depois `npx @google/clasp push --force`, depois atualizar a implantação existente (`create-deployment -i <id>`) para a URL não mudar.
- Ao adicionar arquivo ao app, inclua-o em `ARQUIVOS` no `sw.js` e aumente `VERSAO`.
- `legado/` guarda o código antigo (mapa Leaflet, GPS, otimizador de rota, estatísticas) para reaproveitar nas etapas 2 a 5. Ele não é carregado pelo app e fica **fora do repositório público** (está no `.gitignore`).
- Texto vindo do usuário só entra na planilha por `inserir`/`atualizarLinha`, que passam por `textoSeguro` (evita fórmula).
- Textos para o usuário ficam em português do Brasil.

Etapas: 1 base (login, sessões, PWA, equipe) → 2 fluxo de pedido → 3 pagamento e acerto por rota → 4 offline, foto e GPS → 5 cadastros e relatórios.
