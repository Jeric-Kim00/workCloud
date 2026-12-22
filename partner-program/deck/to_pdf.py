"""빌드한 덱(한 파일 HTML)을 장마다 한 쪽인 16:9 PDF로 뽑는다.

브라우저 인쇄 창 대신 쓴다. 쪽 크기 1920x1080px, 배경 인쇄, 여백 0.

  python to_pdf.py build7/deck.light.html "build7/Timely Partner Program 소개.pdf"
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
src, out = Path(sys.argv[1]), sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1920, 'height': 1080})
    pg.goto(src.resolve().as_uri()); pg.wait_for_timeout(1500)
    pg.evaluate("document.fonts.ready")
    pg.emulate_media(media='print')
    pg.pdf(path=out, width='1920px', height='1080px', print_background=True, prefer_css_page_size=True, margin={'top': '0', 'right': '0', 'bottom': '0', 'left': '0'})
    b.close()
print('ok')
