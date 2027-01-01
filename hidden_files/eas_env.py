"""Shared EAS env bootstrap for the fresh build scripts.
Token via dynamic_credentials, env only, never printed."""
import os
import sys

sys.path.insert(0, "/opt/hatch/skills/skill-creator/bin")
import dynamic_credentials as dc  # noqa: E402


def eas_env():
    entry = dc.dynamic_credential_entry("custom.expo", "access_token")
    env = dict(os.environ)
    env["EXPO_TOKEN"] = entry["surrogate"]
    env["CI"] = "1"
    env["TMPDIR"] = "/home/hatch/workspace/.tmp-eas/tmp-fresh1"
    os.makedirs(env["TMPDIR"], exist_ok=True)
    return env
