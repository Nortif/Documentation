import os
import sys

from nortif_api import call

DRIVE = os.environ["NORTIF_DRIVE"]

drive = call("GET", f"/devices/{DRIVE}")
presets = {p["name"]: p["id"] for p in drive["config"]["presets"]}
name = sys.argv[1]
if name not in presets:
    sys.exit(f"{name}? {sorted(presets)}")
command = call("POST", f"/devices/{DRIVE}/commands", {"name": "goto_preset", "args": {"preset": presets[name]}})
print(command["id"], command["status"])
