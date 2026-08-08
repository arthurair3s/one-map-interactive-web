@AGENTS.md

# one-map-interactive-web

Next.js + React Three Fiber frontend do projeto One Piece Interactive Map. Ver `README.md` para stack e como rodar.

## Documentação viva

A documentação canônica do projeto (escopo do frontend, arquitetura de rotas, design system, contrato de API do backend) vive no repo irmão `one-map-interactive`, pasta `docs/`, esperado no caminho relativo `../docs/` a partir da raiz deste repo (assumindo os repos clonados lado a lado — ver `CLAUDE.md` daquele repo).

**Regra: sempre que uma mudança relevante acontecer aqui** — uma feature nova, uma decisão de arquitetura (rendering, rotas, estado), um componente novo do design system, uma mudança na forma de consumir a API — o doc correspondente precisa refletir isso. Nunca deixe uma mudança arquitetural sem registro em algum `.md`.

1. **Se `../docs/` existir** (caso normal): atualize o arquivo `.md` relevante lá diretamente (`frontend-planning.md` ou `design-system.md`, tipicamente), como parte do mesmo trabalho — não como tarefa separada depois.

2. **Se `../docs/` não existir** (repo clonado sozinho, fora da estrutura de irmãos, ou pasta de docs indisponível por qualquer motivo): registre a mudança em `docs-pending/<mesmo-nome-do-arquivo-canônico>.md`, aqui dentro deste repo (ex.: `docs-pending/frontend-planning.md`). Crie o arquivo se ainda não existir, usando como base o escopo atual conhecido. No topo do arquivo, inclua sempre esta linha:
   ```
   <!-- PENDENTE: mesclar em ../one-map-interactive/docs/<nome>.md e apagar este arquivo -->
   ```
   Isso torna a reconciliação inequívoca mesmo em uma sessão futura sem este contexto.

3. **No início de qualquer sessão de trabalho neste repo**, verifique proativamente se `../docs/` voltou a existir e se há arquivos em `docs-pending/`. Se sim: mescle cada `docs-pending/<nome>.md` no `../docs/<nome>.md` correspondente, apague o arquivo pendente, e remova a pasta `docs-pending/` se ficar vazia. Não espere o usuário pedir — isso é parte do fluxo normal.

`docs-pending/` é rastreado no git (não é ignorado) — o conteúdo é real e não pode se perder entre sessões só porque ainda não foi reconciliado.
