from nortif_api import call

for station in call("GET", "/stations"):
    for device in call("GET", f"/stations/{station['id']}/devices"):
        if device["type"] != "drive":
            continue
        drive = call("GET", f"/devices/{device['id']}")
        names = {r["ch"]: r["name"] for r in drive["config"]["rotators"]}
        state = call("GET", f"/devices/{device['id']}/state")
        if not state["online"]:
            print(station["name"], device["uid"], "offline")
            continue
        for rotator in state["telemetry"]["rotators"]:
            position = rotator["position_deg"]
            shown = "—" if position is None else f"{position:.1f}°"
            print(station["name"], names.get(rotator["ch"]), shown, rotator["state"])
