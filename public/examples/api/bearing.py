import math
import os
import sys

from nortif_api import call

STATION = os.environ["NORTIF_STATION"]
DRIVE = os.environ["NORTIF_DRIVE"]


def locator_to_latlon(locator):
    loc = locator.strip().upper()
    lon = (ord(loc[0]) - 65) * 20 - 180 + int(loc[2]) * 2
    lat = (ord(loc[1]) - 65) * 10 - 90 + int(loc[3])
    width, height = 2.0, 1.0
    if len(loc) >= 6:
        width, height = width / 24, height / 24
        lon += (ord(loc[4]) - 65) * width
        lat += (ord(loc[5]) - 65) * height
    return lat + height / 2, lon + width / 2


def bearing(lat1, lon1, lat2, lon2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dl = math.radians(lon2 - lon1)
    x = math.sin(dl) * math.cos(p2)
    y = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return math.degrees(math.atan2(x, y)) % 360


station = call("GET", f"/stations/{STATION}")
azimuth = round(bearing(station["latitude"], station["longitude"], *locator_to_latlon(sys.argv[1])), 1)
print(azimuth)
call("POST", f"/devices/{DRIVE}/commands", {"name": "rotate", "args": {"ch": 1, "deg": azimuth}})
