# Export Blockbench voxel art for cards

1. Create original art in a Blockbench Generic Project. Use your own geometry
   and colors. Leave out Minecraft assets and textures.
2. Place up to 64 visible, export-enabled cubes at integer coordinates. Make
   each cube 1 × 1 × 1 Blockbench units. Keep every endpoint between −64 and 64
   on each axis. Leave cubes at the project root and give each cube its own cell.
3. End each cube name with `_rgb_RRGGBB`, using six hexadecimal digits. For
   example, `moss_rgb_669955` assigns `#669955`. Use up to 8 distinct authored
   colors. Leave rotation, stretch, and inflation at their defaults.
4. Save an uncompressed `.bbmodel` file in the 5.0 project format. Keep it at or
   below 128 KiB.

The cube name provides the fill. The importer ignores the marker color, UVs,
and textures. It shades the sides by fixed amounts, clips hidden faces, and
combines the visible pieces into one SVG path per resulting fill. A decoration
uses up to 25 SVG elements and 12 KiB, including its placement group. The SVG
contains vector paths with opaque fills.

Store original source art under `assets/blockbench/voxels/`. Add a `REUSE.toml`
annotation for `assets/blockbench/voxels/**` with the first art file. Use
`precedence = "override"`, `SPDX-FileCopyrightText = "Tri R. Utomo"`, and
`SPDX-License-Identifier = "CC0-1.0"`.
