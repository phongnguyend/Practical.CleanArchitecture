"""Publish selected simulator captures only. Never copy the Maestro debug directory."""
import os
import re
import shutil
import subprocess
from html import escape
from pathlib import Path

ROOT = Path(__file__).parent
PLATFORM = os.environ.get("MOBILE_PLATFORM", "ios")
APPS = {"kotlin": "Kotlin", "flutter": "Flutter", "reactnative": "React Native", "maui": ".NET MAUI", "swift": "Swift", "capacitor": "Capacitor"}
DIAGNOSTIC_CAPTURES = ("01-overview", "02-authentication")
AUTH_CAPTURES = ("01-browser-prompt", "01-prompt-closed", "02-login-form", "02-username", "03-filled-login")


def captures(temp, mode):
    features = {path.stem for path in (ROOT / "features").glob("*.yaml")}
    if mode in ("all", "failures"):
        for image in sorted((temp / f"{PLATFORM}-screens/failures").glob("*.png")):
            if image.stem in features or image.stem in {"startup", "startup-retry", "suite-end"}:
                yield "failures", image.stem, image
        auth = temp / f"{PLATFORM}-screens/authentication"
        if mode == "all" or (auth / "failed").is_file():
            for name in ("00-before-credentials", *AUTH_CAPTURES):
                image = auth / (name + ".png")
                if image.is_file():
                    yield "authentication", name, image
    if mode == "all":
        startup = temp / f"{PLATFORM}-screens/startup/sign-in.png"
        if startup.is_file():
            yield "startup", "sign-in", startup
        for feature in sorted(features):
            for image in sorted((temp / "maestro-output").rglob(f"{feature}/takeScreenshot/review-*.png")):
                name = image.stem[len("review-"):].lower().replace(" ", "-")
                if feature == "diagnostics" and name not in DIAGNOSTIC_CAPTURES:
                    continue
                if re.fullmatch(r"[a-z0-9-]+", name):
                    yield feature, name, image


def title(slug):
    return re.sub(r"(^|-)\d+-", " ", slug).replace("-", " ").strip().title().replace("Sms", "SMS")


def build(temp, mode, app):
    gallery = temp / f"{PLATFORM}-gallery"
    groups = {}
    for group, name, image in captures(temp, mode):
        if image.is_symlink() or not image.stat().st_size:
            continue
        path = gallery / group / (name + ".png")
        path.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(image, path)
        thumb = gallery / "thumbnails" / group / (name + ".jpg")
        thumb.parent.mkdir(exist_ok=True, parents=True)
        if PLATFORM == "android":
            from PIL import Image
            with Image.open(path) as original:
                original.thumbnail((660, 660))
                original.convert("RGB").save(thumb)
        else:
            subprocess.run(["sips", "-Z", "660", "-s", "format", "jpeg", str(path),
                            "--out", str(thumb)], check=True, stdout=subprocess.DEVNULL)
        groups.setdefault(group, []).append(
            f'<a class="card" href="{path.relative_to(gallery).as_posix()}" '
            f'data-label="{title(group)} / {title(name)}">'
            f'<img loading="lazy" src="{thumb.relative_to(gallery).as_posix()}" alt="">'
            f'<span>{title(name)}</span></a>')
    if not groups:
        return 0
    sections = []
    nav = []
    for group, cards in groups.items():
        nav.append(f'<a href="#{group}">{title(group)} <small>{len(cards)}</small></a>')
        sections.append(f'<section id="{group}"><h2>{title(group)}</h2>'
                        f'<div class="grid">{"".join(cards)}</div></section>')
    count = sum(map(len, groups.values()))
    template = (ROOT / "gallery.html").read_text(encoding="utf-8")
    html = (template.replace("{{app}}", escape(APPS[app])).replace("{{count}}", str(count))
            .replace("{{nav}}", "".join(nav)).replace("{{sections}}", "".join(sections)))
    if PLATFORM == "android":
        html = html.replace("iOS", "Android")
    (gallery / "index.html").write_text(html, encoding="utf-8")
    return count


if __name__ == "__main__":
    total = build(Path(os.environ["RUNNER_TEMP"]), os.environ["SCREENSHOT_MODE"], os.environ["APP"])
    if total:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print("ready=true", file=output)
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print(f"Download **{os.environ['APP']}-{PLATFORM}-screenshots**, extract it and open "
                  f"`index.html` to review {total} screenshots.", file=summary)
