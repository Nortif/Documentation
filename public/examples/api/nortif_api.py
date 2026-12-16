"""Nortif Control REST API: one helper for the examples of the API guides.

Python 3.9 or newer, standard library only. Set NORTIF_TOKEN to your personal API token.
call(method, path, body) sends one request and returns the JSON answer; a command (a POST with a body)
gets its own Idempotency-Key. An error answer raises ApiError with the status, the code and Retry-After.
"""

import json
import os
import urllib.error
import urllib.request
import uuid

API = os.environ.get("NORTIF_API", "https://api.nortif.com")
TOKEN = os.environ["NORTIF_TOKEN"]


class ApiError(Exception):
    def __init__(self, status, problem):
        super().__init__(f"{status} {problem.get('code')}: {problem.get('detail') or problem.get('title')}")
        self.status = status
        self.code = problem.get("code")
        self.retry_after = None


def call(method, path, body=None):
    request = urllib.request.Request(API + "/v1" + path, method=method)
    request.add_header("Authorization", "Bearer " + TOKEN)
    request.add_header("Accept", "application/json")
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        request.add_header("Content-Type", "application/json")
        request.add_header("Idempotency-Key", str(uuid.uuid4()))
    try:
        with urllib.request.urlopen(request, data=data, timeout=10) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        try:
            problem = json.load(error)
        except ValueError:
            problem = {}
        failure = ApiError(error.code, problem)
        failure.retry_after = error.headers.get("Retry-After")
        raise failure from None
