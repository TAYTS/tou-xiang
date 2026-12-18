"""The four shophouses, Malacca Jalan Tokong style (build_shophouse_a.py ... _d.py run `build`).

Game axes in the house's own frame. Origin: on the ground at the centre of the front's bottom edge: x = 0 is the shop's
front wall, z = 0 the middle of the house along the street, y = 0 the ground. The house faces -X (the road is at
negative x, the building goes back to positive x); for the other side of the street the game turns it 180 degrees about Y (do not mirror it: the signboard writing would read backwards).
It is 5 m wide (z from -2.5 to 2.5), so any mix of the four tiles a 20 m piece.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from street_kit import Glyph, Kit, deliver  # noqa: E402

HALF = 2.5  # half the width along the street
WALK = 0.12  # the pavement (street_chunk) is this high; doors and shutters stand on it
FLOOR = 2.3  # the floor of the upper storey, where the string course runs
UPPER_FRONT = 0.0  # the upper storey is flush with the ground floor: one flat front
BAYS = (-1.25, 1.25)  # the door bay and the shop bay (which of the two is which depends on the house)
EAVE = 3.9  # height of the front eave line before its upturn
EAVE_X = -0.6  # the eave overhangs the front by 0.6 m
THICK = 0.09  # roof thickness
AWNING_OUT, AWNING_TOP, AWNING_LOW, AWNING_DROP = 0.6, 2.28, 1.98, 0.12  # the cloth awnings over the door and the shop
HOOK_X = -1.1  # the lantern hangs this far out from the front
HOOK_Y = 2.36  # and its origin (the top of the cord) is this high: below the signboards (their bottom edge is 2.7)

# roof_depth: how far back the original building went; it only sets the shape of the front roof slope now
VARIANTS = {
    "a": dict(
        glyph="fu", top=4.6, roof_depth=3.4, door_bay=-1, blade=-0.8, windows=(-1.4, 1.4),
        ground="wall_cream", upper="wall_cream", dado="jade", trim="deep_red",
        shutter="jade", louvre="wall_cream", door="wood_brown", door_panel="deep_red", plank="wood_brown",
        board="deep_red", panel=None, awning=("jade", "lantern_red"),
    ),
    "b": dict(
        glyph="cha", top=4.85, roof_depth=3.8, door_bay=1, blade=0.85, windows=(-1.7, 0.0, 1.7),
        ground="pink", upper="pink", dado="wood_brown", trim="wood_brown",
        shutter="wood_brown", louvre="amber_light", door="deep_red", door_panel="wood_brown", plank="deep_red",
        board="wood_brown", panel=None, awning=("deep_red", "jade"),
    ),
    "c": dict(
        glyph="jin", top=4.7, roof_depth=3.0, door_bay=-1, blade=-0.8, windows=(-1.4, 1.4),
        ground="amber_light", upper="amber_light", dado="deep_red", trim="deep_red",
        shutter="deep_red", louvre="gold", door="wood_brown", door_panel="deep_red", plank="deep_red",
        board="deep_red", panel=None, awning=("jade", "deep_red"),
    ),
    "d": dict(
        glyph="chun", top=5.0, roof_depth=3.6, door_bay=1, blade=0.85, windows=(-1.7, 0.0, 1.7),
        ground="wall_cream", upper="wall_cream", dado="jade", trim="deep_red",
        shutter="wall_cream", louvre="jade", door="deep_red", door_panel="wood_brown", plank="wood_brown",
        board="wood_brown", panel="jade", awning=("lantern_red", "deep_red"),
    ),
}


# --- Roof surface ---


class Roof:
    """The curved tiled roof: a ridge along the street, eaves that curl up, and extra lift at the ends of the house."""

    def __init__(self, v):
        self.back = v["roof_depth"] + 0.35
        self.ridge_x = (EAVE_X + self.back) / 2
        self.half_run = self.ridge_x - EAVE_X
        self.cap_top = v["top"] - 0.22  # top of the ridge cap in the middle; the ends rise 0.12 and a finial 0.1 more
        self.surface = self.cap_top - 0.1  # roof surface at the ridge

    def y(self, x, z):
        d = abs(x - self.ridge_x) / self.half_run  # 0 on the ridge, 1 at the eave
        base = self.surface - (self.surface - EAVE) * (1 - (1 - d) ** 2)  # steep at the ridge, flat at the eave
        tip = 0.14 * max(0.0, (d - 0.78) / 0.22) ** 2  # the eave edge curls up
        corner = 0.16 * (abs(z) / HALF) ** 3 * d**2  # and the eave corners at the ends of the house lift more
        return base + tip + corner

    def under(self, x, z):
        return self.y(x, z) - THICK

    def stations(self, count=4):
        front = [EAVE_X + (self.ridge_x - EAVE_X) * k / count for k in range(count + 1)]
        back = [self.ridge_x + (self.back - self.ridge_x) * k / count for k in range(1, count + 1)]
        return front + back


def build_roof(kit, v):
    """Only what the road can see: the front slope with its curled eave, and the ridge cap with its finials. The back slope
    and the underside behind the front wall are left out (the camera stays on the road and the houses stand in a row)."""
    roof = Roof(v)
    xs = roof.stations()[:5]  # eave to ridge
    zs = [-HALF + 0.5 * j for j in range(int(2 * HALF / 0.5) + 1)]
    for j in range(len(zs) - 1):
        colour = "roof_slate" if j % 2 == 0 else "cloth_dark"
        for i in range(len(xs) - 1):
            x0, x1, z0, z1 = xs[i], xs[i + 1], zs[j], zs[j + 1]
            kit.face([(x0, roof.y(x0, z0), z0), (x1, roof.y(x1, z0), z0), (x1, roof.y(x1, z1), z1), (x0, roof.y(x0, z1), z1)], (0, 1, 0), colour)
        # the underside as far as the front wall (the first section), seen from the road looking up under the eave
        x0, x1, z0, z1 = xs[0], xs[1], zs[j], zs[j + 1]
        kit.face(
            [(x0, roof.under(x0, z0), z0), (x1, roof.under(x1, z0), z0), (x1, roof.under(x1, z1), z1), (x0, roof.under(x0, z1), z1)],
            (0, -1, 0),
            "wood_brown",
        )
        x = xs[0]  # the front edge of the eave, in red
        kit.face(
            [(x, roof.y(x, zs[j]), zs[j]), (x, roof.y(x, zs[j + 1]), zs[j + 1]), (x, roof.under(x, zs[j + 1]), zs[j + 1]), (x, roof.under(x, zs[j]), zs[j])],
            (-1, 0, 0),
            "deep_red",
        )
    # one flat side wall at each end of the house, from the ground up to the underside of the roof, as far back as the ridge
    inner = [x for x in xs if UPPER_FRONT < x < roof.ridge_x]
    profile = [(roof.ridge_x, roof.under(roof.ridge_x, 0))] + [(x, 0) for x in reversed(inner)] + [(UPPER_FRONT, 0)]
    for z, outward in ((-HALF, (0, 0, -1)), (HALF, (0, 0, 1))):
        top = [(x, roof.under(x, z), z) for x, _ in profile]
        kit.face(
            [(0.0, 0.0, z), (roof.ridge_x, 0.0, z)] + top,
            outward,
            v["upper"],
        )
    # ridge cap: a bar along the street that curls up at both ends, with a gold ball on each end
    zs_r = [-HALF + 0.25 * k for k in range(int(2 * HALF / 0.25) + 1)]
    cap = [(z, roof.cap_top + 0.12 * (abs(z) / HALF) ** 3) for z in zs_r]
    floor = roof.surface - 0.03
    kit.extrude([(-HALF, floor), (HALF, floor)] + list(reversed(cap)), "x", roof.ridge_x - 0.11, roof.ridge_x + 0.11, v["trim"], ends=("-",))
    for z in (-HALF + 0.07, HALF - 0.07):
        kit.ball((roof.ridge_x, roof.cap_top + 0.12 + 0.045, z), (0.055, 0.055, 0.055), "gold", sides=6, bands=4)
    return roof


# --- Signboard ---


# --- Ground floor ---


def build_ground(kit, v, roof):
    # the front: one flat wall from the pavement up under the eave (the roof comes down to meet it)
    zs = [-HALF + 0.5 * k for k in range(int(2 * HALF / 0.5) + 1)]
    top = [(z, roof.under(UPPER_FRONT, z) + 0.02) for z in reversed(zs)]
    kit.extrude([(-HALF, 0.0), (HALF, 0.0)] + top, "x", 0.0, 0.01, v["ground"], ends=("-",), walls=False)
    kit.box(-0.05, 0.0, FLOOR, FLOOR + 0.1, -HALF, HALF, v["trim"], omit=("x+", "z-", "z+"))  # string course between the storeys
    kit.box(-0.03, 0.0, WALK, 0.55, -HALF, HALF, v["dado"], omit=("x+", "y-", "z-", "z+"))  # painted dado along the shop front
    door_z, shop_z = BAYS[0 if v["door_bay"] < 0 else 1], BAYS[1 if v["door_bay"] < 0 else 0]
    door_bay(kit, v, door_z)
    shop_bay(kit, v, shop_z)
    awning(kit, door_z, 0.72, v["awning"][0])
    awning(kit, shop_z, 0.98, v["awning"][1])
    couplets(kit, door_z)


def awning(kit, zc, half, colour):
    """A short slanted cloth awning over a bay: striped cloth, projecting 0.6 m, with a hanging valance."""
    n = round(2 * half / 0.3)
    step = 2 * half / n
    x, hi, lo = -AWNING_OUT, AWNING_TOP, AWNING_LOW
    for k in range(n):
        z0, z1 = zc - half + k * step, zc - half + (k + 1) * step
        cloth = colour if k % 2 == 0 else "wall_cream"
        kit.face([(0, hi, z0), (x, lo, z0), (x, lo, z1), (0, hi, z1)], (-0.3, 0.6, 0), cloth)
        kit.face([(0, hi, z0), (x, lo, z0), (x, lo, z1), (0, hi, z1)], (0.3, -0.6, 0), colour)
        kit.face([(x, lo, z0), (x, lo - AWNING_DROP, z0), (x, lo - AWNING_DROP, z1), (x, lo, z1)], (-1, 0, 0), cloth)
    for z, outward in ((zc - half, (0, 0, -1)), (zc + half, (0, 0, 1))):
        kit.face([(0, hi, z), (x, lo, z), (x, lo - AWNING_DROP, z), (0, hi - AWNING_DROP, z)], outward, colour)


def door_bay(kit, v, zd):
    trim, half, jamb = v["trim"], 0.6, 0.07
    kit.box(-0.09, 0.0, WALK, 1.9, zd - half - jamb, zd - half, trim, omit=("x+", "y-"))
    kit.box(-0.09, 0.0, WALK, 1.9, zd + half, zd + half + jamb, trim, omit=("x+", "y-"))
    kit.box(-0.09, 0.0, 1.83, 1.9, zd - half - jamb, zd + half + jamb, trim, omit=("x+",))
    for lo, hi in ((zd - half, zd - 0.006), (zd + 0.006, zd + half)):  # two door leaves
        kit.box(-0.06, 0.0, WALK, 1.83, lo, hi, v["door"], omit=("x+", "y-", "y+"))
        kit.box(-0.08, -0.06, 0.3, 0.85, lo + 0.06, hi - 0.06, v["door_panel"], omit=("x+",))
        kit.box(-0.08, -0.06, 1.0, 1.7, lo + 0.06, hi - 0.06, v["door_panel"], omit=("x+",))
    for z in (zd - 0.07, zd + 0.07):
        kit.box(-0.11, -0.08, 1.0, 1.1, z - 0.02, z + 0.02, "gold", omit=("x+",))  # door pulls
    kit.box(-0.05, 0.0, 1.97, 2.25, zd - half, zd + half, "cloth_dark", omit=("x+", "y-"))  # lattice over the door
    for k in range(-2, 3):
        kit.box(-0.07, -0.05, 1.97, 2.25, zd + k * 0.2 - 0.015, zd + k * 0.2 + 0.015, "gold", omit=("x+", "y-", "y+"))
    kit.box(-0.22, 0.0, WALK - 0.03, WALK + 0.045, zd - half - jamb, zd + half + jamb, "stone_dark", omit=("x+", "y-"))  # doorstep


def shop_bay(kit, v, zs):
    kit.box(-0.1, 0.0, WALK, 0.92, zs - 0.92, zs + 0.92, "wood_brown", omit=("x+", "y-", "y+"))
    kit.box(-0.16, 0.0, 0.92, 0.99, zs - 0.96, zs + 0.96, "wood_brown", top="skin_tan", omit=("x+", "y-"))  # counter board
    for i in range(8):  # vertical shutter planks
        lo = zs - 0.88 + i * 0.22
        kit.box(-0.06, 0.0, 0.99, 1.95, lo + 0.01, lo + 0.21, v["plank"] if i % 2 == 0 else "skin_tan", omit=("x+", "y-"))
    kit.box(-0.08, 0.0, 1.95, 2.22, zs - 0.96, zs + 0.96, v["trim"], omit=("x+", "y-"))


def couplets(kit, zd):
    """Red paper strips beside the door (no text, a few gold dots)."""
    for z in (zd - 0.86, zd + 0.86):
        kit.box(-0.04, 0.0, 0.5, 1.95, z - 0.06, z + 0.06, "lantern_red", omit=("x+", "y-"))
        for y in (0.8, 1.22, 1.64):
            kit.box(-0.055, -0.04, y, y + 0.07, z - 0.03, z + 0.03, "gold", omit=("x+",))


# --- Upper floor ---


def window(kit, v, zc, w=0.6, y0=2.55, y1=3.4):
    kit.box(-0.07, 0.0, y0 - 0.07, y1 + 0.07, zc - w / 2 - 0.07, zc + w / 2 + 0.07, v["trim"], omit=("x+",))
    for lo, hi in ((zc - w / 2, zc - 0.012), (zc + 0.012, zc + w / 2)):  # two shutter leaves, closed
        kit.box(-0.11, -0.07, y0, y1, lo, hi, v["shutter"], omit=("x+", "y-", "y+"))
        for i in range(7):  # louvre slats
            y = y0 + 0.07 + i * 0.115
            kit.box(-0.135, -0.11, y, y + 0.04, lo + 0.03, hi - 0.03, v["louvre"], omit=("x+",))
    kit.box(-0.2, 0.0, y0 - 0.08, y0 - 0.03, zc - w / 2 - 0.1, zc + w / 2 + 0.1, v["trim"], omit=("x+",))  # sill
    kit.box(-0.12, 0.0, y1 + 0.07, y1 + 0.12, zc - w / 2 - 0.1, zc + w / 2 + 0.1, v["trim"], omit=("x+", "y-"))  # lintel


def build_upper(kit, v):
    kit.box(-0.03, 0.0, 3.62, 3.78, -HALF, HALF, v["trim"], omit=("x+", "y-", "z-", "z+"))  # frieze under the eave
    if v["panel"]:
        kit.box(-0.035, 0.0, 2.45, 3.55, -2.3, 2.3, v["panel"], omit=("x+", "z-", "z+"))
    for zc in v["windows"]:
        window(kit, v, zc)


# --- Signboard and hooks ---

BOARD_WIDTH, BOARD_HEIGHT, BOARD_THICK = 0.9, 0.9, 0.09
BOARD_BOTTOM = 2.7
GLYPH_WIDTH, GLYPH_HEIGHT, STROKE = 0.7, 0.72, 0.06
GLYPH_LIFT = {"chun": -0.075}  # 春 is drawn from y 0.14 to 1.01 of its square, so it is lowered to sit in the middle of the board


def draw_fu(g):
    g.line(0.08, 0.92, 0.2, 0.8)
    g.line(0.03, 0.68, 0.33, 0.68)
    g.line(0.17, 0.66, 0.04, 0.44)
    g.line(0.2, 0.66, 0.2, 0.05)
    g.line(0.24, 0.5, 0.35, 0.36)
    g.line(0.46, 0.94, 0.97, 0.94)
    g.box(0.54, 0.64, 0.9, 0.84)
    g.line(0.46, 0.58, 0.97, 0.58)
    g.box(0.52, 0.06, 0.92, 0.48)
    g.line(0.72, 0.06, 0.72, 0.48)
    g.line(0.52, 0.27, 0.92, 0.27)


def draw_cha(g):
    g.line(0.04, 0.93, 0.96, 0.93)
    g.line(0.3, 0.84, 0.3, 1.0)
    g.line(0.7, 0.84, 0.7, 1.0)
    g.line(0.5, 0.84, 0.16, 0.6)
    g.line(0.5, 0.84, 0.84, 0.6)
    g.line(0.2, 0.46, 0.8, 0.46)
    g.line(0.5, 0.54, 0.5, 0.04)
    g.line(0.5, 0.34, 0.2, 0.08)
    g.line(0.5, 0.34, 0.8, 0.08)


def draw_jin(g):
    """金: 人 on top, a bar under it, a shorter bar with the stem through both, two small dots either side of the stem, and a long bar under all."""
    g.line(0.5, 0.99, 0.1, 0.76)  # the roof, 人
    g.line(0.5, 0.99, 0.9, 0.76)
    g.line(0.18, 0.67, 0.82, 0.67)  # the bar under it
    g.line(0.3, 0.5, 0.7, 0.5)  # the shorter bar
    g.line(0.5, 0.67, 0.5, 0.08)  # the stem
    g.line(0.26, 0.36, 0.36, 0.22)  # the two small dots, either side of the stem, leaning in toward it
    g.line(0.74, 0.36, 0.64, 0.22)
    g.line(0.06, 0.07, 0.94, 0.07)  # the long bar at the foot


def draw_chun(g):
    g.line(0.3, 0.95, 0.7, 0.95)  # three bars, the lowest the widest
    g.line(0.18, 0.84, 0.82, 0.84)
    g.line(0.06, 0.73, 0.94, 0.73)
    g.line(0.5, 0.97, 0.14, 0.46)  # 人 spreading from the middle of the top bar, no stem
    g.line(0.5, 0.97, 0.86, 0.46)
    g.box(0.34, 0.18, 0.66, 0.53)  # a smaller 日, tucked up between the legs of the 人
    g.line(0.34, 0.355, 0.66, 0.355)


DRAW = {"fu": draw_fu, "cha": draw_cha, "jin": draw_jin, "chun": draw_chun}


def build_blade(kit, v):
    """A tall board standing out from the upper wall at right angles, so the runner sees its face from far up the street.
    The gold character is on both faces, each written the right way round for its viewer. Hangs from a gold bracket; touches the wall."""
    bz = v["blade"]
    xa, xb = UPPER_FRONT - BOARD_WIDTH, UPPER_FRONT
    y0, y1 = BOARD_BOTTOM, BOARD_BOTTOM + BOARD_HEIGHT
    t = BOARD_THICK / 2
    kit.box(xa, xb, y0, y1, bz - t, bz + t, v["board"], omit=("x+",))
    rim = 0.05
    for lo, hi, a, b in ((y1 - rim, y1, xa, xb), (y0, y0 + rim, xa, xb), (y0 + rim, y1 - rim, xa, xa + rim), (y0 + rim, y1 - rim, xb - rim, xb)):
        kit.box(a, b, lo, hi, bz - t - 0.02, bz + t + 0.02, "gold", omit=("x+",))
    kit.box(xa - 0.03, xb, y1, y1 + 0.06, bz - 0.035, bz + 0.035, "gold", omit=("x+",))  # the bracket it hangs from
    margin = (BOARD_WIDTH - GLYPH_WIDTH) / 2
    low = y0 + (BOARD_HEIGHT - GLYPH_HEIGHT) / 2 + GLYPH_LIFT.get(v["glyph"], 0.0) * GLYPH_HEIGHT
    draw = DRAW[v["glyph"]]
    # on the -Z face (what the runner sees, looking along +Z, with +X on the left of the picture) ...
    draw(Glyph(kit, lambda u, w, a: (xb - margin - u, low + w, bz - t - a), GLYPH_WIDTH, GLYPH_HEIGHT, STROKE, depth=0.022))
    # ... and on the +Z face, written the right way round for someone looking along -Z: if the game turns the house
    # 180 degrees about Y for the far side of the street (instead of mirroring it), the writing is right there too
    draw(Glyph(kit, lambda u, w, a: (xa + margin + u, low + w, bz + t + a), GLYPH_WIDTH, GLYPH_HEIGHT, STROKE, depth=0.022))


def build_hook(kit):
    """A gold arm fixed to the front right on the partition line between two houses (the -Z edge of this one), below the
    signboards so it never crosses one, and clear of the eave and the awnings; the red lantern hangs from its end (x = HOOK_X).
    A diagonal brace holds it to the wall."""
    z0, z1 = -HALF, -HALF + 0.08
    kit.box(HOOK_X - 0.05, UPPER_FRONT, HOOK_Y + 0.06, HOOK_Y + 0.12, z0, z1, "gold", omit=("x+",))
    kit.box(HOOK_X - 0.05, HOOK_X + 0.05, HOOK_Y, HOOK_Y + 0.06, z0, z1, "gold", omit=("y+",))
    kit.bar((0.0, HOOK_Y - 0.3), (HOOK_X + 0.35, HOOK_Y + 0.06), 0.05, z0 + 0.015, z1 - 0.015, "gold", axis="z", ends=("-", "+"))


def build(variant):
    v = VARIANTS[variant]
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = Kit()
    roof = build_roof(kit, v)
    build_ground(kit, v, roof)
    build_upper(kit, v)
    build_blade(kit, v)
    build_hook(kit)
    kit.finish(f"shophouse_{variant}", material)
    far = roof.ridge_x + 0.2
    deliver(
        assets / "env" / f"shophouse_{variant}.glb",
        max_tris=4000,
        size=(640, 640),
        views={
            "front.png": dict(direction=(-1, 0.12, -0.0), centre=(0, 2.4, 0), width=6.0),
            "side.png": dict(direction=(-0.0, 0.1, -1), centre=(1.0, 2.4, 0), width=6.4),
            "back.png": dict(direction=(1, 0.12, 0.0), centre=(0, 2.4, 0), width=6.0),
            "sign.png": dict(direction=(0, 0.05, -1), centre=(-0.45, 3.15, v["blade"]), width=1.8, size=(480, 480)),
            "sign_back.png": dict(direction=(0, 0.05, 1), centre=(-0.45, 3.15, v["blade"]), width=1.8, size=(480, 480)),
            "oblique.png": dict(direction=(-1, 0.35, -0.8), centre=(0.3, 2.2, 0), width=7.2),
        },
        height=v["top"],
        inside={"z": (-HALF, HALF), "x": (-1.3, far)},
        one_mesh=True,
        notes=[
            "Facing: the front faces -X (the road is at negative x); turn it 180 degrees about Y (not a mirror) for the other side of the street.",
            "Origin: on the ground at the centre of the front's bottom edge: x = 0 at the shop front wall, z = 0 the middle of the house.",
            f"Footprint: 5 m along the street (z -2.5 to 2.5); only what the road can see is modelled: the fronts, the front roof slope and the ridge (about {roof.ridge_x:.1f} m behind the front wall), one flat side wall at each end, no back wall, no back roof slope, no inside. One flat front at x = 0 from the pavement to the eave (no arcade, nothing stands on the pavement); the eave overhangs it by 0.6 m; two striped cloth awnings (door and shop, 0.6 m out, about 2.0 to 2.3 m high).",
            f"Roof ridge height {v['top']} m (the highest point is the gold finial on the ridge end).",
            "Pavement: the street_chunk floor top at y = 0.12; the doors and shutters stand on it.",
            "Signboard: a tall board hanging at right angles to the wall (so it is seen face on from up the street), gold border, "
            f"gold {v['glyph']} character on both faces (the -Z face reads correctly for the runner; the +Z face reads correctly from the other side, for a 180 degree turn instead of a mirror), centre z = {v['blade']}, x -0.9 to 0, y 2.7 to 3.6.",
            "Lantern hook: lantern_red origin goes at (x -1.1, y 2.36, z -2.46) in the house frame (at z +2.46 if the house is turned 180 degrees about Y instead of mirrored).",
        ],
    )
