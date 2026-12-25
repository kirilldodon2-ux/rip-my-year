"""Reads a simple SVG drawing into a small grid of tones, from which the engine makes a solid thing of letters. Used by build.py."""
import math, re
import xml.etree.ElementTree as ET

from facts import Bad

G, N = .031 * .62, 60  # the engine's own grid: cells of G, from -N to N both ways
SIZE = 2 * N + 1
NAMES = {"black": 0, "white": 1, "gray": .5, "grey": .5, "silver": .75, "currentcolor": 0, "red": .3, "green": .3, "blue": .11, "yellow": .93, "orange": .68}
NOT_READ = {"text": "turn letters into paths, or leave them out", "image": "draw it with shapes", "use": "write the shape itself", "style": "put fill and stroke on each shape",
            "clipPath": "draw the visible part only", "mask": "draw the visible part only", "filter": "leave it out"}


def light(colour, name):
    """How light a colour is, 0 to 1. None for no paint."""
    c = colour.strip().lower()
    if c in ("none", "transparent"):
        return None
    m = re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{6})", c)
    if m:
        h = m[1] if len(m[1]) == 6 else "".join(x * 2 for x in m[1])
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
        return .3 * r + .59 * g + .11 * b
    if c in NAMES:
        return NAMES[c]
    raise Bad(f"{name}: the colour {colour!r} is not read. Use black, white, or #rrggbb")


def times(a, b):
    return (a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5])


def transform(text, name):
    m = (1, 0, 0, 1, 0, 0)
    for kind, inner in re.findall(r"(\w+)\s*\(([^)]*)\)", text or ""):
        v = [float(x) for x in re.findall(r"-?[\d.]+(?:e-?\d+)?", inner)]
        if kind == "translate":
            t = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif kind == "scale":
            t = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif kind == "rotate":
            c, s = math.cos(math.radians(v[0])), math.sin(math.radians(v[0]))
            t = (c, s, -s, c, 0, 0)
            if len(v) == 3:
                t = times(times((1, 0, 0, 1, v[1], v[2]), t), (1, 0, 0, 1, -v[1], -v[2]))
        elif kind == "matrix" and len(v) == 6:
            t = tuple(v)
        else:
            raise Bad(f"{name}: the transform \"{kind}\" is not read, write the final coordinates")
        m = times(m, t)
    return m


def arc(x0, y0, rx, ry, turn, large, sweep, x, y):
    rx, ry = abs(rx), abs(ry)
    if not rx or not ry or (x0, y0) == (x, y):
        return [(x, y)]
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    dx, dy = (x0 - x) / 2, (y0 - y) / 2
    a, b = c * dx + s * dy, c * dy - s * dx
    k = max(1, math.sqrt((a / rx) ** 2 + (b / ry) ** 2))
    rx, ry = rx * k, ry * k
    q = math.sqrt(max(0, (rx * ry) ** 2 - (rx * b) ** 2 - (ry * a) ** 2) / ((rx * b) ** 2 + (ry * a) ** 2)) * (-1 if large == sweep else 1)
    u, v = q * rx * b / ry, -q * ry * a / rx
    mx, my = c * u - s * v + (x0 + x) / 2, s * u + c * v + (y0 + y) / 2
    a0, a1 = math.atan2((b - v) / ry, (a - u) / rx), math.atan2((-b - v) / ry, (-a - u) / rx)
    if sweep and a1 < a0:
        a1 += math.tau
    if not sweep and a1 > a0:
        a1 -= math.tau
    n = 24
    return [(mx + rx * math.cos(t) * c - ry * math.sin(t) * s, my + rx * math.cos(t) * s + ry * math.sin(t) * c) for t in (a0 + (a1 - a0) * i / n for i in range(1, n + 1))]


def path(d, name):
    """The d of a path as lists of points, one per closed or open piece."""
    out, now, x, y, last, keep = [], [], 0., 0., "", (0., 0.)
    need = dict(M=2, L=2, H=1, V=1, C=6, S=4, Q=4, T=2, A=7, Z=0)
    for cmd, inner in re.findall(r"([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)", d):
        up, rel, n = cmd.upper(), cmd.islower(), need[cmd.upper()]
        if up == "A":  # the two flags may be written without spaces
            v = [float(p) for m in re.finditer(r"\s*,?\s*(-?[\d.]+(?:e-?\d+)?)[\s,]*(-?[\d.]+)[\s,]*(-?[\d.]+)[\s,]*([01])[\s,]*([01])[\s,]*(-?(?:\d+\.?\d*|\.\d+))[\s,]*(-?(?:\d+\.?\d*|\.\d+))", inner) for p in m.groups()]
        else:
            v = [float(p) for p in re.findall(r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", inner)]
        if up == "Z":
            if now:
                now.append(now[0]); x, y = now[0]; out.append(now); now = [(x, y)]
            last = up
            continue
        if not v or len(v) % n:
            raise Bad(f"{name}: the path command {cmd!r} has {len(v)} numbers, it takes them by {n}")
        for i in range(0, len(v), n):
            p, ox, oy = v[i:i + n], x if rel else 0, y if rel else 0
            if up == "M" and i == 0:
                if len(now) > 1:
                    out.append(now)
                x, y = p[0] + ox, p[1] + oy; now = [(x, y)]
            elif up in "ML":
                x, y = p[0] + ox, p[1] + oy; now.append((x, y))
            elif up == "H":
                x = p[0] + ox; now.append((x, y))
            elif up == "V":
                y = p[0] + oy; now.append((x, y))
            elif up == "A":
                pts = arc(x, y, p[0], p[1], p[2], p[3], p[4], p[5] + ox, p[6] + oy); now += pts; x, y = pts[-1]
            else:
                mirror = (2 * x - keep[0], 2 * y - keep[1])
                q = [(p[j] + ox, p[j + 1] + oy) for j in range(0, n, 2)]
                if up == "S":
                    q.insert(0, mirror if last in "CS" else (x, y))
                if up == "T":
                    q.insert(0, mirror if last in "QT" else (x, y))
                q.insert(0, (x, y)); keep = q[-2]
                for k in range(1, 17):
                    pts, t = q, k / 16
                    while len(pts) > 1:
                        pts = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(pts, pts[1:])]
                    now.append(pts[0])
                x, y = q[-1]
            last = up
    if len(now) > 1:
        out.append(now)
    return out


def outline(tag, e, name):
    f = lambda k, other=0: float(re.match(r"\s*-?[\d.]+", e.get(k, str(other)))[0])
    ring = lambda cx, cy, rx, ry: [[(cx + rx * math.cos(math.tau * i / 48), cy + ry * math.sin(math.tau * i / 48)) for i in range(49)]]
    if tag == "path":
        return path(e.get("d", ""), name)
    if tag == "circle":
        return ring(f("cx"), f("cy"), f("r"), f("r"))
    if tag == "ellipse":
        return ring(f("cx"), f("cy"), f("rx"), f("ry"))
    if tag == "line":
        return [[(f("x1"), f("y1")), (f("x2"), f("y2"))]]
    if tag == "rect":
        x, y, w, h = f("x"), f("y"), f("width"), f("height")
        r = min(f("rx", e.get("ry", 0)), w / 2, h / 2)
        if not r:
            return [[(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)]]
        return path(f"M{x + r} {y}H{x + w - r}A{r} {r} 0 0 1 {x + w} {y + r}V{y + h - r}A{r} {r} 0 0 1 {x + w - r} {y + h}H{x + r}A{r} {r} 0 0 1 {x} {y + h - r}V{y + r}A{r} {r} 0 0 1 {x + r} {y}Z", name)
    v = [float(p) for p in re.findall(r"[-+]?(?:\d+\.?\d*|\.\d+)", e.get("points", ""))]
    pts = list(zip(v[::2], v[1::2]))
    return [pts + pts[:1] if tag == "polygon" else pts]


def shapes(root, name):
    out = []

    def walk(e, m, style):
        tag = e.tag.split("}")[-1] if isinstance(e.tag, str) else ""
        if tag in NOT_READ:
            raise Bad(f"{name}: <{tag}> is not read: {NOT_READ[tag]}")
        if tag in ("defs", "title", "desc", "metadata", ""):
            return
        own = dict(p.split(":", 1) for p in e.get("style", "").replace(" ", "").split(";") if ":" in p)
        style = {k: own.get(k, e.get(k, style[k])) for k in style}
        m = times(m, transform(e.get("transform"), name))
        if tag in ("path", "circle", "ellipse", "line", "rect", "polygon", "polyline"):
            pieces = [[(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]) for x, y in p] for p in outline(tag, e, name)]
            fill = None if tag == "line" else light(style["fill"], name)
            line = light(style["stroke"], name)
            width = float(re.match(r"[\d.]+", style["stroke-width"])[0]) * math.sqrt(abs(m[0] * m[3] - m[1] * m[2]))
            if pieces and (fill is not None or line is not None and width):
                out.append((pieces, fill, style["fill-rule"] == "evenodd", line, width if line is not None else 0))
        for child in e:
            walk(child, m, style)

    walk(root, (1, 0, 0, 1, 0, 0), {"fill": "black", "stroke": "none", "stroke-width": "1", "fill-rule": "nonzero"})
    return out


def read(file, name):
    """A drawing as text: one letter per cell with how often it repeats. Outside is a space; d is dark, m is the body, p is pale."""
    if not file.is_file():
        raise Bad(f"drawing not found: {name}")
    text = file.read_text(encoding="utf-8-sig")
    if len(text) > 200_000 or "<!ENTITY" in text:
        raise Bad(f"{name} is too complicated. A drawing for a card is a silhouette with a few details")
    try:
        root = ET.fromstring(text)
    except ET.ParseError as err:
        raise Bad(f"{name} is not a valid SVG: {err}") from None
    found = shapes(root, name)
    if not found:
        raise Bad(f"{name} has no shapes with a fill or a stroke")
    edge = lambda i, sign, best: best(p[i] + sign * w / 2 for pieces, _, _, _, w in found for piece in pieces for p in piece)
    x0, x1, y0, y1 = edge(0, -1, min), edge(0, 1, max), edge(1, -1, min), edge(1, 1, max)
    if x1 - x0 <= 0 or y1 - y0 <= 0:
        raise Bad(f"{name} is flat: nothing to print")
    k = min(2.1 / (x1 - x0), 1.84 / (y1 - y0)) / G  # as large as the picture allows
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    grid = [[None] * SIZE for _ in range(SIZE)]
    for pieces, fill, evenodd, line, width in found:
        pieces = [[((x - cx) * k + N, (y - cy) * k + N) for x, y in p] for p in pieces]
        if fill is not None:
            for j in range(SIZE):
                hits = sorted((a[0] + (j - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), 1 if b[1] > a[1] else -1) for p in pieces for a, b in zip(p, p[1:] + p[:1]) if (a[1] <= j) != (b[1] <= j))
                turn = 0
                for (a, side), (b, _) in zip(hits, hits[1:]):
                    turn += 1 if evenodd else side
                    if turn % 2 if evenodd else turn:
                        for i in range(max(0, math.ceil(a)), min(SIZE - 1, math.floor(b)) + 1):
                            grid[j][i] = fill
        if line is not None and width:
            r = max(width * k / 2, .9)
            for p in pieces:
                for a, b in zip(p, p[1:]):
                    dx, dy = b[0] - a[0], b[1] - a[1]; q = dx * dx + dy * dy or 1e-9
                    for j in range(max(0, math.floor(min(a[1], b[1]) - r)), min(SIZE, math.ceil(max(a[1], b[1]) + r) + 1)):
                        for i in range(max(0, math.floor(min(a[0], b[0]) - r)), min(SIZE, math.ceil(max(a[0], b[0]) + r) + 1)):
                            t = max(0, min(1, ((i - a[0]) * dx + (j - a[1]) * dy) / q))
                            if (i - a[0] - t * dx) ** 2 + (j - a[1] - t * dy) ** 2 <= r * r:
                                grid[j][i] = line
    cells = [v for row in grid for v in row if v is not None]
    full = lambda i, j: 0 <= i < SIZE and 0 <= j < SIZE and grid[j][i] is not None
    solid = sum(all(full(i + a, j + b) for a in (-1, 0, 1) for b in (-1, 0, 1)) for j in range(SIZE) for i in range(SIZE) if grid[j][i] is not None)
    if len(cells) < SIZE * SIZE * .06 or solid < len(cells) * .55:
        raise Bad(f"{name} is too thin to print in letters. Draw a filled silhouette, with nothing thinner than a twentieth of its width")
    tones = sorted(set(round(v, 1) for v in cells), key=lambda t: -sum(round(v, 1) == t for v in cells))
    body = tones[0]  # the tone that covers most is the body; what is clearly darker or lighter is a detail
    sign = lambda v: " " if v is None else "d" if v < body - .18 else "p" if v > body + .18 else "m"
    flat = "".join(sign(v) for row in grid for v in row)
    return re.sub(r"(.)\1*", lambda m: m[1] + (str(len(m[0])) if len(m[0]) > 1 else ""), flat)
