"""Launch the simulator build and photograph its screens, on the Duo in each of its poses.

Usage: screenshots.py <Foldfinch.app> <output directory> [duo] [phone] [tablet] [--only=<start of a name>]

With no kind named, only the Duo is photographed: booting a simulator for the first time takes minutes.
With `--only`, just the scenes whose name starts that way are photographed, each in every pose: a quick look
at a few screens while they are being built, and not a set the showcase can be made from.

The pictures are how a build is checked without a device in hand: they show how each screen sits on each
display. The app opens a named screen when it is launched with `-scene`, and shows what an action says
and shows when it is launched with `-action`; see products/ios/README.md.

The showcase pictures and the App Store images are made from these photographs. Whatever
products/ios/showcase/shots.json and products/ios/store/images.json ask for that is not photographed anyway is
photographed too: on the Duo in the pose asked for, and on a phone or tablet when that kind is photographed.
`photographs.json` in the output directory says which file shows which scene, in which pose and appearance.
Nothing here reaches a network.
"""

import json
from pathlib import Path
import platform
import struct
import subprocess
import sys
import time
import zlib

BUNDLE = "com.wolfsblvt.foldfinch"
SHOTS = Path(__file__).resolve().parent.parent / "showcase" / "shots.json"
STORE = Path(__file__).resolve().parent.parent / "store" / "images.json"
NOTION, NETFLIX, PETIT, MCDONALDS, UNLISTED = 1232780281, 363590051, 6776621908, 922103212, 1441312370

# Each scene: its name, what the app is asked to open, and the system appearance it is photographed in.
SCENES = [
    ("lookup", "tab=lookup", "light"),
    ("answer", "detail=1", "light"),
    ("report", "detail=1&report=tried", "light"),
    ("library", "tab=library", "light"),
    # The Library's other half, the library with nothing in it, and adding apps from screenshots: the steps,
    # asking the App Store, the same after leaving the app and coming back, what was found while it still
    # asks, what was found, and what was added. These show the made-up pictures as written, and a long
    # list's made-up counts while it asks.
    ("library-seen", "tab=library&part=seen", "light"),
    ("library-empty", "tab=library&have=none", "light"),
    ("screenshots-steps", "shots=steps", "light"),
    ("screenshots-asking", "shots=asking", "light"),
    ("screenshots-back", "shots=back", "light"),
    ("screenshots-live", "shots=live", "light"),
    ("screenshots-found", "shots=review", "light"),
    ("screenshots-added", "shots=done", "light"),
    # Here the app draws the made-up screens as pictures and reads them with the system's text recognition,
    # as it reads a person's screenshots. What this shows is what the reading found.
    ("screenshots-read", "shots=read", "light"),
    ("communities", "tab=communities", "light"),
    ("settings", "tab=settings", "light"),
    ("setup", "tab=settings&guide=share", "light"),
    ("setup-safari", "tab=settings&guide=safari", "light"),
    ("setup-siri", "tab=settings&guide=siri", "light"),
    ("seen-add", "detail=1&seen=add", "light"),
    # "Your report" over the kept observation: what one source would get, as text and as JSON.
    ("your-report", "detail=1&myreport=worksonduo", "light"),
    ("your-report-json", "detail=1&myreport=isitduoready&as=json", "light"),
    ("source", "tab=communities&source=worksonduo", "light"),
    ("source-owners", "tab=communities&source=isitduoready", "light"),
    # What a tester copies and sends when something is off.
    ("diagnostics", "tab=settings&diag=1", "light"),
    # A scene that starts with "@" is an action: the app shows what Siri or Shortcuts would be answered.
    ("action-check", "@app=netflix", "light"),
    ("action-report", "@app=petit&saw=bars&note=Only_when_turned_sideways", "light"),
    ("action-report-kept", "@app=petit&saw=bars&note=Only_when_turned_sideways&then=1", "light"),
    ("action-unlisted", "@app=1441312370", "light"),
    ("action-choose", "@app=do", "light"),
    ("action-report-unlisted", "@app=1441312370&saw=made&then=1", "light"),
    ("action-named", "@named=1", "light"),
    ("action-report-said", "@app=petit&said=it_only_shows_in_the_middle_with_black_borders_left_and_right&then=1", "light"),
    ("action-report-said-none", "@app=petit&said=works_great_but_the_keyboard_sits_over_half_of_it&saw=cutoff&then=1", "light"),
    ("seen-pick", "tab=library&pick=petit", "light"),
    ("seen-pick-unlisted", "tab=library&pick=been", "light"),
    ("settings-version", "tab=settings&end=1", "light"),
    ("first-use", "scenario=first", "light"),
    ("safari", f"surface=safari&open=1&app={NOTION}", "light"),
    ("share", f"surface=share&app={NETFLIX}", "light"),
    ("share-report", f"surface=share&app={NETFLIX}&report=tried", "light"),
    ("share-other", "surface=share&shared=other", "light"),
    # Stand-in icons, drawn by the page. No real icon is fetched for a photograph.
    ("icons", f"detail=1&icons=1&app={NETFLIX}", "light"),
    ("lookup-dark", "tab=lookup", "dark"),
    # The look by night, and the screen where the icon and the colour code are chosen.
    ("answer-dark", "detail=1", "dark"),
    ("appearance", "tab=settings&guide=look", "light"),
    ("library-dark", "tab=library", "dark"),
    # Privacy in full, behind the one line About gives it, and Communities by night with each source's address.
    ("privacy", "tab=settings&guide=privacy", "light"),
    ("communities-dark", "tab=communities", "dark"),
    ("disagree-dark", f"detail=1&app={NOTION}", "dark"),
    # The same screens as system views, while they are rebuilt beside the page: `native=1` asks for them.
    # Each names its app, so it shows the app the page's scene of the same name shows.
    ("native-lookup", "native=1&tab=lookup", "light"),
    ("native-answer", f"native=1&detail=1&app={PETIT}", "light"),
    ("native-report", f"native=1&detail=1&app={PETIT}&report=tried", "light"),
    ("native-legend", "native=1&legend=1", "light"),
    ("native-search", "native=1&q=net", "light"),
    ("native-tested", f"native=1&detail=1&app={MCDONALDS}", "light"),
    ("native-unlisted", f"native=1&detail=1&app={UNLISTED}", "light"),
    ("native-lookup-dark", "native=1&tab=lookup", "dark"),
    ("native-answer-dark", f"native=1&detail=1&app={PETIT}", "dark"),
    ("native-disagree-dark", f"native=1&detail=1&app={NOTION}", "dark"),
    ("native-communities", "native=1&tab=communities", "light"),
    ("native-source", "native=1&tab=communities&source=worksonduo", "light"),
    ("native-source-owners", "native=1&tab=communities&source=isitduoready", "light"),
    ("native-settings", "native=1&tab=settings", "light"),
    ("native-privacy", "native=1&tab=settings&guide=privacy", "light"),
    ("native-diagnostics", "native=1&tab=settings&diag=1", "light"),
    ("native-settings-version", "native=1&tab=settings&end=1", "light"),
    ("native-setup", "native=1&tab=settings&guide=share", "light"),
    ("native-setup-safari", "native=1&tab=settings&guide=safari", "light"),
    ("native-setup-siri", "native=1&tab=settings&guide=siri", "light"),
    ("native-appearance", "native=1&tab=settings&guide=look", "light"),
    ("native-settings-dark", "native=1&tab=settings&end=1", "dark"),
    ("native-communities-dark", "native=1&tab=communities", "dark"),
    ("native-library", "native=1&tab=library", "light"),
    ("native-library-seen", "native=1&tab=library&part=seen", "light"),
    ("native-library-empty", "native=1&tab=library&have=none", "light"),
    ("native-library-dark", "native=1&tab=library", "dark"),
    ("native-seen-add", f"native=1&detail=1&app={PETIT}&seen=add", "light"),
    ("native-your-report", f"native=1&detail=1&app={PETIT}&myreport=worksonduo", "light"),
    ("native-your-report-json", f"native=1&detail=1&app={PETIT}&myreport=isitduoready&as=json", "light"),
    ("native-seen-pick", "native=1&tab=library&pick=petit", "light"),
    # Adding apps from screenshots, natively, at each stage the page's photographs show. The last one draws the
    # made-up screens and reads them with the system's text recognition, as a person's pictures are read.
    ("native-screenshots-steps", "native=1&shots=steps", "light"),
    ("native-screenshots-asking", "native=1&shots=asking", "light"),
    ("native-screenshots-back", "native=1&shots=back", "light"),
    ("native-screenshots-live", "native=1&shots=live", "light"),
    ("native-screenshots-found", "native=1&shots=review", "light"),
    ("native-screenshots-added", "native=1&shots=done", "light"),
    ("native-screenshots-read", "native=1&shots=read", "light"),
    ("native-first-use", "native=1&scenario=first", "light"),
    # Larger text, one of the system's accessibility sizes: names and words wrap rather than being cut off.
    ("native-lookup-larger", "native=1&tab=lookup", "light-larger"),
    ("native-answer-larger", f"native=1&detail=1&app={PETIT}", "light-larger"),
]
# A build shows the native screens. The page's scenes ask for the page with `native=0`, so each run still sets
# the two side by side, under the same names, until the page leaves the app. Actions are not screens.
SCENES = [(name, scene if name.startswith("native-") or scene.startswith("@") else f"native=0&{scene}", appearance)
          for name, scene, appearance in SCENES]
# Enough to judge the layout in a pose, or on another device, without repeating every screen.
BRIEF = ("lookup", "answer", "settings", "disagree-dark", "native-lookup", "native-answer", "native-disagree-dark", "native-communities", "native-settings", "native-library")
# Photographed unfolded as well: the Library beside an answer, and what the reading found beside the Library.
UNFOLDED_TOO = ("library", "screenshots-read", "native-library", "native-screenshots-read")
# Scenes that are not drawn at once, and how many seconds longer each is given: reading pictures takes a while.
SLOW = {"screenshots-read": 20, "native-screenshots-read": 20}

# The Duo's poses: the hinge angle and how the device is held. Unfolded and held as it opens, the inner
# display is wider than tall; "upright" is that display turned to be taller than wide.
POSES = [
    ("folded", 0, "portrait"),
    ("folded-turned", 0, "landscape-left"),
    ("open", 180, "portrait"),
    ("open-upright", 180, "landscape-left"),
]
# A photograph of a display that is switched off is one flat colour and compresses to almost nothing.
LIVE_BYTES = 40_000
# How often a photograph is taken again, two seconds later, while it still differs from the one before.
SETTLE_TRIES = 3
# Which display showed the app while folded and while open, and how long its longer side is in pixels.
found: dict[bool, tuple[str, int]] = {}
# One entry per photograph taken: its file, the kind of device, the pose, the scene and the appearance.
taken_photographs: list[dict] = []


def showcase_requests(shots: list[dict]) -> list[tuple]:
    """What products/ios/showcase/shots.json asks for: a name, the scene, its appearance and the Duo pose."""
    return [(f"showcase-{shot['id']}" + (f"-{index + 1}" if len(shot["photographs"]) > 1 else ""),
             photograph["scene"], photograph.get("appearance", "light"), photograph.get("pose", "folded"))
            for shot in shots for index, photograph in enumerate(shot["photographs"])]


def store_requests(images: list[dict]) -> list[tuple]:
    """What products/ios/store/images.json asks for. A Duo photograph is wanted in its pose, a phone or tablet
    photograph on that kind of device."""
    requests = []
    for image in images:
        for kind, photographs in image["sets"].items():
            for index, photograph in enumerate(photographs):
                where = photograph.get("pose", "folded") if kind == "duo" else kind
                requests.append((f"store-{image['id']}-{kind}-{index + 1}", photograph["scene"],
                                 photograph.get("appearance", "light"), where))
    return requests


def wants(requests: list[tuple], scenes: list[tuple]) -> tuple[list[tuple], dict[str, set[str]]]:
    """What the pictures need beyond the scenes above: the scenes to add, and per pose or device the scenes wanted.

    A photograph asked for is the same as one taken anyway when the scene and the appearance are the same. A
    picture shows what a build shows, the native screens, so `native=1` is the same as leaving it out.
    Each added scene costs the run about twenty seconds in every pose or on every device that wants it.
    """
    names = {(scene.removeprefix("native=1&"), appearance): name for name, scene, appearance in scenes}
    added: list[tuple] = []
    wanted_in: dict[str, set[str]] = {}
    for name, scene, appearance, where in requests:
        key = (scene.removeprefix("native=1&"), appearance)
        if key not in names:
            names[key] = name
            added.append((name, *key))
        wanted_in.setdefault(where, set()).add(names[key])
    return added, wanted_in


def run(*command: str) -> subprocess.CompletedProcess:
    return subprocess.run(command, capture_output=True, text=True)


def simctl(*args: str, check: bool = True) -> str:
    return subprocess.run(["xcrun", "simctl", *args], check=check, capture_output=True, text=True).stdout


def pick(devices: list, *preferences: str) -> dict | None:
    for wanted in preferences:
        for device in devices:
            if wanted in device["name"]:
                return device
    return None


def build_hinge(into: Path) -> Path | None:
    """Compiles the helper that moves the simulator's hinge. Without it only the folded pose is photographed."""
    binary = into / "hinge"
    built = run("xcrun", "-sdk", "iphonesimulator", "clang", "-arch", platform.machine(),
                "-mios-simulator-version-min=17.0", "-O2", "-o", str(binary), str(Path(__file__).with_name("hinge.c")),
                "-framework", "IOKit", "-framework", "CoreFoundation")
    if built.returncode:
        print("hinge helper did not build:", built.stderr, sep="\n", flush=True)
        return None
    run("codesign", "-f", "-s", "-", str(binary))
    return binary


def long_side(png: Path) -> int:
    """The longer side of a PNG in pixels, or 0 where there is no photograph of a lit display."""
    if not png.exists() or png.stat().st_size < LIVE_BYTES:
        return 0
    with png.open("rb") as file:
        width, height = struct.unpack(">II", file.read(24)[16:24])
    return max(width, height)


def photograph_duo(udid: str, target: Path, unfolded: bool) -> bool:
    """Photographs the Duo display that is in use: the larger one when unfolded, the smaller one when folded.

    simctl numbers the two displays, and the numbers differ between Xcode builds, so the first photograph in
    a pose tries each number and the later ones reuse the one that worked.
    """
    if unfolded in found:
        display, expected = found[unfolded]
        simctl("io", udid, "screenshot", f"--display={display}", str(target), check=False)
        if long_side(target) == expected:
            return True
    lit: dict[str, int] = {}
    for display in ("0", "1", "2", "3", "4"):
        attempt = target.with_suffix(f".{display}.png")
        simctl("io", udid, "screenshot", f"--display={display}", str(attempt), check=False)
        if long_side(attempt):
            lit[display] = long_side(attempt)
    target.unlink(missing_ok=True)
    chosen = (max if unfolded else min)(lit, key=lit.__getitem__, default=None)
    for display in lit:
        attempt = target.with_suffix(f".{display}.png")
        if display == chosen:
            attempt.rename(target)
        else:
            attempt.unlink()
    for leftover in target.parent.glob(f"{target.stem}.*.png"):
        leftover.unlink()
    if chosen is None:
        return False
    # Unfolding that did not happen leaves only the small display lit; that is not a photograph of this pose.
    if unfolded and False in found and lit[chosen] <= found[False][1]:
        target.unlink()
        return False
    found[unfolded] = (chosen, lit[chosen])
    print(f"display {chosen}, longer side {lit[chosen]} px", flush=True)
    return True


def drawn_pixels(png: Path) -> bytes | None:
    """What a photograph shows, apart from how its file happens to be written: its image data, unpacked."""
    try:
        data, at, packed = png.read_bytes(), 8, []
        while at + 12 <= len(data):
            length = struct.unpack(">I", data[at:at + 4])[0]
            if data[at + 4:at + 8] == b"IDAT":
                packed.append(data[at + 8:at + 8 + length])
            at += 12 + length
        return zlib.decompress(b"".join(packed))
    except (OSError, struct.error, zlib.error):
        return None


def settled(take, target: Path) -> bool:
    """Photographs until two photographs two seconds apart show the same, and keeps the last.

    A fixed wait is not always enough: a busy runner has been photographed while the page was still laying
    itself out, and while the simulator was still redrawing after a change of appearance. After
    SETTLE_TRIES the last photograph is kept as it is, so a screen that never stops moving costs a bounded time.
    """
    taken = take()
    for _ in range(SETTLE_TRIES):
        if not taken:
            return False
        before = drawn_pixels(target)
        time.sleep(2)
        taken = take()
        if taken and before is not None and drawn_pixels(target) == before:
            return True
    if taken:
        print(f"{target.name}: still changing when it was photographed", flush=True)
    return taken


def photograph_scenes(udid: str, destination: Path, prefix: str, scenes: list[tuple], names: set | None,
                      unfolded: bool | None) -> None:
    appearance = None
    for name, scene, wanted in scenes:
        if names is not None and name not in names:
            continue
        if wanted != appearance:
            look, _, text = wanted.partition("-")
            simctl("ui", udid, "appearance", look)
            # Every other scene is at the system's default text size.
            simctl("ui", udid, "content_size", "accessibility-large" if text == "larger" else "large", check=False)
            # The simulator redraws everything when its appearance changes, and an app launched meanwhile
            # can take longer to draw than the wait below allows.
            time.sleep(12)
            appearance = wanted
        simctl("terminate", udid, BUNDLE, check=False)
        # Every launch names a scene or an action. A launch without one would fetch the communities' real files.
        simctl("launch", udid, BUNDLE, *(("-action", scene[1:]) if scene.startswith("@") else ("-scene", scene)))
        # A photograph taken before the page has drawn shows only the launch colour.
        time.sleep(6 + SLOW.get(name, 0))
        target = destination / f"{prefix}-{name}.png"

        def take() -> bool:
            if unfolded is not None:
                return photograph_duo(udid, target, unfolded)
            target.unlink(missing_ok=True)
            simctl("io", udid, "screenshot", str(target), check=False)
            return target.exists()

        taken = settled(take, target)
        print(target.name if taken else f"{target.name}: not taken", flush=True)
        if taken:
            kind, _, pose = prefix.partition("-")
            taken_photographs.append({"file": target.name, "kind": kind, "pose": pose or None,
                                      "scene": scene, "appearance": wanted})
    # Written after every pose, so a run that is stopped for time still says what it photographed.
    (destination / "photographs.json").write_text(json.dumps(taken_photographs, indent=1) + "\n", encoding="utf-8")


def main(app: str, output: str, kinds: list[str]) -> None:
    only = next((kind.partition("=")[2] for kind in kinds if kind.startswith("--only=")), "")
    kinds = [kind for kind in kinds if not kind.startswith("--")]
    listed = json.loads(simctl("list", "devices", "available", "--json"))["devices"]
    runtimes = sorted((name for name in listed if "iOS" in name and listed[name]), reverse=True)
    if not runtimes:
        raise SystemExit("No iOS simulator is available on this runner")
    # A device family can ship in a runtime of its own, so each kind comes from the newest runtime that has it.
    devices = [device for runtime in runtimes for device in listed[runtime]]
    print("simulators:", ", ".join(sorted({device["name"] for device in devices})))
    chosen = {"duo": pick(devices, "iPhone Duo"),
              "phone": pick(devices, "Pro Max", "iPhone 1"),
              "tablet": pick(devices, "iPad Pro 13", "iPad Pro", "iPad")}
    destination = Path(output)
    destination.mkdir(parents=True, exist_ok=True)
    requests = showcase_requests(json.loads(SHOTS.read_text(encoding="utf-8"))["shots"])
    requests += store_requests(json.loads(STORE.read_text(encoding="utf-8"))["images"])
    added, wanted_in = wants(requests, SCENES)
    # All light scenes, then those with larger text, then all dark ones, each in the order written: the simulator
    # redraws everything when its appearance changes and photographs taken soon after have come out black, so it
    # changes as few times as it can in a pose.
    scenes = sorted(SCENES + added, key=lambda scene: {"light": 0, "light-larger": 1}.get(scene[2], 2))
    if only:
        scenes = [scene for scene in scenes if scene[0].startswith(only)]
        print(f"only: {len(scenes)} scenes whose name starts with {only!r}, in every pose", flush=True)
    print(f"showcase and App Store: {len(added)} more to photograph:", ", ".join(name for name, _, _ in added) or "none", flush=True)
    for kind in kinds or ["duo"]:
        device = chosen[kind]
        if device is None:
            print(f"No {kind} simulator; skipped")
            continue
        udid = device["udid"]
        print(f"{kind}: {device['name']}", flush=True)
        simctl("boot", udid, check=False)
        simctl("bootstatus", udid, "-b")
        print("booted", flush=True)
        simctl("install", udid, app)
        # The first launch after a boot is much slower than the ones that follow.
        simctl("launch", udid, BUNDLE, "-scene", "tab=lookup")
        time.sleep(12)
        if kind != "duo":
            names = None if only else set(BRIEF) | wanted_in.get(kind, set())
            photograph_scenes(udid, destination, kind, scenes, names, None)
            simctl("shutdown", udid, check=False)
            continue
        hinge = build_hinge(destination.parent)
        angle = 0
        for pose, wanted_angle, held in POSES if hinge else POSES[:1]:
            if hinge:
                simctl("spawn", udid, str(hinge), "orient", held, check=False)
                if wanted_angle != angle:
                    simctl("spawn", udid, str(hinge), "angle", str(angle), str(wanted_angle), check=False)
                    angle = wanted_angle
                # The displays take a few seconds to follow the hinge.
                time.sleep(8)
            print(f"pose: {pose}", flush=True)
            names = None if only or pose == "folded" else set(BRIEF) | set(UNFOLDED_TOO if pose == "open" else ()) | wanted_in.get(pose, set())
            photograph_scenes(udid, destination, f"duo-{pose}", scenes, names, wanted_angle > 0)
        simctl("shutdown", udid, check=False)
    if not any(destination.glob("*.png")):
        raise SystemExit("No screenshot was taken")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
