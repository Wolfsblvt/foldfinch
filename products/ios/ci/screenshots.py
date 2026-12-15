"""Launch the simulator build and photograph its screens, on the Duo in each of its poses.

Usage: screenshots.py <Foldfinch.app> <output directory> [duo] [phone] [tablet]

With no kind named, only the Duo is photographed: booting a simulator for the first time takes minutes.

The pictures are how a build is checked without a device in hand: they show how each screen sits on each
display. The app opens a named screen when it is launched with `-scene`, and shows what an action says
and shows when it is launched with `-action`; see products/ios/README.md.
Nothing here reaches a network.
"""

import json
from pathlib import Path
import platform
import struct
import subprocess
import sys
import time

BUNDLE = "com.wolfsblvt.foldfinch"
NOTION, NETFLIX = 1232780281, 363590051

# Each scene: its name, what the app is asked to open, and the system appearance it is photographed in.
SCENES = [
    ("lookup", "tab=lookup", "light"),
    ("answer", "detail=1", "light"),
    ("report", "detail=1&report=tried", "light"),
    ("shortlist", "tab=shortlist", "light"),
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
    ("seen-pick", "tab=shortlist&pick=petit", "light"),
    ("seen-pick-unlisted", "tab=shortlist&pick=been", "light"),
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
    ("shortlist-dark", "tab=shortlist", "dark"),
    ("disagree-dark", f"detail=1&app={NOTION}", "dark"),
]
# Enough to judge the layout in a pose, or on another device, without repeating every screen.
BRIEF = ("lookup", "answer", "settings", "disagree-dark")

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
# Which display showed the app while folded and while open, and how long its longer side is in pixels.
found: dict[bool, tuple[str, int]] = {}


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


def photograph_scenes(udid: str, destination: Path, prefix: str, names: tuple | None, unfolded: bool | None) -> None:
    appearance = None
    for name, scene, wanted in SCENES:
        if names and name not in names:
            continue
        if wanted != appearance:
            simctl("ui", udid, "appearance", wanted)
            # The simulator redraws everything when its appearance changes, and an app launched meanwhile
            # can take longer to draw than the wait below allows.
            time.sleep(12)
            appearance = wanted
        simctl("terminate", udid, BUNDLE, check=False)
        # Every launch names a scene or an action. A launch without one would fetch the communities' real files.
        simctl("launch", udid, BUNDLE, *(("-action", scene[1:]) if scene.startswith("@") else ("-scene", scene)))
        # A photograph taken before the page has drawn shows only the launch colour.
        time.sleep(7)
        target = destination / f"{prefix}-{name}.png"
        if unfolded is None:
            simctl("io", udid, "screenshot", str(target), check=False)
            taken = target.exists()
        else:
            taken = photograph_duo(udid, target, unfolded)
        print(target.name if taken else f"{target.name}: not taken", flush=True)


def main(app: str, output: str, kinds: list[str]) -> None:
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
            photograph_scenes(udid, destination, kind, BRIEF, None)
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
            photograph_scenes(udid, destination, f"duo-{pose}", None if pose == "folded" else BRIEF, wanted_angle > 0)
        simctl("shutdown", udid, check=False)
    if not any(destination.glob("*.png")):
        raise SystemExit("No screenshot was taken")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
