#!/usr/bin/env python3
"""Badge frame generator for the TierStats player cards (tierstats/cards), v4.

Everything is measured from the gold reference badge (769x1024 webp), mapped so the
badge bounding box (x 45..721, y 6..1023 px) fills the 360x580 card space.

Model (all curves smooth; straight parts are exact lines):
  SH    base shield outline (crest with U-dips and side tips, shoulders, corner sweep,
        straight sides, big bottom-left corner sweep, straight base V).
  CO    corner plate outer curve (top edge, chamfer, straight side, end fillet).
  WO    bottom wing outer curve (top slant, straight side, bottom-left sweep, bottom edge,
        chisel end cut).
  Offset profiles d(t) along SH give: band, top pale/gold face, bright inner lip, groove,
  rail and panel.  Every band is a difference of two inward
  sweeps of SH (Sweeper.sweep: per-segment rectangles + mitre fans, clipped to SH), so the
  sweeps are nested by construction and bands meet exactly, including at sharp corners.

The script writes:
  - the frame CSS block in src/cards.css (and cards.css),
  - the frame markup + JS constants + canvas frame() in src/cards.js, all from the same
    tone table and gradient stop table (DOM and PNG export cannot drift apart),
  then runs tools/build.mjs.
"""
import itertools, json, math, re, subprocess, sys
from pathlib import Path
from shapely.geometry import Polygon, MultiPolygon, GeometryCollection, box
from shapely.ops import unary_union
from shapely import affinity

# ---------------------------------------------------------------- curve helpers
def cr(pts, step=0.4):
    """Open Catmull-Rom spline through pts, sampled about every `step` units."""
    P = list(pts); n = len(P); out = []
    for i in range(n - 1):
        p0 = P[max(0, i - 1)]; p1 = P[i]; p2 = P[i + 1]; p3 = P[min(n - 1, i + 2)]
        d = math.hypot(p2[0] - p1[0], p2[1] - p1[1]); k = max(2, int(math.ceil(d / step)))
        for j in range(k):
            t = j / k; t2 = t * t; t3 = t2 * t
            out.append((0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)))
    out.append(tuple(P[-1])); return out
def ln(a, b, step=0.4):
    d = math.hypot(b[0] - a[0], b[1] - a[1]); k = max(1, int(math.ceil(d / step)))
    return [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k + 1)]
def join(*parts):
    out = []
    for part in parts:
        for p in part:
            if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-6: out.append((float(p[0]), float(p[1])))
    return out
def mirror_pts(pts): return [(360.0 - x, y) for x, y in pts]
def mirror(g): return affinity.scale(g, xfact=-1.0, yfact=1.0, origin=(180, 0))
def clean(g):
    if g.is_empty: return g
    if not g.is_valid: g = g.buffer(0)
    if g.geom_type == 'GeometryCollection':
        g = _uall([x for x in g.geoms if x.geom_type in ('Polygon', 'MultiPolygon')])
    return g
def _quad(pts):
    pg = Polygon(pts)
    if not pg.is_valid: pg = pg.buffer(0)
    if pg.geom_type == 'GeometryCollection': pg = _uall([x for x in pg.geoms if x.geom_type in ('Polygon', 'MultiPolygon')])
    return pg if (not pg.is_empty and pg.area > 1e-9 and pg.geom_type in ('Polygon', 'MultiPolygon')) else None
def _uall(polys, grid=None):
    try: return unary_union(polys)
    except Exception: return unary_union(polys, grid_size=grid or 1e-5)
def prune(g, amin=0.12):
    """Drop hairline fragments (parts and holes below amin square units) left by band differences."""
    if g.is_empty: return g
    if g.geom_type == 'Polygon':
        holes = [r for r in g.interiors if Polygon(r).area >= amin]
        ext = list(g.exterior.coords)
        if len(holes) == len(g.interiors): return g
        return Polygon(ext, holes)
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'):
        parts = []
        for x in g.geoms:
            q = prune(x, amin) if x.geom_type in ('Polygon', 'MultiPolygon') else None
            if q is not None and not q.is_empty: parts.append(q)
        return clean(_uall(parts)) if parts else Polygon()
    return g
def both(g):
    m = mirror(g)
    try: return clean(unary_union([g, m]))
    except Exception: return clean(_uall([clean(g.buffer(0)), clean(m.buffer(0))], 1e-4))
def mkpoly(pts):
    pts = [tuple(p) for p in pts]; out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-7: out.append(p)
    if len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) < 1e-7: out.pop()
    return clean(Polygon(out))
def diff(a, b):
    a = clean(a); b = clean(b)
    try: return clean(a.difference(b))
    except Exception: return clean(a.buffer(0).difference(b.buffer(0)))
def inter(a, b):
    a = clean(a); b = clean(b)
    try: return clean(a.intersection(b))
    except Exception: return clean(a.buffer(0).intersection(b.buffer(0)))

class Curve:
    def __init__(self, pts):
        self.pts = [(float(x), float(y)) for x, y in pts]
        self.s = [0.0]
        for i in range(1, len(self.pts)):
            self.s.append(self.s[-1] + math.hypot(self.pts[i][0] - self.pts[i - 1][0], self.pts[i][1] - self.pts[i - 1][1]))
        self.len = self.s[-1]

def prof(t, stations):
    """smoothstep interpolation through [(t, value), ...] (t ascending)"""
    if t <= stations[0][0]: return stations[0][1]
    if t >= stations[-1][0]: return stations[-1][1]
    for i in range(len(stations) - 1):
        t0, v0 = stations[i]; t1, v1 = stations[i + 1]
        if t0 <= t <= t1:
            if t1 - t0 < 1e-9: return v1
            u = (t - t0) / (t1 - t0); u = u * u * (3 - 2 * u)
            return v0 + (v1 - v0) * u
    return stations[-1][1]

class Sweeper:
    """Inward sweeps of the closed shield outline SH (robust at sharp corners).

    sweep(w) is the region between the outline and the inward offset w(t) (scalar or per-vertex
    list).  It is the union of one rectangle per outline segment (constant segment normal, so it
    never folds) and one mitre fan per corner vertex, clipped to the outline.  sweep(w) grows
    monotonically with w, so ribbon(a, b) = sweep(b) - sweep(a) gives nested, non-overlapping
    bands whose inner boundary is the true envelope of the sweep (no overlap at sharp corners,
    no holes, no slivers)."""
    def __init__(self, P, ring=None):
        self.P = [(float(x), float(y)) for x, y in P]
        self.ring = ring
        self._c = {}
        n = self.n = len(self.P)
        A = sum(self.P[i][0] * self.P[(i + 1) % n][1] - self.P[(i + 1) % n][0] * self.P[i][1] for i in range(n))
        self.sgn = -1.0 if A < 0 else 1.0
        U = []
        for i in range(n):
            j = (i + 1) % n; dx = self.P[j][0] - self.P[i][0]; dy = self.P[j][1] - self.P[i][1]; L = math.hypot(dx, dy) or 1.0
            U.append((self.sgn * -dy / L, self.sgn * dx / L))      # inward unit normal of segment i
        self.U = U

    def quads(self, w, segs):
        """Rectangles (offset 0..w) for the segments in segs plus mitre fans at their vertices."""
        n = self.n; P = self.P; U = self.U
        if not isinstance(w, (list, tuple)): w = [w] * n
        segs = set(segs)
        polys = []
        for i in segs:
            j = (i + 1) % n
            if w[i] <= 1e-9 and w[j] <= 1e-9: continue
            p = P[i]; q = P[j]; u = U[i]
            pg = _quad([p, q, (q[0] + u[0] * w[j], q[1] + u[1] * w[j]), (p[0] + u[0] * w[i], p[1] + u[1] * w[i])])
            if pg is not None: polys.append(pg)
        verts = set()
        for i in segs: verts.add(i); verts.add((i + 1) % n)
        for i in verts:
            ww = w[i]
            if ww <= 1e-9: continue
            ua = U[(i - 1) % n]; ub = U[i]; den = 1.0 + ua[0] * ub[0] + ua[1] * ub[1]
            if den < 0.12: continue
            mv = ((ua[0] + ub[0]) / den, (ua[1] + ub[1]) / den); L = math.hypot(mv[0], mv[1])
            if L > 3.0: mv = (mv[0] * 3.0 / L, mv[1] * 3.0 / L)
            p = P[i]; m = (p[0] + mv[0] * ww, p[1] + mv[1] * ww)
            for pg in (_quad([p, m, (p[0] + ua[0] * ww, p[1] + ua[1] * ww)]),
                       _quad([p, (p[0] + ub[0] * ww, p[1] + ub[1] * ww), m])):
                if pg is not None: polys.append(pg)
        return polys

    def sweep(self, w):
        polys = self.quads(w, range(self.n))
        u = clean(_uall(polys)) if polys else Polygon()
        return clean(u.intersection(self.ring)) if self.ring is not None else u

    def sw(self, w):
        key = tuple(w) if isinstance(w, (list, tuple)) else float(w)
        c = self._c.get(key)
        if c is None:
            c = self.sweep(w); self._c[key] = c
        return c

    def ribbon(self, a, b, ov=0.25):
        if isinstance(a, (list, tuple)): a2 = [max(0.0, x - ov) for x in a]
        else: a2 = max(0.0, a - ov)
        return clean(diff(self.sw(b), self.sw(a2)))

    def inside(self, w):
        return clean(diff(self.ring, self.sw(w)))

    def zone(self, w, segs):
        polys = self.quads(w, segs)
        return clean(_uall(polys)) if polys else Polygon()


def open_sweep(P, inside, w, seg=None):
    """Open-polyline sweep (offset 0..w), same construction as Sweeper.quads."""
    m = len(P) - 1
    if seg is None: seg = list(range(m))
    U = []
    for i in range(m):
        dx = P[i + 1][0] - P[i][0]; dy = P[i + 1][1] - P[i][1]; L = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / L, dx / L
        if (inside[0] - P[i][0]) * nx + (inside[1] - P[i][1]) * ny < 0: nx, ny = -nx, -ny
        U.append((nx, ny))
    if not isinstance(w, (list, tuple)): w = [w] * (m + 1)
    elif len(w) == m:
        w = [w[0]] + [(w[i - 1] + w[i]) / 2 for i in range(1, m)] + [w[m - 1]]
    polys = []
    for i in seg:
        p = P[i]; q = P[i + 1]; u = U[i]
        if w[i] <= 1e-9 and w[i + 1] <= 1e-9: continue
        pg = _quad([p, q, (q[0] + u[0] * w[i + 1], q[1] + u[1] * w[i + 1]), (p[0] + u[0] * w[i], p[1] + u[1] * w[i])])
        if pg is not None: polys.append(pg)
    verts = set()
    for i in seg: verts.add(i); verts.add(i + 1)
    for i in sorted(verts):
        if i == 0 or i == m or w[i] <= 1e-9: continue
        ua = U[i - 1]; ub = U[i]; den = 1.0 + ua[0] * ub[0] + ua[1] * ub[1]
        if den < 0.12: continue
        mv = ((ua[0] + ub[0]) / den, (ua[1] + ub[1]) / den); L = math.hypot(mv[0], mv[1])
        if L > 3.0: mv = (mv[0] * 3.0 / L, mv[1] * 3.0 / L)
        p = P[i]; ww = max(w[i - 1], w[i], w[i + 1]); mm = (p[0] + mv[0] * ww, p[1] + mv[1] * ww)
        for pg in (_quad([p, mm, (p[0] + ua[0] * w[i - 1], p[1] + ua[1] * w[i - 1])]),
                   _quad([p, (p[0] + ub[0] * w[i + 1], p[1] + ub[1] * w[i + 1]), mm])):
            if pg is not None: polys.append(pg)
    return clean(_uall(polys)) if polys else Polygon()


def open_ribbon(P, inside, a, b, seg=None):
    def low(x):
        if isinstance(x, (list, tuple)): return [max(0.0, v - 0.2) for v in x]
        return max(0.0, x - 0.2)
    return clean(diff(open_sweep(P, inside, b, seg), open_sweep(P, inside, low(a), seg)))


def build():
    G = {}
    # ---------------- SH: base shield outline (left half, clockwise from top centre)
    crest = [(180, 0.3), (179, 1.45), (178, 2.6), (176, 5.2), (174, 7.9), (172, 10.3), (170, 12.6), (168, 14.9),
             (166, 16.7), (164, 18.3), (162, 19.8), (160, 21.0), (158, 21.95), (156, 22.7), (154, 23.3),
             (152.5, 23.45), (151, 23.45), (149.5, 23.3), (148, 23.05), (146.5, 22.4), (145, 21.7),
             (143.5, 20.8), (142, 19.7), (140.5, 18.35), (139, 16.6), (137.5, 14.3), (136, 10.6), (135, 7.9),
             (134.2, 7.55), (133, 7.75), (131, 8.15), (128, 8.8), (124, 9.6), (120, 10.35), (116, 11.3),
             (112, 12.3), (108, 13.35), (104, 14.3), (100, 15.4), (96, 16.6), (92, 17.9), (88, 19.2),
             (84, 20.6), (80, 22.1), (76, 23.8), (72, 25.7), (68, 27.9), (64, 29.9), (61, 31.2), (58, 32.6),
             (54, 34.5), (50, 36.9), (47, 39.2), (42, 42.7), (37, 46.2), (32, 49.7), (27, 53.0), (22, 56.0),
             (17, 58.6), (13.4, 60.7), (11.4, 62.8), (10.8, 66.0), (10.8, 71.0)]
    corner_bl = [(10.8, 476.0), (11.0, 484.0), (12.5, 490.2), (15.2, 496.2), (19.0, 502.2), (24.2, 508.2),
                 (31.2, 514.2), (41.0, 520.2), (52.0, 526.4), (60.0, 531.0), (67.0, 534.3), (72.0, 536.6)]
    left = join(
        cr(crest), ln((10.8, 71.0), (10.8, 476.0)),
        cr(corner_bl), ln((72.0, 536.6), (180.0, 579.9)))
    SH_pts = join(left, mirror_pts(list(reversed(left[1:-1]))))
    SHc = Curve(SH_pts)
    SHp = mkpoly(SH_pts)
    n = len(SH_pts); ib = n // 2           # index of bottom centre (180, 579.9)
    tL = [SHc.s[i] if i <= ib else SHc.s[n - i] for i in range(n)]   # symmetric arc coordinate (0 at top centre)
    def S(pt):
        i = min(range(n), key=lambda k: (SH_pts[k][0] - pt[0]) ** 2 + (SH_pts[k][1] - pt[1]) ** 2)
        return tL[i]
    K = S
    st = {
        'peak': K((180, 0.8)), 'w1': K((146, 22.3)), 'dip': K((152.6, 23.8)), 'tip': K((133.6, 7.5)),
        'p131': K((131, 7.9)), 'p124': K((124, 9.7)), 'p118': K((118, 10.7)), 'p110': K((110, 12.7)),
        'p102': K((102, 14.7)), 'p94': K((94, 17.3)), 'p86': K((86, 20.0)), 'p78': K((78, 23.0)),
        'p70': K((70, 26.7)), 'p62': K((62, 30.5)), 'p54': K((54, 34.5)), 'c46': K((46, 40.0)),
        'c38': K((37, 46.2)), 'c30': K((27, 53.0)), 'cend': K((10.8, 68.0)), 's74': K((10.8, 74.0)),
        'side': K((10.8, 150.0)),
        'wtop': K((10.8, 381.0)), 'botS': K((10.8, 474.0)), 'blc1': K((19.0, 502.2)), 'blc2': K((41.0, 520.2)),
        'blc3': K((60.0, 531.0)), 'V70': K((70, 535.8)), 'V100': K((104, 549.4)), 'V130': K((130, 559.85)),
        'bot': tL[ib]}
    stn = lambda d: sorted([(st[k], v) for k, v in d.items()])   # name->value dict to [(t, value)] sorted
    def arr(stations): return [prof(t, stations) for t in tL]

    SW = Sweeper(SH_pts, SHp)

    # ---------------- offset profiles along SH (perpendicular, from the outer edge)
    # outer rim highlight (bout)
    lipW = arr(stn({'peak': 1.0, 'w1': 1.0, 'dip': 1.0, 'tip': 1.0, 'p131': 1.0, 'p124': 1.0, 'p118': 1.0,
                    'p110': 1.0, 'p102': 1.0, 'p94': 1.0, 'p86': 1.0, 'p78': 1.0, 'p70': 1.0, 'p62': 1.0,
                    'p54': 1.0, 'c46': 1.0, 'c38': 1.0, 'c30': 0.95, 'cend': 0.95, 'side': 0.95, 
                    'wtop': 0.95, 'botS': 0.95, 'blc1': 1.1, 'blc2': 1.1, 'blc3': 1.05,
                    'V70': 1.05, 'V100': 1.0, 'V130': 0.95, 'bot': 0.95}))
    # gIn: inner edge of the top face / lip (groove starts here)
    gIn = arr(stn({'peak': 7.1, 'w1': 7.1, 'dip': 7.1, 'tip': 7.1, 'p131': 7.1, 'p124': 7.1, 'p118': 7.1,
                   'p110': 7.1, 'p102': 7.1, 'p94': 7.1, 'p86': 7.1, 'p78': 7.1, 'p70': 7.1, 'p62': 7.1,
                   'p54': 7.2, 'c46': 7.2, 'c38': 7.1, 'c30': 7.3, 'cend': 7.3, 's74': 6.6, 'side': 6.4,
                   'wtop': 6.4, 'botS': 6.3, 'blc1': 7.4, 'blc2': 7.6, 'blc3': 8.0,
                   'V70': 7.8, 'V100': 7.5, 'V130': 6.9, 'bot': 7.0}))
    # gOut: outer edge of the groove (inner edge of the gold rail)
    gOut = arr(stn({'peak': 11.55, 'w1': 11.55, 'dip': 11.55, 'tip': 11.55, 'p131': 11.8, 'p124': 12.3, 'p118': 12.7,
                    'p110': 12.8, 'p102': 12.85, 'p94': 12.95, 'p86': 13.05, 'p78': 13.15, 'p70': 13.2, 'p62': 13.3,
                    'p54': 13.5, 'c46': 13.4, 'c38': 13.3, 'c30': 13.9, 'cend': 14.0, 's74': 8.9, 'side': 8.85,
                    'wtop': 8.85, 'botS': 8.9, 'blc1': 10.4, 'blc2': 10.2, 'blc3': 10.5,
                    'V70': 10.45, 'V100': 10.15, 'V130': 9.8, 'bot': 9.8}))
    # pan: inner edge of the rail = edge of the card panel
    pan = arr(stn({'peak': 14.9, 'w1': 14.95, 'dip': 15.0, 'tip': 15.0, 'p131': 15.1, 'p124': 15.4, 'p118': 15.65,
                   'p110': 15.8, 'p102': 15.95, 'p94': 16.05, 'p86': 16.05, 'p78': 15.8, 'p70': 15.55, 'p62': 15.5,
                   'p54': 15.65, 'c46': 15.65, 'c38': 15.55, 'c30': 16.0, 'cend': 16.5, 's74': 12.2, 'side': 11.9,
                   'wtop': 11.9, 'botS': 12.1, 'blc1': 13.1, 'blc2': 13.2,
                   'blc3': 13.4, 'V70': 13.4, 'V100': 13.35, 'V130': 12.7, 'bot': 13.4}))
    # binW: width of the bright inner lip (painted inside the face, just before the groove)
    binW = arr(stn({'peak': 1.1, 'w1': 1.1, 'dip': 1.1, 'tip': 1.1, 'p131': 1.1, 'p124': 1.1, 'p118': 1.1,
                    'p110': 1.1, 'p102': 1.1, 'p94': 1.1, 'p86': 1.1, 'p78': 1.1, 'p70': 1.1, 'p62': 1.1,
                    'p54': 1.1, 'c46': 1.15, 'c38': 1.2, 'c30': 1.25, 'cend': 1.4, 'side': 1.6, 
                    'wtop': 1.6, 'botS': 1.6, 'blc1': 2.0, 'blc2': 2.1, 'blc3': 1.9,
                    'V70': 1.75, 'V100': 1.8, 'V130': 1.2, 'bot': 1.1}))
    # tgW: width of the inner gold-brown band that sits between the lip and the groove on the shoulders
    tgW = arr(stn({'peak': 0.0, 'w1': 0.0, 'dip': 0.0, 'tip': 0.0, 'p131': 0.0, 'p124': 0.0, 'p118': 0.8,
                   'p110': 2.0, 'p102': 3.1, 'p94': 3.5, 'p86': 3.5, 'p78': 3.5, 'p70': 3.5, 'p62': 3.6,
                   'p54': 3.7, 'c46': 3.5, 'c38': 3.5, 'c30': 3.5, 'cend': 2.8, 's74': 0.0, 'side': 0.0,
                   'wtop': 0.0, 'botS': 0.0, 'blc1': 0.0, 'blc2': 0.0,
                   'blc3': 0.0, 'V70': 0.0, 'V100': 0.0, 'V130': 0.0, 'bot': 0.0}))
    railI = [g + 0.35 for g in gOut]; railO = [g + 2.6 for g in gOut]; binIn = [g - w for g, w in zip(gIn, binW)]
    tgEnd = [g + w for g, w in zip(gIn, tgW)]

    G['Back'] = SHp
    band = SW.ribbon(0, gIn)
    bins = SW.ribbon(binIn, gIn)
    tgold = SW.ribbon(gIn, tgEnd)
    G['OutLip'] = SW.ribbon(0, lipW)
    G['Groove'] = SW.ribbon(tgEnd, gOut)
    G['Rail'] = SW.ribbon(railI, railO)
    P = SW.inside(pan); G['P'] = P
    # top lighting zone: the band above the radial cut at cend (10.8, 68) on both halves
    iC = min(range(ib + 1), key=lambda k: abs(tL[k] - st['cend']))
    topIdx = list(range(0, iC)) + list(range(n - iC, n))
    zoneTop = SW.zone([p + 0.8 for p in pan], topIdx)
    G['TopFace'] = inter(band, zoneTop)          # face of the top band (bright gold, lit from the top)
    G['TopGold'] = tgold                         # inner gold-brown band: starts at its taper near the tip and ends at its taper on the corner (s74)
    G['BinTop'] = inter(bins, zoneTop)           # bright lip of the top band
    G['Band'] = diff(band, zoneTop)              # face of the side and bottom band
    G['Bin'] = diff(bins, zoneTop)               # bright lip of the side and bottom band

    # ---------------- corner plates (behind SH)
    CO = [(59.0, 35.6), (42.3, 30.3), (0.5, 55.2), (0.5, 168.0), (1.8, 172.6), (5.0, 176.3), (8.4, 181.0),
          (10.8, 186.0), (10.8, 194.0)]
    capReg = diff(mkpoly(CO + [(59.0, 194.0)]), SHp)
    #                 v0   v1    v2    v3    v4    v5    v6    v7    v8  (per vertex: top-right, top corner, chamfer foot, leg ...)
    cLipW =          [6.0, 6.0,  6.0,  1.5,  1.5,  1.5,  1.5,  1.5,  1.5]
    cFaceE =         [26., 26.,  26.,  4.6,  4.6,  4.6,  4.6,  4.6,  4.6]
    legZone = inter(capReg, box(0.0, 58.0, 11.0, 175.0))
    ridgeZone = inter(capReg, box(0.0, 58.0, 11.0, 176.0))
    def cstrip(d0, d1, zone=None):
        pg = open_ribbon(CO, (10.0, 120.0), d0, d1)
        if zone is not None: pg = inter(pg, zone)
        return both(pg)
    G['cLip'] = cstrip(0.0, cLipW, capReg)
    G['cFace'] = cstrip(cLipW, cFaceE, capReg)
    G['cRidge'] = cstrip(4.6, 6.7, ridgeZone)
    G['cChannel'] = cstrip(6.7, 10.9, legZone)

    # ---------------- bottom wings (behind SH)
    WO = join(
        cr([(10.8, 380.5), (8.8, 385.2), (5.4, 390.2), (2.6, 394.6), (0.9, 397.2), (0.5, 400.0)]),
        ln((0.5, 400.0), (0.5, 488.0)),
        cr([(0.5, 488.0), (0.8, 493.5), (2.0, 499.0), (3.6, 504.0), (6.0, 509.0), (8.8, 513.3), (12.0, 517.3),
            (16.0, 521.3), (20.0, 524.7), (24.0, 527.0), (28.0, 529.0), (32.0, 531.3), (36.0, 533.0), (40.0, 535.0),
            (48.0, 539.0), (56.0, 543.0), (64.0, 547.0), (72.0, 550.8), (76.5, 552.9), (81.6, 554.4)]),
        ln((81.6, 554.4), (101.6, 548.6)),
        ln((101.6, 548.6), (110.0, 546.4)))
    wingReg = diff(mkpoly(WO + [(110.0, 372.0), (10.8, 372.0)]), SHp)
    def wstrip(d0, d1):
        return both(inter(open_ribbon(WO, (8.0, 450.0), d0, d1), wingReg))
    # wing bands: lip 1.8 | face to 5.2 | ridge to 6.6 | dark inner band grows to meet the shield edge
    G['wLip'] = wstrip(0.0, 1.8)
    G['wFace'] = wstrip(1.8, 5.2)
    G['wRidge'] = wstrip(5.2, 6.6)
    G['wMid'] = wstrip(6.6, 22.0)

    return {k: prune(v) for k, v in G.items()}


# ================================================================ tones & paint
# tone table: name, mix weight p (0..1), a-source, b-source  (MX(a,p,b) = a*p + b*(1-p))
# sources: base tones 'hi' / 'mid' / 'lo', earlier tone names, or literal hex colors.
TONES = [
    ('kPale', .55, 'hi', 'mid'),
    ('kTopG', .55, 'kPale', '#af7d2c'),
    ('kMidFace', .72, 'kTopG', '#6a4a1c'),
    ('kShade', .55, 'kTopG', '#7a5a24'),
    ('kGoldFace2', .70, 'kTopG', '#5a3c14'),
    ('kShadeWarm', .80, 'kTopG', '#5a3c14'),
    ('kGoldFace', .88, 'kTopG', '#7a5a24'),
    ('kLegFace', .56, 'kTopG', '#5a3c14'),
    ('kLegDark', .52, 'kLegFace', '#4a3010'),
    ('kDeep', .38, 'lo', '#3a2c18'),
    ('kWFaceC2', .72, 'kShade', 'lo'),
    ('kWFaceBot', .55, 'kDeep', 'kShade'),
    ('kWMidA', .62, 'kShade', '#5a3a12'),
]

# gradient fills: ('V'|'H', [(percent, tone-or-literal), ...])
GR = {
    'clip': ('V', [(4.2, '#b18f5b'), (4.8, '#bf995a'), (5.6, '#cba35e'), (6.4, '#cfa661'), (7.2, '#d8b168'), (8.3, '#e6c478'),
                   (9.3, '#f6e293'), (10.0, '#f0d78a'), (10.6, '#dcbe7c'), (12.1, '#cbae73'), (13.8, '#c9ae75'),
                   (15.9, '#cab178'), (17.5, '#c6aa70'), (20, '#c2a166'), (22.4, '#bf9f62'), (24.1, '#bd9a5c'),
                   (25.9, '#bf9a5a'), (27.6, '#c09a58'), (30, '#be9453'), (33, '#b98c4a'), (34, '#b58a48')]),
    'cface': ('V', [(5.0, '#d0a85c'), (6.0, '#c8a054'), (7.0, '#b88c4c'), (8.0, '#ae8446'), (9.0, '#9e763e'),
                    (10.2, '#bd9750'), (10.7, '#cda656'), (11.7, '#d3ab5d'), (12.8, '#debb6a'), (14.1, '#f0d482'),
                    (15.5, '#f7e191'), (17.2, '#e6c57b'), (19, '#cda658'), (20.7, '#b68d4c'), (22.4, '#a47b3e'),
                    (24.1, '#9e743a'), (25.9, '#976c30'), (27.6, '#946a2e'), (29.5, '#90662c'), (33, '#8a602c'),
                    (36, '#845a2c')]),
    'cridge': ('V', [(9.5, '#c2a25c'), (12.1, '#c2a35e'), (15.9, '#d0ad62'), (19, '#d6b061'), (24.1, '#c8a254'),
                     (27.6, '#bf9850'), (29.5, '#b8904a'), (33, '#aa8242')]),
    'cchan': ('V', [(9.5, '#a0783a'), (12.1, '#987036'), (15.9, '#926c36'), (19, '#8e6832'), (24.1, '#86602c'),
                    (26.5, '#805c2a'), (32, '#785428')]),
    'wlip': ('V', [(60, 'kGoldFace'), (78, 'kGoldFace'), (81, 'kGoldFace2'), (83.5, 'kLegFace'), (85.5, 'kLegDark'),
                   (91, 'kLegDark'), (95, 'kLegFace'), (97.5, 'kGoldFace2'), (100, 'kGoldFace2')]),
    'wface': ('V', [(60, 'kGoldFace'), (77, 'kGoldFace'), (80, 'kMidFace'), (83, 'kShade'), (85.5, 'kLegFace'),
                    (88, 'kWFaceBot'), (93, 'kWFaceBot'), (96, 'kWFaceC2'), (100, 'kWFaceC2')]),
    'wridge': ('V', [(60, 'kGoldFace'), (79, 'kGoldFace'), (83, 'kShadeWarm'), (87, 'kShadeWarm'), (89, 'kGoldFace2'),
                     (95, 'kGoldFace2'), (98, 'kMidFace'), (100, 'kGoldFace')]),
    'wmid': ('V', [(60, 'kWMidA'), (73, 'kWMidA'), (78, '#8c642e'), (81, '#8a6029'), (84.5, '#7f5a26'),
                   (88, '#74501f'), (92, '#6e4a1e'), (96, '#7d5523'), (100, '#8a642e')]),
    'band': ('V', [(0, '#b4873e'), (5, '#b4873e'), (13.8, '#b28438'), (19, '#b78a40'), (24, '#b58639'),
                   (29.3, '#ba8f3d'), (34.5, '#cfa453'), (40, '#dab565'), (45.2, '#eec87a'), (46.9, '#efcb74'),
                   (48.6, '#e3bb67'), (51.7, '#cea453'), (56.9, '#b78d3a'), (62.1, '#b4853a'), (67.2, '#ac7c31'),
                   (72.4, '#aa7a31'), (77.6, '#ab782e'), (81, '#b17e35'), (86.9, '#96692a'), (90, '#9a6b2a'),
                   (93, '#a2722d'), (95.5, '#aa7830'), (98, '#a4742e'), (100, '#a6762e')]),
    # top zone: horizontal fills calibrated from the reference (left/right lit differently)
    'tface': ('H', [(2.9, '#b0843c'), (3.9, '#e8c377'), (5.2, '#ebc579'), (6.7, '#f4d88d'), (8.3, '#e4c56b'),
                    (10, '#dfb969'), (13.3, '#f1d889'), (16.7, '#fbe399'), (20, '#fbeea9'), (23.3, '#f9e59b'),
                    (26.1, '#f4db8a'), (28.9, '#eed084'), (31.7, '#e4c573'), (34.4, '#d8b464'), (36.1, '#d4aa5a'),
                    (38, '#d8ac58'), (39.7, '#deb25b'), (41.7, '#eecd73'), (44.4, '#fbeaab'), (46.1, '#fdf2bf'),
                    (47.8, '#efce77'), (49.4, '#f6e09e'), (50, '#f6df9e'), (50.6, '#e8c078'), (51.3, '#deaa45'), (52.2, '#deb95a'), (54.1, '#d8a74d'),
                    (55.5, '#d09c48'), (56.6, '#ca963f'), (57.7, '#e3bf5d'), (59, '#f7e496'), (60.1, '#fce09d'),
                    (63, '#e3ba64'), (66, '#e4bf74'), (69, '#e5c177'), (72.4, '#e6c67c'), (74, '#f3da90'),
                    (75.75, '#ffeeb8'), (77.4, '#fef6c6'), (79.1, '#fcedab'), (80.75, '#e8c47a'), (82.4, '#dfb96e'),
                    (84.1, '#cd9b3f'), (85.75, '#c08c34'), (87.4, '#ba8938'), (89.1, '#c69a4a'), (90.8, '#cfa85a'),
                    (92.4, '#d6b463'), (94.1, '#e0ba6e'), (95.8, '#dfbc72'), (97, '#dab866'), (100, '#b0843c')]),
    'tgold': ('H', [(2.9, '#5a4822'), (3.9, '#614a1d'), (4.5, '#6e521f'), (6.7, '#835f21'), (10, '#926226'),
                    (13.3, '#af7c28'), (16.7, '#bd8c2e'), (20, '#c89638'), (23.3, '#b27d30'), (26.1, '#8b602b'),
                    (28.9, '#6a4a1e'), (30.6, '#61461b'), (33, '#5c441c'), (47, '#5c461e'), (50, '#5e4820'),
                    (52, '#60481e'), (56, '#644a20'), (60, '#6a4f24'), (63.5, '#896f34'), (66, '#8d7136'),
                    (69, '#5f461c'), (72.4, '#624a23'), (75.75, '#684e20'), (79.1, '#583f1a'), (82.4, '#523a1a'),
                    (85.75, '#4a3314'), (87.4, '#462e10'), (89.1, '#3a2a10'), (90.8, '#34260e'), (92.3, '#8e6725'),
                    (94.1, '#8a682d'), (95.8, '#80602e'), (97.5, '#6e5428'), (100, '#644e26')]),
    'bintop': ('H', [(2.9, '#eec582'), (3.9, '#fbda91'), (6.7, '#fbe6a1'), (10, '#f8d484'), (13.3, '#fdeca2'),
                     (16.7, '#fef2ae'), (20, '#e0c478'), (23.3, '#e4c77f'), (26.1, '#ffeea2'), (28.9, '#fceca7'),
                     (31.7, '#fae8a5'), (34.4, '#fdeca5'), (37.8, '#e6c98c'), (39.7, '#d6b77b'), (41.7, '#cfb071'),
                     (42.8, '#d6b878'), (44.4, '#fef5c7'), (46.1, '#fffbd6'), (47.8, '#f9edb0'), (49.4, '#f5e19b'),
                     (50, '#f0d88c'), (52.2, '#fbdd86'), (54.1, '#e7c875'), (55.5, '#d3ab62'), (56.6, '#daae64'),
                     (57.3, '#be9b58'), (59, '#faf1b5'), (60.1, '#f9e8aa'), (63.5, '#ecd9a0'), (65.8, '#f8e6b4'),
                     (68, '#ecd9a0'), (69.4, '#e8d08c'), (72.4, '#f4d382'), (74, '#f0ce80'), (75.75, '#fbe093'), (77.4, '#f9d87f'),
                     (79.1, '#e3be58'), (80.75, '#deb050'), (82.4, '#d2a237'), (84.1, '#c6962f'), (85.75, '#c18f33'),
                     (87.4, '#ba8935'), (89.1, '#ba8a39'), (90.8, '#c49845'), (92.4, '#dab460'), (94.1, '#ddb567'),
                     (95.8, '#e2be6d'), (97, '#debb6e'), (100, '#eec582')]),
    'bin': ('V', [(11, '#cdb98a'), (13.5, '#d8b472'), (16.5, '#dcb572'), (21, '#e6c67e'), (24.1, '#eecb83'),
                  (27.5, '#ead087'), (31, '#e6c174'), (36, '#cfa85e'), (39, '#b8943f'), (42, '#c09c4c'),
                  (46, '#c8a252'), (52.6, '#c9a151'), (58, '#d6b061'), (62, '#efc97d'), (67, '#e6c47f'),
                  (72.4, '#eec979'), (76, '#e0bb76'), (79.3, '#d6ae5b'), (82, '#c8a256'), (85, '#bf9752'),
                  (88, '#cfa464'), (95, '#d8ae6e'), (98.5, '#dab270'), (100, '#b88a44')]),
    'bout': ('V', [(0, 'rgba(252,242,190,.94)'), (4, 'rgba(252,240,184,.94)'), (7, 'rgba(246,228,168,.93)'),
                   (10, 'rgba(236,208,140,.93)'), (10.5, 'rgba(204,168,100,.93)'), (12.2, 'rgba(186,146,78,.92)'),
                   (13.8, 'rgba(182,140,70,.92)'), (19, 'rgba(190,150,82,.92)'), (24, 'rgba(194,156,88,.92)'),
                   (29.3, 'rgba(198,164,100,.92)'), (34.5, 'rgba(224,192,130,.93)'), (40, 'rgba(240,206,144,.94)'),
                   (45.2, 'rgba(255,242,175,.95)'), (46.9, 'rgba(255,248,182,.95)'), (48.6, 'rgba(255,232,163,.95)'),
                   (51.7, 'rgba(244,218,147,.94)'), (56.9, 'rgba(237,204,144,.94)'), (62.1, 'rgba(227,194,133,.93)'),
                   (67.2, 'rgba(218,178,99,.92)'), (72.4, 'rgba(212,169,100,.92)'), (77.6, 'rgba(190,143,74,.92)'),
                   (81, 'rgba(164,120,52,.92)'), (84, 'rgba(152,107,42,.92)'), (87, 'rgba(154,108,46,.92)'),
                   (91, 'rgba(166,120,56,.92)'), (95, 'rgba(181,140,82,.92)'), (97.5, 'rgba(182,148,100,.93)'),
                   (100, 'rgba(180,142,94,.93)')]),
    'groove': ('V', [(0, 'rgba(60,46,18,.97)'), (3.85, 'rgba(52,40,16,.97)'), (4.15, 'rgba(44,34,15,.97)'),
                     (4.42, 'rgba(36,28,14,.98)'), (4.72, 'rgba(33,25,13,.98)'), (5.0, 'rgba(52,40,15,.98)'),
                     (5.25, 'rgba(66,50,17,.97)'), (5.5, 'rgba(64,50,19,.97)'), (5.78, 'rgba(44,36,18,.98)'),
                     (6.05, 'rgba(30,23,10,.98)'), (6.4, 'rgba(34,25,10,.98)'), (8, 'rgba(44,32,10,.97)'),
                     (10, 'rgba(38,27,9,.98)'), (12, 'rgba(30,23,7,.98)'), (16, 'rgba(27,20,6,.98)'),
                     (30, 'rgba(40,30,10,.96)'), (42, 'rgba(30,23,7,.98)'), (58, 'rgba(40,28,10,.97)'),
                     (70, 'rgba(34,24,8,.98)'), (80, 'rgba(28,18,8,.98)'), (86, 'rgba(20,13,6,.98)'),
                     (93, 'rgba(28,20,8,.98)'), (100, 'rgba(22,15,6,.98)')]),
    'rail': ('V', [(0, '#b3905e'), (2, '#b08551'), (4, '#b1905f'), (6, '#ab8f5b'), (7.5, '#a88a5c'), (9, '#8a7048'),
                   (10.5, '#6a5536'), (11.5, '#6e5838'), (13, '#8f744b'), (16.5, '#9e7e4c'), (21, '#a68854'),
                   (24, '#ac8d58'), (31, '#b79a66'), (38.8, '#c0a76c'), (44, '#b89e68'), (48, '#a68b58'),
                   (52.6, '#b69960'), (62, '#9e8253'), (67, '#96804f'), (72.4, '#9d8454'), (79.3, '#957c4f'),
                   (84, '#97805a'), (88, '#a38c5c'), (91.5, '#a79257'), (94.3, '#9f8a5c'), (97, '#a4895d'),
                   (100, '#a38e56')]),
}

# frame layers in paint order: (class, geometry name, gradient key, note)
LAYERS = [
    ('clip', 'cLip', 'clip', 'corner plate: bright outer bevel (wide on the chamfer) and leg lip'),
    ('cface', 'cFace', 'cface', 'corner plate face and leg face'),
    ('cridge', 'cRidge', 'cridge', 'corner plate leg ridge line'),
    ('cchan', 'cChannel', 'cchan', 'corner plate leg channel'),
    ('wlip', 'wLip', 'wlip', 'wing outer lip (leg and bottom)'),
    ('wface', 'wFace', 'wface', 'wing face (leg and bottom)'),
    ('wridge', 'wRidge', 'wridge', 'wing ridge line on the leg'),
    ('wmid', 'wMid', 'wmid', 'wing dark inner band from the ridge to the shield edge'),
    ('band', 'Band', 'band', 'base shield band (outer edge to the inner bright lip)'),
    ('tface', 'TopFace', 'tface', 'top face of the shoulder and crest band (pale outer part)'),
    ('tgold', 'TopGold', 'tgold', 'top face gold inner part of the shoulder band'),
    ('bin', 'Bin', 'bin', 'inner lip of the band on sides, wings and bottom, just above the groove'),
    ('bintop', 'BinTop', 'bintop', 'inner lip of the band along the top zone (lit differently from the sides)'),
    ('bout', 'OutLip', 'bout', 'bright outer rim highlight of the band'),
]
NAMED = ['Back', 'cLip', 'cFace', 'cRidge', 'cChannel', 'wLip', 'wFace', 'wRidge', 'wMid', 'Band',
         'TopFace', 'TopGold', 'Bin', 'BinTop', 'OutLip', 'Groove', 'Rail', 'P']

# ---------------------------------------------------------------- serialization
def fmt(v):
    s = ('%.2f' % v).rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'
def ring_d(coords):
    pts = [(round(x, 2), round(y, 2)) for x, y in coords]
    out = [f'M{fmt(pts[0][0])} {fmt(pts[0][1])}']; px, py = pts[0]
    for x, y in pts[1:]:
        if abs(x - px) < 1e-9 and abs(y - py) < 1e-9: continue
        out.append(f'L{fmt(x)} {fmt(y)}'); px, py = x, y
    return ''.join(out)
def poly_d(g):
    if g.is_empty: return ''
    if g.geom_type == 'Polygon':
        s = ring_d(g.exterior.coords)
        for r in g.interiors: s += ring_d(r.coords)
        return s
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'):
        return ''.join(poly_d(x) for x in g.geoms if x.geom_type in ('Polygon', 'MultiPolygon'))
    return ''
def data_uri(g, tol=0.07):
    gs = clean(g.simplify(tol, preserve_topology=True))
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 580' preserveAspectRatio='none'><path fill='#fff' fill-rule='evenodd' d='{poly_d(gs)}'/></svg>"
    enc = svg.replace('%', '%25').replace('#', '%23').replace('<', '%3C').replace('>', '%3E')
    return 'url("data:image/svg+xml,' + enc + '")'

# ---------------------------------------------------------------- tier tinting
# The reference badge is gold, and every literal colour below was measured from it.  Each literal is
# rewritten here as a mix of the reference gold triple TINT_ANCH (--t6-hi / --t6-mid / --t6-lo of the
# reference badge) plus black and white.  Each tier supplies its own --t6-hi/mid/lo in src/cards.css and
# TH in src/cards.js, so every tier repaints the whole frame in its own colours; the gold tier keeps the
# calibrated reference look and grandmaster has its own pearl white-gold tones.  The mixes are emitted once per
# literal as --t6-cN (CSS) and PL[N] (canvas).
TINT_ANCH = {'hi': (255, 242, 200), 'mid': (255, 201, 78), 'lo': (154, 74, 16), '#000': (0, 0, 0), '#fff': (255, 255, 255)}
def _parse_col(c):
    c = c.strip()
    m = re.match(r'^rgba?\(([^)]+)\)$', c)
    if m:
        v = [float(x) for x in m.group(1).split(',')]
        return (v[0], v[1], v[2]), (v[3] if len(v) > 3 else 1.0)
    h = c[1:]
    if len(h) == 3: h = ''.join(ch * 2 for ch in h)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)), 1.0
def _solve_lin(M, b):
    n = len(b); A = [row[:] + [b[i]] for i, row in enumerate(M)]
    for i in range(n):
        pv = max(range(i, n), key=lambda r: abs(A[r][i])); A[i], A[pv] = A[pv], A[i]
        if abs(A[i][i]) < 1e-12: return None
        for r in range(n):
            if r != i:
                f = A[r][i] / A[i][i]
                for c in range(i, n + 1): A[r][c] -= f * A[i][c]
    return [A[i][n] / A[i][i] for i in range(n)]
def _tint_mix(c):
    best = None
    for comb in (c for k in (2, 3, 4) for c in itertools.combinations(TINT_ANCH.keys(), k)):
        cols = [TINT_ANCH[k] for k in comb]; K = len(cols)
        if K == 2:
            dd = sum((cols[0][i] - cols[1][i]) ** 2 for i in range(3))
            w = [1.0, 0.0] if dd < 1e-9 else [sum((c[i] - cols[1][i]) * (cols[0][i] - cols[1][i]) for i in range(3)) / dd]
            if len(w) == 1: w = [w[0], 1 - w[0]]
        else:
            M = [[2 * sum(cols[i][t] * cols[j][t] for t in range(3)) for j in range(K)] + [1.0] for i in range(K)] + [[1.0] * K + [0.0]]
            b = [2 * sum(cols[i][t] * c[t] for t in range(3)) for i in range(K)] + [1.0]
            sol = _solve_lin(M, b); w = None if sol is None else sol[:K]
        if w is None or min(w) < -1e-9: continue
        w = [max(0.0, x) for x in w]; sw = sum(w); w = [x / sw for x in w]
        ws = [(comb[i], round(w[i], 2)) for i in range(K) if round(w[i], 2) > 0]
        s2 = sum(x[1] for x in ws); ws = [(k, x / s2) for k, x in ws]
        err = max(abs(sum(TINT_ANCH[k][t] * x for k, x in ws) - c[t]) for t in range(3))
        if best is None or err < best[0]: best = (err, ws)
    return best[1]
_PAL = {}
def _pal_id(c):
    if c not in _PAL: _PAL[c] = len(_PAL)
    return _PAL[c]
_TINT = {}
for _kind, _st in GR.values():
    for _p, _c in _st:
        if _c in TINT_ANCH or _c.startswith('k') or _c in _TINT: continue
        _rgb, _al = _parse_col(_c); _TINT[_c] = (_tint_mix(_rgb), _al)
for _nm, _p, _a, _b in TONES:
    for _c in (_a, _b):
        if _c in TINT_ANCH or _c.startswith('k') or _c in _TINT: continue
        _rgb, _al = _parse_col(_c); _TINT[_c] = (_tint_mix(_rgb), _al)
for _c in _TINT: _pal_id(_c)
def _tint_chain(ws, ref, join):
    e = ref(ws[0][0]); tot = ws[0][1]
    for k, w in ws[1:]:
        tot2 = tot + w; e = join(e, tot / tot2, ref(k)); tot = tot2
    return e
def _tint_css(c):
    ws, al = _TINT[c]
    e = _tint_chain(ws, lambda k: css_var(k) if k in ('hi', 'mid', 'lo') else k,
                    lambda e, r, k: 'color-mix(in srgb,%s %s%%,%s)' % (e, round(r * 100, 1), k))
    return e if al >= 0.999 else 'color-mix(in srgb,%s %s%%,transparent)' % (e, round(al * 100, 1))
def _tint_js(c):
    ws, al = _TINT[c]
    e = _tint_chain(ws, lambda k: k if k in ('hi', 'mid', 'lo') else json.dumps(k),
                    lambda e, r, k: 'MX(%s,%s,%s)' % (e, round(r, 4), k))
    return e if al >= 0.999 else 'AL(%s,%s)' % (e, ('%g' % al))

# ---------------------------------------------------------------- CSS
def css_var(name): return 'var(--t6-' + name + ')'
def css_col(t): return css_var(t) if (t in ('hi', 'mid', 'lo') or t.startswith('k')) else 'var(--t6-c%d)' % _pal_id(t)
def css_mix(a, p, b):
    return f'color-mix(in srgb,{css_col(a)} {round(p * 100)}%,{css_col(b)})'
def css_grad(key):
    kind, st = GR[key]
    return ('linear-gradient(90deg,' if kind == 'H' else 'linear-gradient(180deg,') + ','.join(f'{css_col(c)} {round(p, 1):g}%' for p, c in st) + ')'

def layers_css():
    out = ['.pcard-v5 .t6-frame b{content:"";position:absolute;inset:0;display:block;pointer-events:none}']
    for cls, gname, gkey, note in LAYERS:
        out.append('/* ' + note + ' */')
        out.append('.pcard-v5 .t6-frame .t6-' + cls + '{background:' + css_grad(gkey) + ';-webkit-mask:var(--t6-' + cls + '-shape) center/100% 100% no-repeat;mask:var(--t6-' + cls + '-shape) center/100% 100% no-repeat}')
    return '\n'.join(out) + '\n'

TPL = r'''/* ---- 2026-12-21 reference badge frame: shield frame with corner plates behind the face ---- */
.pcard-v5{
__SHAPES__
__TONES__
}
/* dark backing behind the whole silhouette: fills the seams between the corner plates and the base rim,
   gives the badge its solid dark outline and a soft depth shadow */
.pcard-wrap.pcard-v5 .pcard::before{
  content:"";position:absolute;inset:0;z-index:1;pointer-events:none;
  background:color-mix(in srgb,var(--t6-lo) 34%,#120c08);
  -webkit-mask:var(--t6-back-shape) center/100% 100% no-repeat;
  mask:var(--t6-back-shape) center/100% 100% no-repeat;
  filter:drop-shadow(0 0 .05em rgba(0,0,0,.95)) drop-shadow(0 .16em .24em rgba(0,0,0,.55));
}
.pcard-wrap.pcard-v5 .pcard:focus-visible::before{
  background:color-mix(in srgb,var(--t6-lo) 34%,#120c08);
  filter:drop-shadow(0 0 .16em rgba(255,255,255,.95)) drop-shadow(0 0 .55em color-mix(in srgb,var(--t6-hi) 80%,#fff)) drop-shadow(0 .16em .24em rgba(0,0,0,.55));
}
/* the old gold layer is unused now */
.pcard-wrap.pcard-v5 .pcard::after{content:none}
/* Grandmaster: soft tier-tone aura behind the body only */
.pcard-wrap.pcard-v5.tier-grandmaster::before{
  left:1%;right:1%;top:20%;bottom:2%;border-radius:50%;
  background:radial-gradient(58% 54% at 50% 52%,color-mix(in srgb,var(--t6-hi) 50%,transparent),color-mix(in srgb,var(--t6-mid) 28%,transparent) 44%,transparent 76%);
  opacity:1;
}
/* frame layers: plates, wings and the base band sit BEHIND the card face (z 2);
   the dark groove (z 3) and the panel face (z 4) follow; the inner gold rail is the .t6-edge element (z 8). */
.pcard-v5 .t6-frame{position:absolute;inset:0;z-index:2;pointer-events:none;filter:drop-shadow(0 .1em .18em rgba(0,0,0,.5))}
/* one element per frame layer: the element carries its own mask, so nothing clips a sibling layer */

__LAYERS__

/* dark groove between the gold band and the inner rail */
.pcard-v5 .t6-groove{position:absolute;inset:0;z-index:3;pointer-events:none}
.pcard-v5 .t6-groove::before{
  content:"";position:absolute;inset:0;pointer-events:none;
  background:__GROOVE__;
  -webkit-mask:var(--t6-groove-shape) center/100% 100% no-repeat;
  mask:var(--t6-groove-shape) center/100% 100% no-repeat;
}
/* card face: dark base inside the inner rail (no etched inner frames) */
.pcard-v5 .pcard-face{
  inset:0;z-index:4;
  background:#1a1e26;
  -webkit-mask:var(--t6-panel-shape) center/100% 100% no-repeat;
  mask:var(--t6-panel-shape) center/100% 100% no-repeat;
}
html[data-theme=light] .pcard-v5 .pcard-face{background:#1a1e26}
/* no inner frames inside the panel: the two base-sheet inner border layers stay off */
.pcard-v5 .pcard-face::before,.pcard-v5 .pcard-face::after{content:none}
/* scene is trimmed to the panel inside the inner gold rail */
.pcard-v5 .t6-bg{
  -webkit-mask:var(--t6-panel-shape) center/100% 100% no-repeat;
  mask:var(--t6-panel-shape) center/100% 100% no-repeat;
}
.pcard-v5 .t6-bg::after{display:none}
/* inner gold rail: the ring that follows the contour; tier foil sheen under a gloss */
.pcard-v5 .t6-edge{
  position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden;
  background:__RAIL__;
  -webkit-mask:var(--t6-rail-shape) center/100% 100% no-repeat;
  mask:var(--t6-rail-shape) center/100% 100% no-repeat;
}
.pcard-wrap.pcard-v5 .t6-edge::before{opacity:calc(var(--t6-edge-o,.9)*.07)}
.pcard-wrap.pcard-v5.tier-grandmaster .t6-edge::before{animation:none;opacity:.05}
.pcard-v5 .t6-edge::after{
  mix-blend-mode:normal;
  background:linear-gradient(180deg,rgba(255,255,255,.03) 0%,rgba(255,255,255,0) 16%,rgba(0,0,0,.06) 52%,rgba(0,0,0,.12) 100%);
}
/* content keeps its layout, padded inside the true panel edge */
.pcard-v5 .t6-content{padding:4.44em 3.3em 1.36em}
/* Grandmaster crown emblem: keep it clear of the taller crown frame */
.pcard-v5.tier-grandmaster .t6-gm-orn .t6-gm-crown{left:-1.8em;top:-3.65em;width:3.6em;height:2.7em}
/* ---- end reference badge frame ---- */
'''

ROOT = Path(__file__).resolve().parent.parent
MARK = re.compile(r'/\* ---- 2026-12-2[01] [^\r\n]*reference badge frame')
END = '/* ---- end reference badge frame ---- */'
ANCHOR = '.pcard-v5.tier-grandmaster .t6-gm-orn .t6-gm-crown{'

def splice(s, block):
    """Replace only the generated frame block; keep any rules other edits appended after it."""
    ms = list(MARK.finditer(s)); assert len(ms) == 1, len(ms)
    start = ms[0].start(); e = s.find(END, start)
    if e >= 0: end = e + len(END)
    else:
        i = s.find(ANCHOR, start); assert i >= 0, 'frame block end not found'
        end = s.find('}', i) + 1
    if s[end:end + 1] == '\n': end += 1
    return s[:start] + block + s[end:]

def markup():
    return '<i class="t6-frame" aria-hidden="true">' + ''.join(f'<b class="t6-{cls}"></b>' for cls, _, _, _ in LAYERS) + '</i>'

def js_col(t):
    if t in ('hi', 'mid', 'lo'): return t
    if t.startswith('k'): return 'T.' + t
    return 'PL[%d]' % _pal_id(t)
def js_jstops(key):
    kind, st = GR[key]
    return '[' + ','.join('[%s,%s]' % (round(p / 100, 4), js_col(c)) for p, c in st) + ']'

def js_frame(paths):
    L = []
    L.append('  let FT=' + json.dumps(paths) + ';')
    L.append('  let frame=()=>{')
    L.append('    n.save();n.setTransform(K,0,0,K,0,0);')
    L.append('    let PC=v=>{v=String(v).trim();if(v[0]==="#"){if(v.length===4)v="#"+v[1]+v[1]+v[2]+v[2]+v[3]+v[3];return [parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16)]}let m=v.match(/[0-9.]+/g)||[0,0,0];return [+m[0],+m[1],+m[2]]};')
    L.append('    let hi=th.hi,mid=th.mid,lo=th.lo,MX=(a,p,b)=>{a=PC(a);b=PC(b);return "rgb("+Math.round(a[0]*p+b[0]*(1-p))+","+Math.round(a[1]*p+b[1]*(1-p))+","+Math.round(a[2]*p+b[2]*(1-p))+")"},P=s=>new Path2D(s),AL=(c,a)=>"rgba("+c.slice(4,-1)+","+a+")";')
    L.append('    let PL=[' + ','.join(_tint_js(c) for c, i in sorted(_PAL.items(), key=lambda kv: kv[1])) + '];')
    L.append('    let T={};')
    for name, p, a, b in TONES:
        A = js_col(a)
        B = js_col(b)
        L.append(f'    T.{name}=MX({A},{p:g},{B});')
    L.append('    let C=s=>T[s]||s,V=st=>lin(0,0,0,580,st.map(s=>[s[0],C(s[1])])),H=st=>lin(0,0,360,0,st.map(s=>[s[0],C(s[1])]));')
    L.append('    n.save();n.shadowColor="rgba(0,0,0,.55)";n.shadowBlur=3.4*K;n.shadowOffsetY=2.6*K;n.fillStyle=MX(lo,0.34,"#120c08");n.fill(P(FT.Back),"evenodd");n.restore();')
    for cls, gname, gkey, note in LAYERS:
        kind, _ = GR[gkey]
        fn = 'H' if kind == 'H' else 'V'
        L.append(f'    n.fillStyle={fn}({js_jstops(gkey)});n.fill(P(FT.{gname}),"evenodd");')
    L.append('    n.fillStyle=V(' + js_jstops('groove') + ');n.fill(P(FT.Groove),"evenodd");')
    L.append('    n.fillStyle=V(' + js_jstops('rail') + ');n.fill(P(FT.Rail),"evenodd");')
    L.append('    let lineOp=(th.fo==null?.9:th.fo)*.07;')
    L.append('    let st=[[0,th.f1],[.06,"#fff"],[.13,th.f2],[.22,th.f1],[.31,MX(th.f2,.58,"#000")],[.40,th.f1],[.48,"#fff"],[.55,th.f2],[.65,th.f1],[.74,MX(th.f1,.62,"#000")],[.82,th.f2],[.89,"#fff"],[.95,th.f1],[1,th.f1]];')
    L.append('    let cg=n.createConicGradient(Math.PI,180,290);st.forEach(p=>cg.addColorStop(p[0],p[1]));')
    L.append('    n.save();n.clip(P(FT.Rail),"evenodd");n.globalAlpha=lineOp;n.fillStyle=cg;n.fillRect(0,0,360,580);n.globalAlpha=1;n.restore();')
    L.append('    // panel: dark base and scene')
    L.append('    n.save();n.clip(P(FT.P));n.fillStyle="#1a1e26";n.fillRect(0,0,360,580);')
    L.append('    n.fillStyle=th.bg;n.fillRect(0,0,360,580);bg();')
    L.append('    n.restore();')
    L.append('    return P(FT.P);')
    L.append('  };')
    return '\n'.join(L) + '\n\n\n'

def main():
    G = build()
    paths = {k: poly_d(clean(G[k]).simplify(0.04, preserve_topology=True)) for k in NAMED}
    uris = {k: data_uri(G[k], 0.07) for k in NAMED}
    shape_vars = []
    for cls, gname, gkey, note in LAYERS:
        shape_vars.append(f'  --t6-{cls}-shape:{uris[gname]};')
    for var, gname in (('back', 'Back'), ('groove', 'Groove'), ('rail', 'Rail'), ('panel', 'P')):
        shape_vars.append(f'  --t6-{var}-shape:{uris[gname]};')
    tone_vars = []
    for name, p, a, b in TONES:
        tone_vars.append(f'  --t6-{name}:{css_mix(a, p, b)};')
    for c, i in sorted(_PAL.items(), key=lambda kv: kv[1]):
        tone_vars.append(f'  --t6-c{i}:{_tint_css(c)};')
    block = TPL.replace('__SHAPES__', '\n'.join(shape_vars)).replace('__TONES__', '\n'.join(tone_vars))
    block = block.replace('__LAYERS__', layers_css()).replace('__GROOVE__', css_grad('groove')).replace('__RAIL__', css_grad('rail'))
    left = re.findall(r'__[A-Za-z0-9_]+__', block); assert not left, left
    for name in ('src/cards.css', 'cards.css'):
        p = ROOT / name
        s = p.read_bytes().decode('utf-8')
        ms = list(MARK.finditer(s))
        if name == 'cards.css' and not ms: continue   # build output; tools/build.mjs rebuilds it from src
        assert len(ms) == 1, (name, len(ms))
        eol = '\r\n' if '\r\n' in s else '\n'
        out = splice(s, block.replace('\r\n', '\n').replace('\n', eol))
        p.write_bytes(out.encode('utf-8')); print('wrote', p, len(out))
    # cards.js: markup line + generated FT constants + frame()
    p = ROOT / 'src/cards.js'; s = p.read_text(encoding='utf-8')
    ml = re.search(r'<i class="t6-frame" aria-hidden="true">.*?</i>', s)
    assert ml, 't6-frame markup not found'
    s = s[:ml.start()] + markup() + s[ml.end():]
    a = s.find('  let FT={');  b = s.find('  // ---------- content ----------', a if a >= 0 else 0)
    if a < 0: a = s.find('  let frame=()=>{')
    assert a >= 0 and b > a, 'frame() block not found'
    s = s[:a] + js_frame(paths) + s[b:]
    p.write_text(s, encoding='utf-8'); print('wrote', p)

if __name__ == '__main__':
    main()
    if (ROOT / 'tools/build.mjs').exists():
        if subprocess.run(['node', 'tools/build.mjs'], cwd=str(ROOT)).returncode: sys.exit('project build failed')
