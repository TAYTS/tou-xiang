# temple_gate.glb

- Triangles: 14788 (budget 15000)
- Bones: 0
- Clips: none
- Materials: palette
- Size (x, y, z): 18.00 x 10.10 x 16.05 m
- File size: 1027 kB, uncompressed
- instanced: no
- Origin: (0, 0, 0): z = 0 is the end of the route, +Z runs into the temple, x = 0 is the middle of the street, y = 0 is the top of the paving.
- Facing: everything faces -Z (toward the street). Gate at z = 4 (pillar rows at z 3.3 and 4.7), opening 3.7 m wide between the inner pillars (x -1.85 to 1.85), 3.3 m to the beam; the two open door leaves stand at |x| 1.8 to 2.3, outside x +-1.5.
- Two meshes, one material (palette): `temple_gate` (gate, walls, hall, lions, ground) and `lanterns` (the four lanterns, each under 300 triangles, two at the gate, two at the hall).
- Ground: stone slabs at y = 0 (top) with a dark bed at y = -0.03 showing as joints; the lighter path is x +-1.3 from z = 0 to the hall steps at z = 12.6; the ground stops at z = 14.4 under the hall platform.
- Hall: steps from z = 12.6, platform top at y = 0.6 from z = 13.2, pillars at z = 13.65, door wall at z = 14.0, x +-4.5. Walls: low walls from the gate to x = +-7 at z = 4, side walls x = +-7 from z = 4 to 14, return walls z = 14 from x = 4.5 to 7. Only the sides the player sees are built (no outer wall faces, no back of the hall, no back slope of the hall roofs).
- Clear space {'x': (-1.5, 1.5), 'y': (0.02, 3.0), 'z': (0.0, 12.5)}: no triangle reaches into it (checked on the exported file)
