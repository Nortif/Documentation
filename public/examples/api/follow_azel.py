import os
import time

from nortif_api import ApiError, call

DRIVE = os.environ["NORTIF_DRIVE"]
AZIMUTH_CH, ELEVATION_CH = 1, 2
STEP_S = 5
MIN_CHANGE_DEG = 2
one_command = True  # False after a 409 conflict: the Drive's firmware is older than 0.1.54


def point(azimuth, elevation):
    global one_command
    targets = [{"ch": AZIMUTH_CH, "deg": azimuth}, {"ch": ELEVATION_CH, "deg": elevation}]
    if one_command:
        try:
            call("POST", f"/devices/{DRIVE}/commands",
                 {"name": "rotate", "args": {"targets": targets}, "expires_in_s": STEP_S})
            return
        except ApiError as error:
            if error.status != 409 or error.code != "conflict":
                raise
            one_command = False
    for target in targets:  # older firmware: one command per rotator
        call("POST", f"/devices/{DRIVE}/commands", {"name": "rotate", "args": target, "expires_in_s": STEP_S})


def follow(target, duration_s):
    last = None
    end = time.monotonic() + duration_s
    while time.monotonic() < end:
        azimuth, elevation = target()
        azimuth, elevation = round(azimuth % 360, 1), round(min(max(elevation, 0), 90), 1)
        if (last is None or abs((azimuth - last[0] + 180) % 360 - 180) >= MIN_CHANGE_DEG
                or abs(elevation - last[1]) >= MIN_CHANGE_DEG):
            try:
                point(azimuth, elevation)
                last = (azimuth, elevation)
                print(azimuth, elevation)
            except ApiError as error:
                if error.status != 429:
                    raise
                time.sleep(float(error.retry_after or STEP_S))
        time.sleep(STEP_S)
    call("POST", f"/devices/{DRIVE}/commands", {"name": "stop"})


start = time.time()
follow(lambda: (200 + (time.time() - start), 10 + 0.5 * (time.time() - start)), 30)
