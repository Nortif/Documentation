import os
import time

from nortif_api import ApiError, call

DRIVE = os.environ["NORTIF_DRIVE"]
STEP_S = 5
MIN_CHANGE_DEG = 2


def follow(ch, target_azimuth, duration_s):
    last = None
    end = time.monotonic() + duration_s
    while time.monotonic() < end:
        azimuth = round(target_azimuth() % 360, 1)
        if last is None or abs((azimuth - last + 180) % 360 - 180) >= MIN_CHANGE_DEG:
            try:
                call("POST", f"/devices/{DRIVE}/commands",
                     {"name": "rotate", "args": {"ch": ch, "deg": azimuth}, "expires_in_s": STEP_S})
                last = azimuth
                print(azimuth)
            except ApiError as error:
                if error.status != 429:
                    raise
                time.sleep(float(error.retry_after or STEP_S))
        time.sleep(STEP_S)
    call("POST", f"/devices/{DRIVE}/commands", {"name": "stop", "args": {"ch": ch}})


start = time.time()
follow(1, lambda: 200 + (time.time() - start), 30)
