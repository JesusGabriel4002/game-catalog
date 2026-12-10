# Arquitetura do Game Catalog

<img src="docs/architecture/v1.png" alt="Mapa do Game Catalog: o usuário abre a SPA no navegador; rotas renderizam o catálogo, que pede ofertas ao TanStack Query, e este chama a API da CheapShark">

Uma SPA em React + Vite, sem servidor próprio. O TanStack Router cuida das rotas (`/` e `/about`), o catálogo guarda os filtros e o TanStack Query faz o cache das chamadas à API pública da CheapShark (Axios): a lista de lojas fica em cache por 1 hora, e cada combinação de filtros das ofertas tem a sua chave, mantendo a lista anterior na tela durante a troca de página.

## Fluxos

<img src="docs/architecture/flows/1-busca.png" alt="Fluxo 1: buscar ofertas" width="760">

## Atualizando os mapas

Os mapas saem de scripts: `docs/architecture/draw.py` (mapa geral), `docs/architecture/draw_flows.py` (fluxos) e `docs/assets/build.py` (banner e visão geral do README). Mude o script e rode `docs/architecture/render.sh` (precisa de Python 3 e Google Chrome).
