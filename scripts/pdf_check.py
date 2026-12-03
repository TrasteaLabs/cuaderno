"""Revisa un PDF de álbum: páginas, tamaño, fuentes, resolución de las fotos y una hoja de contactos."""
import sys
import pymupdf

path, sheet = sys.argv[1], sys.argv[2]
doc = pymupdf.open(path)
print('páginas:', doc.page_count)
sizes = {(round(p.rect.width / 72 * 25.4, 1), round(p.rect.height / 72 * 25.4, 1)) for p in doc}
print('tamaños (mm):', sizes)
fonts = set()
for p in doc:
    for f in p.get_fonts():
        fonts.add(f[3])
print('fuentes:', sorted(fonts))
low = []
for i, p in enumerate(doc):
    for img in p.get_image_info(xrefs=True):
        w_in = (img['bbox'][2] - img['bbox'][0]) / 72
        if w_in > 0.3 and img['width'] / w_in < 150:
            low.append((i + 1, img['width'], round(img['width'] / w_in)))
print('fotos por debajo de 150 ppp:', low[:10], '…' if len(low) > 10 else '')
# Hoja de contactos: 4 páginas por fila
cols, size = 4, 300
rows = (doc.page_count + cols - 1) // cols
out = pymupdf.open()
page = out.new_page(width=cols * size, height=rows * size)
for i, p in enumerate(doc):
    r = pymupdf.Rect((i % cols) * size + 6, (i // cols) * size + 6, (i % cols + 1) * size - 6, (i // cols + 1) * size - 6)
    page.show_pdf_page(r, doc, i)
page.get_pixmap(dpi=72).save(sheet)
print('hoja:', sheet)
