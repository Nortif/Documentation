import os
import sys

from nortif_api import call

DRIVE = os.environ["NORTIF_DRIVE"]

drive = call("GET", f"/devices/{DRIVE}")
presets = {p["name"]: p for p in drive["config"]["presets"]}
name = sys.argv[1]
if name not in presets:
    sys.exit(f"{name}? {sorted(presets)}")
preset = presets[name]
follow = preset.get("follow")
if follow:
    # A preset that follows a satellite ("s" and its NORAD number) or a celestial body ("c_moon"):
    # Nortif Control tracks it, pass after pass, until it is stopped.
    if follow["id"].startswith("c_"):
        body = {"body": follow["id"][2:], "az_ch": follow["az_ch"]}
    else:
        body = {"norad_id": int(follow["id"][1:]), "az_ch": follow["az_ch"]}
    if follow.get("el_ch"):
        body["el_ch"] = follow["el_ch"]
    tracking = call("POST", f"/devices/{DRIVE}/tracking", body)
    print("tracking", tracking["name"], "- pass rises", tracking["rise"], "at", tracking["rise_az"])
else:
    command = call("POST", f"/devices/{DRIVE}/commands", {"name": "goto_preset", "args": {"preset": preset["id"]}})
    print(command["id"], command["status"])
