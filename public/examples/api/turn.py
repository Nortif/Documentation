import os
import sys
import time

from nortif_api import call

DRIVE = os.environ["NORTIF_DRIVE"]


def turn(ch, deg, timeout_s=180):
    command = call("POST", f"/devices/{DRIVE}/commands", {"name": "rotate", "args": {"ch": ch, "deg": deg}})
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        time.sleep(1)
        command = call("GET", f"/devices/{DRIVE}/commands/{command['id']}")
        if command["status"] not in ("sent", "accepted"):
            return command
    call("POST", f"/devices/{DRIVE}/commands", {"name": "stop", "args": {"ch": ch}})
    raise TimeoutError("the rotator did not arrive in time")


ch, deg = int(sys.argv[1]), float(sys.argv[2])
result = turn(ch, deg)
print(result["status"], result["code"] or "")
state = call("GET", f"/devices/{DRIVE}/state")
for rotator in state["telemetry"]["rotators"]:
    if rotator["ch"] == ch:
        print(rotator["position_deg"])
