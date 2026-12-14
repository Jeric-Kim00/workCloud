"""빌드한 덱의 표지·마무리 로고를 공식 회사 로고(logo-timely)로 바꾼다.

timely-deck 키트는 표지에 "Timely AI" 로고를 넣는다. 이 덱은 Timely AI와 Timely Router를 함께 다루므로
공식 에셋 묶음의 회사 로고를 쓴다. path는 건드리지 않고 fill 색과 viewBox만 바꾼 사본을 넣는다.
크기와 위치는 키트 로고의 심볼과 같게 맞춘다.

  python apply_logo.py build/deck.light.html
"""
import base64, io, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ASSETS = Path(r"C:\Users\kmk90\Documents\claude\timely-brand-assets\logo")
BOX_W = 164.0  # 키트 CSS: .lockup 배경 너비(px)


def bbox(pg, svg, symbol_only=False):
    pg.set_content("<body style='margin:0'>" + svg)
    return pg.evaluate(
        """(symbolOnly) => {
          const paths = [...document.querySelectorAll('svg path')].filter(p => !p.closest('clipPath') && !p.closest('defs'));
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          const out = [];
          for (const p of paths) { const b = p.getBBox(); out.push([b.x, b.y, b.width, b.height]);
            x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }
          return { all: [x0, y0, x1 - x0, y1 - y0], paths: out };
        }""",
        symbol_only,
    )


def main(path):
    html = io.open(path, encoding="utf-8").read()
    pat = re.compile(r'(--deck-logo-lockup(?:-cover)?:\s*url\(")data:image/svg\+xml;base64,([^"]+)("\))')
    found = pat.findall(html)
    if not found:
        sys.exit("로고 변수를 찾지 못했습니다.")
    kit = base64.b64decode(found[0][1]).decode("utf-8")
    official = io.open(ASSETS / "logo-timely.svg", encoding="utf-8").read()
    official_ai = io.open(ASSETS / "logo-timely-ai.svg", encoding="utf-8").read()
    kit_vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', kit).group(1).split()]

    with sync_playwright() as pw:
        br = pw.chromium.launch()
        pg = br.new_page()
        k, a, o = bbox(pg, kit), bbox(pg, official_ai), bbox(pg, official)
        br.close()

    px = BOX_W / kit_vb[2]                      # 키트 로고 1단위가 화면에서 몇 px 인지
    s = (k["all"][2] * px) / a["all"][2]        # 공식 Timely AI 로고가 키트와 같은 크기가 되는 배율(px/단위)
    off_x, off_y = k["all"][0] * px / s, k["all"][1] * px / s
    vb_w, vb_h = BOX_W / s, (BOX_W * kit_vb[3] / kit_vb[2]) / s
    vb = "%.2f %.2f %.2f %.2f" % (o["all"][0] - off_x, o["all"][1] - off_y, vb_w, vb_h)

    def copy(fill):
        svg = re.sub(r'viewBox="[^"]+"', 'viewBox="%s"' % vb, official, count=1)
        svg = re.sub(r'<svg width="[^"]+" height="[^"]+"', '<svg width="%.2f" height="%.2f"' % (vb_w, vb_h), svg, count=1)
        svg = re.sub(r"<defs>.*?</defs>", "", svg, flags=re.S)          # 캔버스 크기의 자르기 틀은 viewBox를 줄이면 필요 없다
        svg = re.sub(r'\sclip-path="[^"]+"', "", svg)
        if fill != "black":
            svg = svg.replace('fill="black"', 'fill="%s"' % fill)
        return base64.b64encode(svg.encode("utf-8")).decode("ascii")

    n = [0]

    def sub(m):
        n[0] += 1
        fill = "white" if "fill=\"white\"" in base64.b64decode(m.group(2)).decode("utf-8") or m.group(1).startswith("--deck-logo-lockup-cover") else "black"
        return m.group(1) + "data:image/svg+xml;base64," + copy(fill) + m.group(3)

    io.open(path, "w", encoding="utf-8", newline="").write(pat.sub(sub, html))
    print("replaced", n[0], "viewBox", vb, "official bbox", [round(v, 1) for v in o["all"]], "paths", len(o["paths"]))


if __name__ == "__main__":
    main(sys.argv[1])
