#!/usr/bin/env python3
"""Nortif rotctld bridge.

Lets logging and contest software that speaks the Hamlib rotctld protocol turn a rotator connected to a
Nortif Drive, through the Nortif Control REST API. Python 3.9 or newer, standard library only.

    NORTIF_TOKEN=nt_... python3 nortif_rotctld.py --drive <DRIVE_ID> [--channel 1] [--port 4533]

Then set the rotator in your software to Hamlib "NET rotctl" (model 2) at localhost:4533.
Supported commands: p / \\get_pos, P / \\set_pos, S / \\stop, _ / \\get_info, q / \\quit.
The elevation is reported as 0 and ignored when set.
"""

import argparse
import json
import os
import socketserver
import sys
import urllib.error
import urllib.request
import uuid

API = os.environ.get("NORTIF_API", "https://api.nortif.com")
TOKEN = os.environ.get("NORTIF_TOKEN", "")

# Hamlib return codes
RIG_OK, RIG_EINVAL, RIG_ENIMPL, RIG_EIO = 0, -1, -4, -6


def call(method, path, body=None):
    """One API request with the personal API token; returns the JSON answer."""
    request = urllib.request.Request(API + path, method=method)
    request.add_header("Authorization", "Bearer " + TOKEN)
    request.add_header("Accept", "application/json")
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        request.add_header("Content-Type", "application/json")
        request.add_header("Idempotency-Key", str(uuid.uuid4()))
    with urllib.request.urlopen(request, data=data, timeout=10) as response:
        return json.load(response)


class Rotator:
    def __init__(self, drive, channel):
        self.drive = drive
        self.channel = channel

    def position(self):
        """Azimuth of this rotator from the Drive's last telemetry."""
        state = call("GET", f"/v1/devices/{self.drive}/state")
        for rotator in (state.get("telemetry") or {}).get("rotators", []):
            if rotator.get("ch") == self.channel:
                return float(rotator["position_deg"])
        raise RuntimeError("the Drive has not reported this rotator yet")

    def rotate(self, azimuth):
        call("POST", f"/v1/devices/{self.drive}/commands",
             {"name": "rotate", "args": {"ch": self.channel, "az_deg": round(azimuth % 360, 1)}})

    def stop(self):
        call("POST", f"/v1/devices/{self.drive}/commands", {"name": "stop", "args": {"ch": self.channel}})


class Handler(socketserver.StreamRequestHandler):
    rotator: Rotator

    def reply(self, text):
        self.wfile.write(text.encode())

    def handle(self):
        for raw in self.rfile:
            words = raw.decode(errors="replace").split()
            if not words:
                continue
            command, args = words[0], words[1:]
            try:
                if command in ("p", "\\get_pos"):
                    self.reply(f"{self.rotator.position():.1f}\n0.0\n")
                elif command in ("P", "\\set_pos"):
                    self.rotator.rotate(float(args[0]))
                    self.reply(f"RPRT {RIG_OK}\n")
                elif command in ("S", "\\stop"):
                    self.rotator.stop()
                    self.reply(f"RPRT {RIG_OK}\n")
                elif command in ("_", "\\get_info"):
                    self.reply("Nortif Drive via Nortif Control\n")
                elif command in ("q", "Q", "\\quit"):
                    return
                else:
                    self.reply(f"RPRT {RIG_ENIMPL}\n")
            except (IndexError, ValueError):
                self.reply(f"RPRT {RIG_EINVAL}\n")
            except urllib.error.HTTPError as error:
                # The API answers problem details; 409 device_offline, 429 too_many_requests, ...
                print(f"API error {error.code}: {error.read().decode(errors='replace')}", file=sys.stderr, flush=True)
                self.reply(f"RPRT {RIG_EIO}\n")
            except (OSError, RuntimeError) as error:
                print(f"error: {error}", file=sys.stderr, flush=True)
                self.reply(f"RPRT {RIG_EIO}\n")


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    parser = argparse.ArgumentParser(description="rotctld bridge to Nortif Control")
    parser.add_argument("--drive", required=True, help="Drive ID (UUID) from Nortif Control")
    parser.add_argument("--channel", type=int, choices=(1, 2), default=1, help="rotator channel (default 1)")
    parser.add_argument("--host", default="127.0.0.1", help="listen address (default 127.0.0.1)")
    parser.add_argument("--port", type=int, default=4533, help="listen port (default 4533)")
    options = parser.parse_args()
    if not TOKEN:
        parser.error("set NORTIF_TOKEN to a personal API token with the control scope")
    Handler.rotator = Rotator(options.drive, options.channel)
    with Server((options.host, options.port), Handler) as server:
        print(f"rotctld bridge on {options.host}:{options.port} for Drive {options.drive}, channel {options.channel}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
