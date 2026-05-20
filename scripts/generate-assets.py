from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
ICONS = PUBLIC / 'icons'
ASSETS = ROOT / 'assets'

LIME = (200, 247, 108)
LIME_LIGHT = (239, 255, 201)
INK = (6, 9, 7)
INK_SOFT = (13, 19, 16)
FOREGROUND = (243, 247, 241)
MUTED = (147, 160, 152)
SEGOE_BOLD = 'C:\\Windows\\Fonts\\segoeuib.ttf'
BAHNSCHRIFT = 'C:\\Windows\\Fonts\\bahnschrift.ttf'


def vertical_gradient(size, top, bottom):
    strip = Image.new('RGB', (1, size), top)
    pixels = strip.load()
    for y in range(size):
        ratio = y / max(1, size - 1)
        pixels[0, y] = tuple(int(top[index] + (bottom[index] - top[index]) * ratio) for index in range(3))
    return strip.resize((size, size), Image.BILINEAR)


def rounded_mask(size, radius):
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return mask


def draw_glyph(size):
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    stroke = int(size * 0.102)
    apex = (size * 0.5, size * 0.205)
    left = (size * 0.268, size * 0.79)
    right = (size * 0.732, size * 0.79)
    draw.line([left, apex, right], fill=LIME + (255,), width=stroke, joint='curve')
    for point in (left, apex, right):
        radius = stroke / 2
        draw.ellipse(
            [point[0] - radius, point[1] - radius, point[0] + radius, point[1] + radius],
            fill=LIME + (255,),
        )
    bar_y = size * 0.605
    bar_left = size * 0.383
    bar_right = size * 0.617
    draw.line([(bar_left, bar_y), (bar_right, bar_y)], fill=LIME + (255,), width=stroke)
    for x in (bar_left, bar_right):
        radius = stroke / 2
        draw.ellipse(
            [x - radius, bar_y - radius, x + radius, bar_y + radius],
            fill=LIME + (255,),
        )
    return layer


def render_icon(size):
    base = vertical_gradient(size, (7, 11, 9), (17, 27, 20)).convert('RGBA')
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse(
        [size * 0.12, size * 0.04, size * 0.88, size * 0.8],
        fill=LIME + (46,),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.11))
    base = Image.alpha_composite(base, glow)

    glyph = draw_glyph(size)
    halo = glyph.filter(ImageFilter.GaussianBlur(size * 0.032))
    halo.putalpha(halo.getchannel('A').point(lambda value: int(value * 0.55)))
    base = Image.alpha_composite(base, halo)
    base = Image.alpha_composite(base, glyph)

    border = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    inset = size * 0.012
    ImageDraw.Draw(border).rounded_rectangle(
        [inset, inset, size - 1 - inset, size - 1 - inset],
        radius=size * 0.205,
        outline=(255, 255, 255, 20),
        width=max(2, int(size * 0.0035)),
    )
    base = Image.alpha_composite(base, border)
    return base.convert('RGB')


def render_icon_file(size, path):
    render_icon(size * 4).resize((size, size), Image.LANCZOS).save(path, 'PNG', optimize=True)


def draw_wordmark(canvas, center_x, top_y, font_size):
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(BAHNSCHRIFT, font_size)
    text = 'avit'
    spacing = -font_size * 0.045
    widths = []
    for character in text:
        box = draw.textbbox((0, 0), character, font=font)
        widths.append(box[2] - box[0])
    total = sum(widths) + spacing * (len(text) - 1)
    cursor = center_x - total / 2
    for index, character in enumerate(text):
        draw.text((cursor, top_y), character, font=font, fill=FOREGROUND)
        cursor += widths[index] + spacing
    dot_radius = font_size * 0.075
    dot_x = cursor + dot_radius * 1.2
    draw.ellipse(
        [dot_x - dot_radius, top_y + font_size * 0.78, dot_x + dot_radius, top_y + font_size * 0.78 + dot_radius * 2],
        fill=LIME,
    )


def render_splash(size):
    base = vertical_gradient(size, (6, 9, 7), (10, 16, 12)).convert('RGBA')
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse(
        [size * 0.18, size * 0.2, size * 0.82, size * 0.72],
        fill=LIME + (34,),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.1))
    base = Image.alpha_composite(base, glow)

    glyph_size = int(size * 0.28)
    glyph = draw_glyph(glyph_size)
    glyph = glyph.resize((glyph_size, glyph_size), Image.LANCZOS)
    halo = glyph.filter(ImageFilter.GaussianBlur(glyph_size * 0.06))
    halo.putalpha(halo.getchannel('A').point(lambda value: int(value * 0.5)))
    position = (int(size / 2 - glyph_size / 2), int(size * 0.33))
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    layer.alpha_composite(halo, position)
    layer.alpha_composite(glyph, position)
    base = Image.alpha_composite(base, layer)

    draw_wordmark(base, size / 2, size * 0.64, int(size * 0.075))

    draw = ImageDraw.Draw(base)
    font = ImageFont.truetype(SEGOE_BOLD, int(size * 0.0165))
    tagline = 'TU VIAJE, TU FORMA'
    spaced = '  '.join(tagline)
    box = draw.textbbox((0, 0), spaced, font=font)
    draw.text(
        ((size - (box[2] - box[0])) / 2, size * 0.735),
        spaced,
        font=font,
        fill=MUTED + (210,),
    )
    return base.convert('RGB')


def gradient_canvas(width, height, top, bottom):
    return vertical_gradient(max(width, height), top, bottom).resize((width, height), Image.BILINEAR)


def render_rounded_icon(size):
    image = render_icon(size * 4).resize((size, size), Image.LANCZOS).convert('RGBA')
    mask = rounded_mask(size * 4, int(size * 4 * 0.225))
    image.putalpha(mask.resize((size, size), Image.LANCZOS))
    return image


def render_round_icon(size):
    image = render_icon(size * 4).resize((size, size), Image.LANCZOS).convert('RGBA')
    mask = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    image.putalpha(mask.resize((size, size), Image.LANCZOS))
    return image


def render_foreground(size):
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    glyph_size = int(size * 0.82)
    glyph = draw_glyph(glyph_size)
    canvas.alpha_composite(glyph, ((size - glyph_size) // 2, (size - glyph_size) // 2))
    return canvas


def render_splash_canvas(width, height):
    min_side = min(width, height)
    base = gradient_canvas(width, height, (6, 9, 7), (11, 18, 13)).convert('RGBA')
    glow = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    radius = min_side * 0.5
    cx = width / 2
    cy = height * 0.42
    ImageDraw.Draw(glow).ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=LIME + (30,))
    glow = glow.filter(ImageFilter.GaussianBlur(min_side * 0.1))
    base = Image.alpha_composite(base, glow)

    glyph_size = int(min_side * 0.3)
    glyph = draw_glyph(glyph_size)
    halo = glyph.filter(ImageFilter.GaussianBlur(glyph_size * 0.06))
    halo.putalpha(halo.getchannel('A').point(lambda value: int(value * 0.5)))
    top = int(cy - glyph_size / 2)
    x = int(width / 2 - glyph_size / 2)
    layer = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    layer.alpha_composite(halo, (x, top))
    layer.alpha_composite(glyph, (x, top))
    base = Image.alpha_composite(base, layer)

    font_size = max(22, int(min_side * 0.085))
    word_top = top + glyph_size + int(min_side * 0.05)
    draw_wordmark(base, width / 2, word_top, font_size)

    if min_side >= 600:
        draw = ImageDraw.Draw(base)
        font = ImageFont.truetype(SEGOE_BOLD, max(10, int(min_side * 0.018)))
        spaced = '  '.join('TU VIAJE, TU FORMA')
        box = draw.textbbox((0, 0), spaced, font=font)
        draw.text(
            ((width - (box[2] - box[0])) / 2, word_top + font_size * 1.15),
            spaced,
            font=font,
            fill=MUTED + (210,),
        )
    return base.convert('RGB')


def save_android_assets():
    res = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'
    if not res.exists():
        return
    densities = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    for density, factor in densities.items():
        folder = res / ('mipmap-' + density)
        folder.mkdir(parents=True, exist_ok=True)
        legacy = int(48 * factor)
        render_rounded_icon(legacy).save(folder / 'ic_launcher.png', 'PNG', optimize=True)
        render_round_icon(legacy).save(folder / 'ic_launcher_round.png', 'PNG', optimize=True)
        foreground = int(108 * factor)
        render_foreground(foreground).save(folder / 'ic_launcher_foreground.png', 'PNG', optimize=True)
    for splash in res.glob('drawable*/splash.png'):
        with Image.open(splash) as current:
            width, height = current.size
        render_splash_canvas(width, height).save(splash, 'PNG', optimize=True)


def main():
    ICONS.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)
    render_icon_file(1024, ASSETS / 'icon.png')
    render_icon_file(512, ICONS / 'icon-512.png')
    render_icon_file(192, ICONS / 'icon-192.png')
    render_icon_file(180, ICONS / 'apple-touch-icon.png')
    render_icon_file(32, PUBLIC / 'favicon-32.png')
    render_splash(2732).save(ASSETS / 'splash.png', 'PNG', optimize=True)
    save_android_assets()


if __name__ == '__main__':
    main()
