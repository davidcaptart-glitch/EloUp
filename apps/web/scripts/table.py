"""Regenerates public/boards/table.webp, the walnut behind the board.

Needs numpy and Pillow. Run by hand: python scripts/table.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

rng = np.random.default_rng(3)
H, W = 1000, 900
WALNUT = (72, 44, 27)


def noise(fy, fx):
    grid = rng.random((fy + 3, fx + 3))
    y, x = np.linspace(0, fy, H), np.linspace(0, fx, W)
    yi, xi = y.astype(int), x.astype(int)
    ty, tx = (y - yi)[:, None], (x - xi)[None]
    ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
    a, b = grid[np.ix_(yi, xi)], grid[np.ix_(yi, xi + 1)]
    c, d = grid[np.ix_(yi + 1, xi)], grid[np.ix_(yi + 1, xi + 1)]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


y = np.linspace(0, 1, H)[:, None] + 0.16 * noise(2, 2) + 0.03 * noise(6, 4)
rings = 0.5 + 0.5 * np.sin(y * 14 * np.pi + 4 * noise(2, 2))
fibres = noise(H // 3, 7)
pores = noise(H // 2, 40) > 0.9
shade = 1 + 0.34 * (0.8 * (rings - 0.5) + 0.6 * (fibres - 0.5)) - 0.075 * pores
image = (np.array(WALNUT)[None, None] * shade[..., None]).clip(0, 255).astype("uint8")
Image.fromarray(image).save(Path(__file__).parent.parent / "public/boards/table.webp", quality=82, method=6)
