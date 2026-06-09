#!/usr/bin/env python3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import datetime
import hashlib
import json
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
LOCAL_DIR = ROOT / ".local"
CONFIG_PATH = LOCAL_DIR / "admin-config.json"
PRODUCTION_CONFIG_PATH = ROOT / "config" / "pick-signal-config.json"
REPOSITORY = "kazuki-netizen/honne-web"
DEPLOY_WORKFLOW = "deploy-vercel.yml"
DEFAULT_ENDPOINT = "https://honne-exhibition.vercel.app/api/pick-signal"
JST = datetime.timezone(datetime.timedelta(hours=9))
ACTIVE_START_MINUTE = 9 * 60
ACTIVE_END_MINUTE = 22 * 60
MIN_PRIORITY_PICKS = 5
MIN_HIGH_FOLLOWER_PICKS = 1


def load_env_file():
    env_path = ROOT / ".env.vercel.local"
    if not env_path.exists():
        return {}
    values = {}
    for line in env_path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


FILE_ENV = load_env_file()


def json_response(handler, status, payload):
    data = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(data)))
    handler.end_headers()
    handler.wfile.write(data)


def cron_secret(query):
    local_secret = os.environ.get("HONNE_CRON_SECRET") or os.environ.get("CRON_SECRET") or FILE_ENV.get("CRON_SECRET", "")
    if local_secret:
        return local_secret
    if query.get("secret", [""])[0]:
        return query["secret"][0]
    return ""


def run_command(args, timeout=120):
    result = subprocess.run(
        args,
        cwd=ROOT,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=timeout,
    )
    return {
        "command": " ".join(args),
        "returncode": result.returncode,
        "stdout": result.stdout.strip(),
        "stderr": result.stderr.strip(),
    }


def read_json_body(handler):
    length = int(handler.headers.get("Content-Length", "0"))
    raw = handler.rfile.read(length)
    return json.loads(raw.decode("utf-8") or "{}")


def production_config_from_payload(payload):
    config = payload.get("config", {})
    if not isinstance(config, dict):
        raise ValueError("config must be an object")
    prompts = config.get("prompts", {})
    if isinstance(prompts, dict):
        prompts = dict(prompts)
        prompts.pop("artwork" + "System", None)
    return {
        "prompts": prompts,
        "policy": config.get("policy", {}),
        "museumDefinition": config.get("museumDefinition", {}),
        "languageSettings": config.get("languageSettings", {}),
    }


def dashboard_config_without_removed_keys(config):
    if not isinstance(config, dict):
        return config
    cleaned = dict(config)
    cleaned.pop("image" + "Generation", None)
    prompts = cleaned.get("prompts")
    if isinstance(prompts, dict):
        prompts = dict(prompts)
        prompts.pop("artwork" + "System", None)
        cleaned["prompts"] = prompts
    return cleaned


def write_dashboard_configs(config):
    LOCAL_DIR.mkdir(exist_ok=True)
    cleaned_config = dashboard_config_without_removed_keys(config)
    CONFIG_PATH.write_text(json.dumps(cleaned_config, ensure_ascii=False, indent=2), encoding="utf-8")
    production_config = production_config_from_payload({"config": cleaned_config})
    PRODUCTION_CONFIG_PATH.parent.mkdir(exist_ok=True)
    PRODUCTION_CONFIG_PATH.write_text(
        json.dumps(production_config, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return production_config


def positive_int(value, fallback):
    try:
        parsed = int(value or "")
    except ValueError:
        return fallback
    return parsed if parsed > 0 else fallback


def env_value(*keys):
    for key in keys:
        value = os.environ.get(key) or FILE_ENV.get(key, "")
        if value:
            return value
    return ""


def minute_label(minute_of_day):
    return f"{minute_of_day // 60:02d}:{minute_of_day % 60:02d}"


def is_priority_minute(minute_of_day):
    return (9 * 60) <= minute_of_day <= ((10 * 60) + 59) or (18 * 60) <= minute_of_day <= (22 * 60)


def seeded_random(seed):
    state = int.from_bytes(hashlib.sha256(seed.encode("utf-8")).digest()[:4], "big")

    def next_value():
        nonlocal state
        state = ((state * 1664525) + 1013904223) & 0xFFFFFFFF
        return state / 0x100000000

    return next_value


def sample(items, count, random):
    pool = list(items)
    selected = []
    while len(selected) < count and pool:
        index = int(random() * len(pool))
        selected.append(pool.pop(index))
    return selected


def local_schedule_decision():
    now = datetime.datetime.now(JST)
    date_key = now.strftime("%Y-%m-%d")
    total_daily_picks = positive_int(env_value("MAX_DAILY_PICKUPS", "TOTAL_DAILY_PICKS"), 10)
    schedule_salt = env_value("SCHEDULE_SALT") or "honne"
    random = seeded_random(f"{date_key}:{schedule_salt}")
    slots = [
        {
            "label": minute_label(minute),
            "minute_of_day": minute,
            "priority": is_priority_minute(minute),
        }
        for minute in range(ACTIVE_START_MINUTE, ACTIVE_END_MINUTE + 1)
    ]
    priority = [slot for slot in slots if slot["priority"]]
    normal = [slot for slot in slots if not slot["priority"]]
    priority_count = MIN_PRIORITY_PICKS + int(random() * 3)
    selected = sorted(
        sample(priority, priority_count, random) + sample(normal, total_daily_picks - priority_count, random),
        key=lambda slot: slot["label"],
    )
    high_follower_indexes = set(sample(list(range(len(selected))), MIN_HIGH_FOLLOWER_PICKS, random))
    selected = [
        {
            **slot,
            "high_follower": index in high_follower_indexes,
        }
        for index, slot in enumerate(selected)
    ]
    current_minute = (now.hour * 60) + now.minute
    current_pick = next((slot for slot in selected if current_minute >= slot["minute_of_day"] and current_minute < slot["minute_of_day"] + 5), None)
    return {
        "date": date_key,
        "slot": current_pick["label"] if current_pick else f"{now.hour:02d}:{now.minute:02d}",
        "jst_hour": now.hour,
        "jst_minute": now.minute,
        "weekday": (now.weekday() + 1) % 7,
        "active": ACTIVE_START_MINUTE <= current_minute <= ACTIVE_END_MINUTE,
        "selected": bool(current_pick),
        "priority": bool(current_pick and current_pick["priority"]),
        "high_follower": bool(current_pick and current_pick["high_follower"]),
        "selected_slots": selected,
        "source": "local_estimate",
        "local_env": {
            "has_schedule_salt": bool(env_value("SCHEDULE_SALT")),
            "total_daily_picks": total_daily_picks,
        },
    }


class AdminHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def translate_path(self, path):
        parsed = urlparse(path)
        if parsed.path == "/":
            return str(ROOT / "admin.html")
        return str(ROOT / parsed.path.lstrip("/"))

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/local/config":
            if CONFIG_PATH.exists():
                try:
                    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
                    cleaned_config = dashboard_config_without_removed_keys(config)
                    if cleaned_config != config:
                        config = cleaned_config
                        CONFIG_PATH.write_text(json.dumps(config, ensure_ascii=False, indent=2), encoding="utf-8")
                except json.JSONDecodeError:
                    return json_response(self, 500, {"ok": False, "error": "admin-config.json is invalid JSON"})
            else:
                config = None
            local_secret = cron_secret({})
            return json_response(self, 200, {
                "ok": True,
                "config": config,
                "local_secret": local_secret,
                "local_secret_source": ".env.vercel.local" if local_secret else ""
            })

        if parsed.path == "/api/local/schedule":
            return json_response(self, 200, {"ok": True, "dry_run": True, "decision": local_schedule_decision()})

        if parsed.path == "/api/local/git-status":
            status = run_command(["git", "status", "--short"])
            return json_response(self, 200, {"ok": status["returncode"] == 0, "status": status})

        if parsed.path == "/api/local/pick-signal":
            query = parse_qs(parsed.query)
            endpoint = query.pop("endpoint", [DEFAULT_ENDPOINT])[0] or DEFAULT_ENDPOINT
            secret = cron_secret(query)
            forwarded = {}
            for key, values in query.items():
                if key == "secret":
                    continue
                if values and values[0] != "":
                    forwarded[key] = values[0]
            url = endpoint
            if forwarded:
                separator = "&" if "?" in endpoint else "?"
                url = f"{endpoint}{separator}{urlencode(forwarded)}"
            headers = {}
            if secret:
                headers["Authorization"] = f"Bearer {secret}"
            try:
                request = Request(url, headers=headers, method="GET")
                with urlopen(request, timeout=180) as response:
                    body = response.read()
                    status = response.status
                    content_type = response.headers.get("Content-Type", "application/json")
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except HTTPError as error:
                body = error.read().decode("utf-8", errors="replace")
                try:
                    payload = json.loads(body) if body else {}
                except json.JSONDecodeError:
                    payload = {"body": body}
                payload.setdefault("ok", False)
                payload.setdefault("error", f"HTTP Error {error.code}: {error.reason}")
                payload["status"] = error.code
                payload["url"] = url
                return json_response(self, error.code, payload)
            except Exception as error:
                return json_response(self, 502, {"ok": False, "error": str(error), "url": url})
            return

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/local/config":
            try:
                payload = read_json_body(self)
            except json.JSONDecodeError:
                return json_response(self, 400, {"ok": False, "error": "Invalid JSON"})
            LOCAL_DIR.mkdir(exist_ok=True)
            config = dashboard_config_without_removed_keys(payload.get("config", {}))
            CONFIG_PATH.write_text(json.dumps(config, ensure_ascii=False, indent=2), encoding="utf-8")
            return json_response(self, 200, {"ok": True, "path": str(CONFIG_PATH)})
        if parsed.path == "/api/local/production-config":
            try:
                payload = read_json_body(self)
            except json.JSONDecodeError:
                return json_response(self, 400, {"ok": False, "error": "Invalid JSON"})
            try:
                production_config = write_dashboard_configs(payload.get("config", {}))
            except ValueError as error:
                return json_response(self, 400, {"ok": False, "error": str(error)})
            return json_response(self, 200, {
                "ok": True,
                "local_path": str(CONFIG_PATH),
                "production_path": str(PRODUCTION_CONFIG_PATH),
                "production_config": production_config,
            })
        if parsed.path == "/api/local/push-production-config":
            try:
                payload = read_json_body(self)
            except json.JSONDecodeError:
                return json_response(self, 400, {"ok": False, "error": "Invalid JSON"})
            try:
                production_config = write_dashboard_configs(payload.get("config", {}))
            except ValueError as error:
                return json_response(self, 400, {"ok": False, "error": str(error)})
            message = (payload.get("message") or "Update pickup production config").strip()
            if "\n" in message:
                return json_response(self, 400, {"ok": False, "error": "Commit message must be one line"})
            rel_path = str(PRODUCTION_CONFIG_PATH.relative_to(ROOT))
            commands = [
                run_command(["git", "add", rel_path]),
                run_command(["git", "diff", "--cached", "--quiet", "--", rel_path]),
            ]
            if commands[-1]["returncode"] == 0:
                deploy = run_command(["gh", "workflow", "run", DEPLOY_WORKFLOW, "--repo", REPOSITORY, "--ref", "main"], timeout=120)
                runs = run_command(["gh", "run", "list", "--repo", REPOSITORY, "--workflow", DEPLOY_WORKFLOW, "--limit", "1"], timeout=120)
                return json_response(self, 200, {
                    "ok": deploy["returncode"] == 0,
                    "skipped": "no config changes to commit",
                    "commands": commands,
                    "deploy": deploy,
                    "runs": runs,
                    "production_path": str(PRODUCTION_CONFIG_PATH),
                    "production_config": production_config,
                })
            commit = run_command(["git", "commit", "-m", message], timeout=120)
            commands.append(commit)
            if commit["returncode"] != 0:
                return json_response(self, 500, {"ok": False, "error": "git commit failed", "commands": commands})
            push = run_command(["git", "push", "origin", "main"], timeout=180)
            commands.append(push)
            if push["returncode"] != 0:
                return json_response(self, 500, {"ok": False, "error": "git push failed", "commands": commands})
            runs = run_command(["gh", "run", "list", "--repo", REPOSITORY, "--workflow", DEPLOY_WORKFLOW, "--limit", "1"], timeout=120)
            return json_response(self, 200, {
                "ok": True,
                "commands": commands,
                "runs": runs,
                "production_path": str(PRODUCTION_CONFIG_PATH),
                "production_config": production_config,
                "deploy_trigger": "push_to_main",
            })
        if parsed.path == "/api/local/deploy":
            deploy = run_command(["gh", "workflow", "run", DEPLOY_WORKFLOW, "--repo", REPOSITORY, "--ref", "main"], timeout=120)
            if deploy["returncode"] != 0:
                return json_response(self, 500, {"ok": False, "error": "deploy workflow failed to start", "deploy": deploy})
            runs = run_command(["gh", "run", "list", "--repo", REPOSITORY, "--workflow", DEPLOY_WORKFLOW, "--limit", "1"], timeout=120)
            return json_response(self, 200, {"ok": True, "deploy": deploy, "runs": runs})
        return json_response(self, 404, {"ok": False, "error": "Not found"})

    def log_message(self, fmt, *args):
        message = fmt % args
        if "secret=" in message:
            before, _, after = message.partition("secret=")
            tail = after.split(" ", 1)
            suffix = f" {tail[1]}" if len(tail) > 1 else ""
            message = f"{before}secret=[redacted]{suffix}"
        sys.stderr.write("[admin] " + message + "\n")


def main():
    port = int(os.environ.get("HONNE_ADMIN_PORT", "4174"))
    os.chdir(ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", port), AdminHandler)
    print(f"Honne Admin running at http://127.0.0.1:{port}/admin.html")
    server.serve_forever()


if __name__ == "__main__":
    main()
