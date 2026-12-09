"""Launch the simulator build and photograph it on each kind of device.

Usage: screenshots.py <Foldfinch.app> <output directory>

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


def main(app: str, output: str) -> None:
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
    for kind, device in chosen.items():
        if device is None:
            print(f"No {kind} simulator; skipped")
            continue
        udid = device["udid"]
        print(f"{kind}: {device['name']}")
        simctl("boot", udid, check=False)
        simctl("bootstatus", udid, "-b")
        simctl("install", udid, app)
        if kind == "duo":
            print(simctl("io", udid, "enumerate", check=False))
        for appearance in ("light", "dark"):
            simctl("ui", udid, "appearance", appearance)
            simctl("terminate", udid, BUNDLE, check=False)
            simctl("launch", udid, BUNDLE)
            time.sleep(6)
            stem = f"{kind}-{appearance}"
            if kind == "duo":
                # The Duo has two displays; the one that is off photographs black.
                for screen, display in (("outer", "1"), ("inner", "3")):
                    simctl("io", udid, "screenshot", f"--display={display}",
                           str(destination / f"{stem}-{screen}.png"), check=False)
            else:
                simctl("io", udid, "screenshot", str(destination / f"{stem}.png"), check=False)
        simctl("shutdown", udid, check=False)
    if not any(destination.glob("*.png")):
        raise SystemExit("No screenshot was taken")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
