"""The start menu as the game draws it, for the Attract menu tab's preview (Simon, 2026-12-14: "The preview doesn't
really look like it does on the table").

The game's own start menu is a scene of the project (Godzilla LE 1.16: 394c4a03, the frame its CHOOSE YOUR MODE OF
PLAY shows): drawn by PAD's scene renderer (layered_test / scene_render, as the Scenes tab draws a scene) with the words
the machine shows at each step put in its own boxes - the entry in the big orange line, the line under it, the hint
and the countdown in the corners - over a still of the clip the game plays behind it. The List style's panel is drawn
by the page over this picture (the runtime draws it over the game's screen).

Found by its words, so any Spike 2 game whose start menu says CHOOSE YOUR MODE OF PLAY is drawn; the clip behind it is
known per game (:data:`BACKDROPS`), else the scene's own stage colour."""

import base64
import io
import os
import threading

#: the start menu's words in the game's scene, each the box the page's words go into
TITLE = "CHOOSE YOUR MODE OF PLAY"
ENTRY = "STANDARD"
SUB = "NORMAL PLAY"
HINT_START = "USE FLIPPERS"
COUNT = "0"

#: the clip the game plays behind its start menu, by the word in the scene's path (checked in the emulator: Godzilla's
#: city at night, 2026-12-14)
BACKDROPS = {"godzilla": ("EndOfBallBonus_BackgroundLoop.mov", 1.0)}

#: the picture's size for the page (the machine's 1360 x 768, halved: small enough to send at each step)
SHOWN = (960, 542)

_lock = threading.Lock()
_found = {}        # project -> (man, frame, scene key) or None
_backs = {}        # project -> PIL image or None
_shots = {}        # (project, words) -> data URL


def _scene(project):
    with _lock:
        if project in _found:
            return _found[project]
    got = None
    try:
        from . import layered_test as LT
        from . import scene_eval as ev
        for key, man in (LT.scene_tree(project) or {}).items():
            objs = man.get("objects") or {}
            if not any(isinstance(o, dict) and o.get("text") == TITLE for o in objs.values()):
                continue
            frames = max(1, int(man["root"].get("frames") or 1))
            for f in range(frames):
                if any(d.get("text") == TITLE for d in ev.draw_list(man, f)):
                    got = (man, f, key)
                    break
            if got:
                break
    except Exception:                                   # noqa: BLE001 - no scene: the page draws its own
        got = None
    with _lock:
        _found[project] = got
    return got


def _backdrop(project, key, size):
    with _lock:
        if project in _backs:
            return _backs[project]
    img = None
    try:
        from PIL import Image
        clip = next((c for word, c in BACKDROPS.items() if word in (key or "").lower()), None)
        path = os.path.join(project, "video", clip[0]) if clip else ""
        if path and os.path.isfile(path):
            import subprocess
            import imageio_ffmpeg
            raw = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-ss", str(clip[1]), "-i", path,
                                  "-frames:v", "1", "-vf", "scale=%d:%d" % size, "-f", "image2pipe", "-vcodec", "png",
                                  "-"], capture_output=True, timeout=30,
                                 creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
            if raw:
                img = Image.open(io.BytesIO(raw)).convert("RGB")
                # the clip's black side bars are not on the machine's screen: the picture inside them fills it
                box = img.point(lambda v: 255 if v > 24 else 0).convert("L").getbbox()
                if box and (box[2] - box[0]) < size[0] - 8:
                    img = img.crop((box[0], 0, box[2], size[1])).resize(size, Image.LANCZOS)
                img = img.convert("RGBA")
    except Exception:                                   # noqa: BLE001 - no still: the stage colour
        img = None
    with _lock:
        _backs[project] = img
    return img


def picture(project, entry="", sub="", hint="", count="", dim=False, title="", help_text=""):
    """The start menu as the game draws it with these words, a JPEG data URL; None when PAD can't draw this game's.
    *dim*: the List style's screen, its own words blank and the picture dimmed behind the panel. *help_text*: Simon
    (2026-12-18) the picked item's help on a smaller line of its own above the hint, as PAD draws it on the machine
    (pad_mode_runtime.c shelp_show: both lines on one, a short bar between)."""
    if not project:
        return None
    words = (entry, sub, hint, count, bool(dim), title, help_text)
    with _lock:
        if (project, words) in _shots:
            return _shots[(project, words)]
    found = _scene(project)
    if not found:
        return None
    man, frame, key = found
    try:
        from PIL import Image, ImageEnhance
        from . import fontrender as fr
        from . import scene_eval as ev
        from . import scene_render as sr
        from . import layered_test as LT
        draws = []
        for d in LT.without_stand_ins(ev.draw_list(man, frame)):
            d = dict(d)
            t = d.get("text")
            if t == TITLE and title:
                d["text"] = title
            elif t == ENTRY:
                d["text"] = "" if dim else entry
            elif t == SUB:
                d["text"] = "" if dim else sub
            elif t and t.startswith(HINT_START):
                d["text"] = "" if dim else hint
            elif t == COUNT:
                d["text"] = count or ""
            if d.get("kind") == "text" and not d.get("text"):
                continue
            draws.append(d)
        stage = man.get("stage") or [1360, 768]
        w, h = int(stage[0]), int(stage[1])
        with _lock:
            fonts = _fonts.get(project)
        if fonts is None:
            fonts = fr.load_fonts(project)
            with _lock:
                _fonts[project] = fonts
        got = sr.render_tree(project, man, frame=frame, draws=draws, split=set(range(len(draws))), fonts=fonts,
                             cache=_cache, inks=_inks)
        layer = got["sel"] if isinstance(got, dict) else got
        back = _backdrop(project, key, (w, h))
        if back is None:
            c = (stage[3] if len(stage) > 3 else None) or [0.1, 0.1, 0.1, 1.0]
            back = Image.new("RGBA", (w, h), tuple(int(255 * v) for v in c[:3]) + (255,))
        out = Image.alpha_composite(back.copy(), layer.convert("RGBA")).convert("RGB")
        if help_text and not dim:
            _help_line(out, help_text, w)
        if dim:
            out = ImageEnhance.Brightness(out).enhance(0.45)
        out = out.resize(SHOWN, Image.LANCZOS)
        buf = io.BytesIO()
        out.save(buf, "JPEG", quality=85)
        url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:                                   # noqa: BLE001 - the page draws its own
        url = None
    with _lock:
        if len(_shots) > 200:
            _shots.clear()
        _shots[(project, words)] = url
    return url


def _help_line(img, text, width):
    """The help line drawn as the runtime draws it: white with a shadow, 30 px at y 476 on the 1360 x 768 stage,
    centred, two lines side by side with a short bar between, shrunk to fit 1160 px."""
    from PIL import ImageDraw, ImageFont
    k = width / 1360.0
    parts = [p for p in str(text).split("\n") if p][:2]
    size = 30
    def font(n):
        for name in ("arialbd.ttf", "DejaVuSans-Bold.ttf"):
            try:
                return ImageFont.truetype(name, max(8, int(n * k)))
            except OSError:
                continue
        return ImageFont.load_default()
    gap = 36 if len(parts) > 1 else 0
    f = font(size)
    widths = [f.getlength(p) for p in parts]
    total = sum(widths) + gap * k
    if total > 1160 * k:
        size = size * 1160 * k / total
        f = font(size)
        widths = [f.getlength(p) for p in parts]
        gap = gap * size / 30
        total = sum(widths) + gap * k
    d = ImageDraw.Draw(img)
    x, y = (width - total) / 2.0, 476 * k
    for n, (p, wd) in enumerate(zip(parts, widths)):
        if n:
            d.rectangle([x - gap * k / 2 - 1, y + size * k * 0.15, x - gap * k / 2 + 2, y + size * k * 0.95], fill=(255, 200, 40))
        d.text((x + 2, y + 2), p, font=f, fill=(0, 0, 0))
        d.text((x, y), p, font=f, fill=(255, 255, 255))
        x += wd + gap * k


_fonts = {}
_cache = {}
_inks = {}
