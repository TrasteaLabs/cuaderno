"""Hoja de contactos de las capturas de «Cuaderno dev» (encargo 001, P2; plan «Herramientas de prueba»).

Recorta la barra de estado de cada captura (que no se cuele una notificación personal), la reduce a 450 px de ancho
y las monta en una hoja con su número y su nombre. Lee lo que dejó `scripts/capturas.mjs` en `capturas.json`.

    python -I scripts/hoja.py <carpeta> <hoja.png> [--columnas 4]

Necesita Python 3.12 con PyMuPDF. La hoja se mira antes de guardarla en el repo.
"""

import json
import sys
from pathlib import Path

import pymupdf

THUMB_W = 450
GAP = 24
LABEL_H = 40
BG = (0.96, 0.96, 0.95)


def main(argv: list[str]) -> None:
    if len(argv) < 2:
        raise SystemExit(__doc__)
    folder, out = Path(argv[0]), Path(argv[1])
    cols = int(argv[argv.index("--columnas") + 1]) if "--columnas" in argv else 4
    meta_file = folder / "capturas.json"
    meta = json.loads(meta_file.read_text(encoding="utf-8")) if meta_file.exists() else {}
    files = sorted(p for p in folder.glob("*.png") if p.resolve() != out.resolve())
    if not files:
        raise SystemExit(f"No hay capturas en {folder}")

    thumbs = []
    for f in files:
        img = pymupdf.open(str(f))
        px_h = pymupdf.Pixmap(str(f)).height
        src = pymupdf.open("pdf", img.convert_to_pdf())
        r = src[0].rect
        info = meta.get(f.name, {})
        # La barra de estado: lo que midió capturas.mjs y, como poco, el 4 % de arriba.
        bar = max(int(info.get("barra", 0)), round(px_h * 0.04)) * r.height / px_h
        clip = pymupdf.Rect(0, bar, r.width, r.height)
        h = round(clip.height * THUMB_W / clip.width)
        thumbs.append(((src, clip), h, f"{info.get('id', f.stem)} · {info.get('name', f.stem)} · {info.get('tema', '')}"))

    rows = (len(thumbs) + cols - 1) // cols
    row_h = [max(h for _, h, _ in thumbs[r * cols : (r + 1) * cols]) for r in range(rows)]
    width = cols * THUMB_W + (cols + 1) * GAP
    height = sum(row_h) + rows * (LABEL_H + GAP) + GAP
    doc = pymupdf.open()
    page = doc.new_page(width=width, height=height)
    page.draw_rect(page.rect, color=None, fill=BG)
    y = GAP
    for r in range(rows):
        for c, (pix, h, label) in enumerate(thumbs[r * cols : (r + 1) * cols]):
            x = GAP + c * (THUMB_W + GAP)
            src, clip = pix
            page.show_pdf_page(pymupdf.Rect(x, y, x + THUMB_W, y + h), src, 0, clip=clip)
            page.insert_textbox(pymupdf.Rect(x, y + h + 6, x + THUMB_W, y + h + LABEL_H), label, fontsize=15, color=(0.15, 0.15, 0.15))
        y += row_h[r] + LABEL_H + GAP
    page.get_pixmap(dpi=72).save(str(out))
    print(f"{out} · {len(thumbs)} capturas · {width}×{height} px")


if __name__ == "__main__":
    main(sys.argv[1:])
