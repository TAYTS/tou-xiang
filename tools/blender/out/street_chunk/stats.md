# street_chunk.glb

- Triangles: 120 (budget 500)
- Bones: 0
- Clips: none
- Materials: street
- Size (x, y, z): 6.80 x 0.18 x 20.00 m
- File size: 304 kB, uncompressed
- instanced: no
- Facing: no front; the piece runs along +Z, up is +Y.
- Origin: x = 0 (middle of the road), y = 0 (road surface), z = 0 (start of the piece); the piece runs to z = 20.
- Road: three columns of large stone slabs (x -2.12 to -0.7, -0.7 to 0.7, 0.7 to 2.12), no lane dashes; cross joints staggered between columns.
- Material `street` (not `palette`), texture env/street_chunk.png, 512 x 512 px, also embedded in the .glb: three painted 5 m stretches (one per column) and the 16 palette swatches at the top right.
- Seam: the ends match; the slab pattern repeats every 5 m, drain slabs every 2 m; all divide 20 m.
- Pavement (x +-2.4 to +-3.4, y 0.12): stone slabs about 0.5 to 0.9 m long, two staggered strips 0.5 m wide, from the same texture (no second texture); the kerb face stays a palette swatch.
