import os

from nortif_api import call

DRIVE = os.environ["NORTIF_DRIVE"]

cursor = None
for _ in range(3):
    query = "?limit=20" + (f"&cursor={cursor}" if cursor else "")
    page = call("GET", f"/devices/{DRIVE}/log{query}")
    for entry in page["data"]:
        who = entry["by"] or "Drive"
        print(entry["time"], entry["kind"], entry["name"], entry["ch"], entry["status"] or "", entry["code"] or "", who)
    cursor = page["next_cursor"]
    if not cursor:
        break
