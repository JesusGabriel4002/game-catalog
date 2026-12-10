#!/usr/bin/env python3
"""One map per flow (docs/architecture/flows/*.svg), in the same style as v1.svg: only the boxes the
flow touches, arrows numbered in order. The flows below are the example to replace.
Run: docs/architecture/render.sh"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from draw import box, arrow, svg  # also redraws v1, unchanged

OUT = os.path.join(os.path.dirname(__file__), "flows")
os.makedirs(OUT, exist_ok=True)
def save(name, w, h, title, sub, parts):
    open(os.path.join(OUT, name + ".svg"), "w").write(svg(w, h, title, sub, "".join(parts)))

cat_ = lambda x, y, cap=None: box(x, y, "Catálogo", "React", "indigo", cap, icons=("monitor",), kind="part")
qry = lambda x, y, cap=None: box(x, y, "TanStack Query", "cache", "orange", cap, icons=("queue",))
cs = lambda x, y, cap=None: box(x, y, "CheapShark", "API pública", "slate", cap, icons=("globe",), kind="api")

save("1-busca", 1580, 360, "Fluxo 1 · Buscar ofertas", "Cada combinação de filtros vira uma chave de cache; a lista anterior fica na tela enquanto a nova chega.", [
    box(40, 140, "Usuário", "navegador", "slate", icons=("user",)), cat_(460, 140, "título · loja · preço · página"),
    qry(880, 140, "chave ['deals', filtros]"), cs(1300, 140, "X-Total-Page-Count"),
    arrow([(260, 172), (460, 172)], "1. filtra", flow="busca"),
    arrow([(680, 172), (880, 172)], "2. useQuery", flow="busca"),
    arrow([(1100, 172), (1300, 172)], "3. GET /deals", flow="busca"),
    arrow([(1410, 140), (1410, 90), (570, 90), (570, 140)], "4. ofertas + total de páginas (título exato primeiro)", at=0.5, flow="busca"),
])
print("flows ok")
