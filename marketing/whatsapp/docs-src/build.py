"""Génère agent-sequence.png et agent-connaissances.pdf (schéma en première page)."""
import pathlib, subprocess, markdown
here = pathlib.Path(__file__).parent
md = (here.parent / "agent-connaissances.md").read_text()
body = markdown.markdown(md, extensions=["extra", "sane_lists"])
html = f"""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>
@page {{ size: A4; margin: 18mm 16mm; }}
body {{ font-family: "Helvetica Neue", Arial, sans-serif; color: #0F172A; font-size: 11pt; line-height: 1.5; }}
h1 {{ color: #102B50; font-size: 20pt; border-bottom: 3px solid #16A34A; padding-bottom: 6px; }}
h2 {{ color: #102B50; font-size: 15pt; margin-top: 22px; }}
h3 {{ color: #16A34A; font-size: 12.5pt; margin-top: 16px; }}
blockquote {{ border-left: 4px solid #CBD5E1; margin: 0; padding: 4px 12px; color: #475569; }}
code {{ background: #EFF6FF; padding: 1px 4px; border-radius: 4px; font-size: 9.5pt; word-break: break-all; }}
.cover img {{ display: block; height: 255mm; width: auto; margin: 0 auto; }}
.cover {{ page-break-after: always; }}
</style></head><body>
<div class="cover"><img src="../agent-sequence.png"></div>
{body}</body></html>"""
(here / "_pdf.html").write_text(html)
subprocess.run(["node", str(here / "shot.js")], check=True)
