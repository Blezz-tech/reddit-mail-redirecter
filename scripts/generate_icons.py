#!/usr/bin/env python3
"""Generate the extension icons under src/icons/.

Design: a white envelope and a "forward" arrow on a Reddit-orange (#FF4500)
rounded square. Everything is drawn once at 512x512 and then downscaled with
Lanczos so the small sizes stay crisp.

Requires Pillow:  python3 -m pip install pillow
Run from the repository root:  python3 scripts/generate_icons.py
"""

import os

from PIL import Image, ImageDraw

REDDIT_ORANGE = (255, 69, 0, 255)
WHITE = (255, 255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)
CANVAS = 512
SIZES = (16, 32, 48, 128)


def main() -> None:
    image = Image.new("RGBA", (CANVAS, CANVAS), TRANSPARENT)
    draw = ImageDraw.Draw(image)

    # Rounded-square background.
    draw.rounded_rectangle([16, 16, 496, 496], radius=96, fill=REDDIT_ORANGE)

    stroke = 28

    # Envelope body and flap.
    envelope = [96, 176, 336, 352]
    draw.rounded_rectangle(envelope, radius=16, outline=WHITE, width=stroke)
    draw.line(
        [envelope[0] + 10, envelope[1] + 10, 216, 290, envelope[2] - 10, envelope[1] + 10],
        fill=WHITE,
        width=stroke,
        joint="curve",
    )

    # Forward arrow to the right of the envelope.
    center_y = (envelope[1] + envelope[3]) // 2
    draw.line([360, center_y, 452, center_y], fill=WHITE, width=stroke)
    draw.line(
        [414, center_y - 38, 452, center_y, 414, center_y + 38],
        fill=WHITE,
        width=stroke,
        joint="curve",
    )

    os.makedirs("src/icons", exist_ok=True)
    for size in SIZES:
        out = f"src/icons/icon-{size}.png"
        image.resize((size, size), Image.LANCZOS).save(out)
        print(out)


if __name__ == "__main__":
    main()
