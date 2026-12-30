"""Draws the board textures in public/boards. Run by hand: python scripts/boards.py
Needs numpy and Pillow. The images are committed, so the build does not need it."""
from pathlib import Path

import numpy as np
from PIL import Image

N = 1024
CELL = N // 8
rng = np.random.default_rng(8)


def noise(h, w, fy, fx):
    """Smooth noise with fy × fx features, from 0 to 1."""
    grid = rng.random((fy + 3, fx + 3))
    y, x = np.linspace(0, fy, h), np.linspace(0, fx, w)
    yi, xi = y.astype(int), x.astype(int)
    ty, tx = (y - yi)[:, None], (x - xi)[None, :]
    ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
    a, b = grid[np.ix_(yi, xi)], grid[np.ix_(yi, xi + 1)]
    c, d = grid[np.ix_(yi + 1, xi)], grid[np.ix_(yi + 1, xi + 1)]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(h, w, fy, fx, octaves=4):
    total = sum(noise(h, w, fy * 2**o, fx * 2**o) / 2**o for o in range(octaves))
    return total / sum(1 / 2**o for o in range(octaves))


def wood(color, strength):
    """One tile of vertical grain, each cut from a different plank."""
    x = np.linspace(0, 1, CELL)[None, :] + 0.10 * noise(CELL, CELL, 2, 2)
    rings = 0.5 + 0.5 * np.sin((x * rng.uniform(5, 9) + rng.random()) * 2 * np.pi + 3 * noise(CELL, CELL, 1, 3))
    fibre = noise(CELL, CELL, 2, 30)
    pores = noise(CELL, CELL, 8, 60) > 0.9
    shade = 1 + strength * (0.55 * (rings - 0.5) + 0.75 * (fibre - 0.5)) - 0.10 * pores * strength * 3
    return np.array(color)[None, None] * (shade * rng.uniform(0.97, 1.025))[..., None]


def marble(color, vein, strength):
    n = fbm(CELL, CELL, 2, 2, 5)
    veins = np.exp(-np.abs(np.sin((np.linspace(0, 2, CELL)[None] + np.linspace(0, 1.4, CELL)[:, None] + 2.4 * n + rng.random() * 6) * np.pi)) * 9)
    clouds = (fbm(CELL, CELL, 3, 3) - 0.5) * 0.10
    base = np.array(color)[None, None] * (1 + clouds)[..., None]
    return base + (np.array(vein)[None, None] - base) * (veins * strength)[..., None]


def cloth(color):
    return np.array(color)[None, None] * (1 + 0.05 * (noise(CELL, CELL, 64, 64) - 0.5) + 0.05 * (fbm(CELL, CELL, 2, 2) - 0.5))[..., None]


def bevel(tile):
    """A hairline of light and shadow so squares read as inlaid."""
    tile = tile.copy()
    tile[:2] *= 1.07
    tile[:, :2] *= 1.05
    tile[-2:] *= 0.88
    tile[:, -2:] *= 0.91
    return tile


BOARDS = {
    "wood": (lambda: wood((232, 202, 156), 0.09), lambda: wood((146, 92, 56), 0.2)),
    "green": (lambda: cloth((236, 233, 212)), lambda: cloth((92, 134, 84))),
    "eloup": (lambda: cloth((224, 231, 243)), lambda: cloth((78, 112, 168))),
    "grey": (lambda: marble((236, 234, 230), (176, 172, 170), 0.45), lambda: marble((104, 112, 122), (178, 184, 192), 0.42)),
    "night": (lambda: wood((158, 142, 130), 0.14), lambda: wood((74, 62, 60), 0.26)),
}

out = Path(__file__).parent.parent / "public" / "boards"
for name, (light, dark) in BOARDS.items():
    board = np.zeros((N, N, 3))
    for r in range(8):
        for c in range(8):
            tile = bevel((light if (r + c) % 2 == 0 else dark)())
            board[r * CELL : (r + 1) * CELL, c * CELL : (c + 1) * CELL] = tile
    Image.fromarray(board.clip(0, 255).astype("uint8")).save(out / f"{name}.webp", quality=80, method=6)
