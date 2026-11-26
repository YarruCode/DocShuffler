"""Build a file with pasted-markup leftovers and a control with legitimate look-alikes (python-docx).

Usage: python -I -X utf8 gen_leftovers.py <out_dir>
"""
import sys
from docx import Document
from docx.opc.constants import RELATIONSHIP_TYPE as RT

out = sys.argv[1]

d = Document()
d.add_paragraph("The result is stable under heating.:contentReference[oaicite:0]{index=0}")
d.add_paragraph("See the source 【4:0†source】 for details.")
d.add_paragraph("Reference: https://example.org/page?utm_source=chatgpt.com")
d.add_paragraph("We compute \\frac{a}{b} and \\textbf{this} using $\\alpha + \\beta$ in the text.")
d.add_paragraph("\\begin{equation} E = mc^2 \\end{equation}")
d.add_paragraph("| Material | alpha |")
d.add_paragraph("|---|---|")
d.add_paragraph("As an AI language model, I cannot verify this value.")
d.add_paragraph("Invisible​ zero​ width​ spaces​ here and soft­hyphen.")
d.part.relate_to("https://example.org/x?utm_source=chatgpt.com", RT.HYPERLINK, is_external=True)
for i in range(6):
    d.add_paragraph(f"Filler paragraph {i} with ordinary words so the document has some length to it.")
d.save(out + "/leftovers_dirty.docx")

c = Document()
for line in ["- first typed bullet", "- second typed bullet", "Distance of 10 km and the 5 % case.",
             "The word ChatGPT appears in this sentence as a topic, not as an artifact.",
             "A plain minus -5 and a hyphen-ated word.", "Use a “quote” and an em dash — here."]:
    c.add_paragraph(line)
for i in range(6):
    c.add_paragraph(f"Filler paragraph {i} with ordinary words so the document has some length to it.")
c.save(out + "/leftovers_control.docx")
print("ok")
