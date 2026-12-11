"""Inline the small app scripts to avoid sequential startup network requests."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
files=['offline-ocr.js','browser-ocr.js','parser.js','paste.js','install.js']
body='\n;\n'.join('// '+name+'\n'+(root/name).read_text() for name in files)
assert '</script' not in body.lower()
p=root/'index.html';s=p.read_text();start=s.index('<!-- WEB_APP_START -->');end=s.index('<!-- WEB_APP_END -->',start)+len('<!-- WEB_APP_END -->')
p.write_text(s[:start]+'<!-- WEB_APP_START -->\n<script>\n'+body+'\n</script>\n<!-- WEB_APP_END -->'+s[end:])
print('Web app bundled:',len(body.encode()),'bytes; OCR library loads on demand')
