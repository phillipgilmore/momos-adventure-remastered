"""Solid banks for Hidden Jungle. One-way boughs and water live in js/jungle.js."""
from pathlib import Path
from PIL import Image, ImageDraw


def build():
    image = Image.new("RGB", (9400, 2170), "white")
    mask = ImageDraw.Draw(image)
    mask.rectangle((1320, 1190, 4130, 2169), fill="black")
    mask.rectangle((7545, 510, 9399, 2169), fill="black")
    # The guardian has to reveal the village before this exit can be used.
    mask.rectangle((8800, 215, 8959, 509), fill="#00ff00")
    image.save(Path(__file__).resolve().parents[1] / "maps/hidden_jungle.png", optimize=True)


if __name__ == "__main__":
    build()
