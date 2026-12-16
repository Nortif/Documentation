import json
import os
import urllib.request

from nortif_api import API, TOKEN

STATION = os.environ["NORTIF_STATION"]


def events(station_id):
    request = urllib.request.Request(f"{API}/v1/stations/{station_id}/live")
    request.add_header("Authorization", "Bearer " + TOKEN)
    request.add_header("Accept", "text/event-stream")
    with urllib.request.urlopen(request, timeout=60) as stream:
        kind, data = None, []
        for raw in stream:
            line = raw.decode().rstrip("\r\n")
            if line.startswith("event:"):
                kind = line[6:].strip()
            elif line.startswith("data:"):
                data.append(line[5:].strip())
            elif line == "" and data:
                yield kind, json.loads("\n".join(data))
                kind, data = None, []


for kind, data in events(STATION):
    if kind == "state":
        for rotator in data["state"]["rotators"]:
            print(data["device_id"][-4:], rotator["ch"], rotator["state"], rotator["position_deg"])
    elif kind == "command":
        print(data["command"]["name"], data["command"]["status"], data["command"]["code"] or "")
    elif kind == "status":
        print(data["device_id"][-4:], "online" if data["online"] else "offline")
