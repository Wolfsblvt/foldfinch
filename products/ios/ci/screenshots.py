"""Launch the simulator build and photograph it on each kind of device.

Usage: screenshots.py <Foldfinch.app> <output directory> [duo] [phone] [tablet]

With no kind named, only the Duo is photographed: booting a simulator for the first time takes minutes.

The pictures are how a build is checked without a device in hand: they show whether the bundled page
ran, and how it sits on each display. Nothing here reaches a network.
"""

import json
from pathlib import Path
import subprocess
import sys
import time

BUNDLE = "com.wolfsblvt.foldfinch"


def simctl(*args: str, check: bool = True) -> str:
    return subprocess.run(["xcrun", "simctl", *args], check=check, capture_output=True, text=True).stdout


def pick(devices: list, *preferences: str) -> dict | None:
    for wanted in preferences:
        for device in devices:
            if wanted in device["name"]:
                return device
    return None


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
        print(f"{kind}: {device['name']}")
        simctl("boot", udid, check=False)
        simctl("bootstatus", udid, "-b")
        print("booted")
        simctl("install", udid, app)
        if kind == "duo":
            print(simctl("io", udid, "enumerate", check=False))
            # How to unfold the simulator from here is not yet known; the tool's own usage text is the source.
            for topic in (["help"], ["ui"], ["io"]):
                told = subprocess.run(["xcrun", "simctl", *topic], capture_output=True, text=True)
                print(f"--- simctl {topic[0]}", told.stdout, told.stderr, sep="\n")
        for appearance in ("light", "dark"):
            simctl("ui", udid, "appearance", appearance)
            simctl("terminate", udid, BUNDLE, check=False)
            simctl("launch", udid, BUNDLE)
            # A photograph taken before the page has drawn shows only the launch colour.
            time.sleep(12)
            stem = f"{kind}-{appearance}"
            print(stem)
            if kind == "duo":
                # The Duo has two displays; the one that is off photographs black.
                for screen, display in (("outer", "1"), ("inner", "3")):
                    simctl("io", udid, "screenshot", f"--display={display}",
                           str(destination / f"{stem}-{screen}.png"), check=False)
            else:
                simctl("io", udid, "screenshot", str(destination / f"{stem}.png"), check=False)
        if kind == "duo":
            # simctl has no command to unfold the device. Turning the outer display off is the one
            # documented lever that might move the app to the inner one; if it does not, this stays black.
            off = subprocess.run(["xcrun", "simctl", "io", udid, "screenConfig", "--display=1", "power", "off"],
                                 capture_output=True, text=True)
            print("outer display off:", off.returncode, off.stdout, off.stderr)
            simctl("terminate", udid, BUNDLE, check=False)
            simctl("launch", udid, BUNDLE, check=False)
            time.sleep(12)
            print("duo-unfold-attempt")
            simctl("io", udid, "screenshot", "--display=3", str(destination / "duo-unfold-attempt.png"), check=False)
        simctl("shutdown", udid, check=False)
    if not any(destination.glob("*.png")):
        raise SystemExit("No screenshot was taken")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
