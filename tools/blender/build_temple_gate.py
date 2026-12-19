"""env/temple_gate.glb: the temple gate, side walls, forecourt ground, hall front and four lanterns, in one file (see temple.py).

Origin (0, 0, 0): z = 0 is the end of the route, +Z runs into the temple, x = 0 is the middle of the street, y = 0 the ground.
Two meshes, both with the `palette` material: `temple_gate` (everything) and `lanterns` (the four lanterns, so the game can make them glow).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import out_dir, palette_material, reset_scene  # noqa: E402
from street_kit import deliver  # noqa: E402
from temple import (  # noqa: E402
    GATE_Z,
    GROUND_END,
    GROUND_X,
    TempleKit,
    forecourt,
    gate,
    gate_walls,
    hall,
    lanterns,
    lions,
)

if __name__ == "__main__":
    assets = out_dir()
    reset_scene()
    material = palette_material(assets)
    kit = TempleKit()
    forecourt(kit)
    gate(kit)
    gate_walls(kit)
    hall(kit)
    lions(kit)
    kit.finish("temple_gate", material)
    lamps = TempleKit()
    lanterns(lamps)
    lamps.finish("lanterns", material)
    deliver(
        assets / "env" / "temple_gate.glb",
        max_tris=15000,
        size=(960, 600),
        views={
            "front.png": dict(direction=(0, 0.15, -1), centre=(0, 3.4, 7), width=20),
            "side.png": dict(direction=(1, 0.1, 0), centre=(0, 3.4, 7), width=17),
            "back.png": dict(direction=(0, 0.15, 1), centre=(0, 3.4, 7), width=20),
            "top.png": dict(direction=(0, 1, -0.001), centre=(0, 0, 7), width=19),
            "gate_oblique.png": dict(direction=(-0.7, 0.35, -1), centre=(0, 3.2, 4), width=11, size=(800, 700)),
            "hall_oblique.png": dict(direction=(0.5, 0.2, -1), centre=(0, 4.2, 14), width=14, size=(900, 700)),
        },
        inside={"x": (-GROUND_X, GROUND_X), "z": (0, GROUND_END + 4), "y": (-0.04, 12)},
        # the runner, the camera and the lanterns' neighbours all pass here: nothing within 1.5 m of the middle line, up to 3 m high,
        # from the street to the hall steps (the censer is a separate file and stands in this strip at z = 9)
        keep_clear=[{"x": (-1.5, 1.5), "y": (0.02, 3.0), "z": (0.0, 12.5)}],
        notes=[
            "Origin: (0, 0, 0): z = 0 is the end of the route, +Z runs into the temple, x = 0 is the middle of the street, y = 0 is the top of the paving.",
            "Facing: everything faces -Z (toward the street). Gate at z = 4 (pillar rows at z 3.3 and 4.7), opening 3.7 m wide between the inner pillars (x -1.85 to 1.85), 3.3 m to the beam; the two open door leaves stand at |x| 1.8 to 2.3, outside x +-1.5.",
            "Two meshes, one material (palette): `temple_gate` (gate, walls, hall, lions, ground) and `lanterns` (the four lanterns, each under 300 triangles, two at the gate, two at the hall).",
            "Ground: stone slabs at y = 0 (top) with a dark bed at y = -0.03 showing as joints; the lighter path is x +-1.3 from z = 0 to the hall steps at z = 12.6; the ground stops at z = 14.4 under the hall platform.",
            "Hall: steps from z = 12.6, platform top at y = 0.6 from z = 13.2, pillars at z = 13.65, door wall at z = 14.0, x +-4.5. Walls: low walls from the gate to x = +-7 at z = 4, side walls x = +-7 from z = 4 to 14, return walls z = 14 from x = 4.5 to 7. Only the sides the player sees are built (no outer wall faces, no back of the hall, no back slope of the hall roofs).",
        ],
    )
