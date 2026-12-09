"""One-off: builds the web fonts of the site from the Google Fonts originals.

The page loads its own fonts (nothing is requested from another server), so each
face is cut down to the letters a Latin or Turkish text needs. Kerning and the
other layout features are kept, the fonts are real text on the page.

    npm pack @expo-google-fonts/barlow-condensed @expo-google-fonts/dm-mono @expo-google-fonts/caveat
    (unpack each), pip install fonttools brotli
    python3 tools/build-fonts.py <dir with the unpacked packages> fonts
"""
import glob, os, sys
from fontTools import subset

src, out = sys.argv[1], sys.argv[2]
# Basic Latin, Latin-1, the Turkish letters, dashes, curly quotes, bullet, ellipsis.
UNICODES = ("U+0020-007E,U+00A0-00FF,U+011E,U+011F,U+0130,U+0131,U+015E,U+015F,"
            "U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026")
FACES = {
    "barlow-condensed-500": "BarlowCondensed_500Medium.ttf",
    "barlow-condensed-600": "BarlowCondensed_600SemiBold.ttf",
    "barlow-condensed-700": "BarlowCondensed_700Bold.ttf",
    "dm-mono-400": "DMMono_400Regular.ttf",
    "dm-mono-500": "DMMono_500Medium.ttf",
    "caveat-700": "Caveat_700Bold.ttf",
}

for key, name in FACES.items():
    path = glob.glob(os.path.join(src, "**", name), recursive=True)[0]
    options = subset.Options()
    options.flavor = "woff2"
    options.hinting = False
    font = subset.load_font(path, options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(UNICODES))
    subsetter.subset(font)
    target = os.path.join(out, key + ".woff2")
    subset.save_font(font, target, options)
    print(key, os.path.getsize(target), "bytes,", len(font.getBestCmap()), "letters,",
          "kerning" if "GPOS" in font else "no kerning")
