"""Outside check for the Track Edge PC (run by .github/workflows/pc-heartbeat.yml, four times an hour).

The PC pushes heartbeat.json ({"at": "YYYY-MM-DD HH:MM", "epoch": seconds}) to this repository once an hour. This
script reads it and decides with decide() below. The run fails (exit 1) ONLY for ALERT, REMIND and a test run, so
GitHub's own "workflow run failed" notice goes out; every other case, an unexpected error included, ends with exit 0.

All-clear: after an alert, the first run that finds a fresh heartbeat again sends ONE phone message "publishing
again" (exit 0: no email). Between 23:00 and 06:59 (Sydney) it is held and sent at the first run from 07:00, only if
the heartbeat is still fresh then. What is owed is remembered without writing to the repository: every scheduled run
sets the output "state" (alerted / held / clear / ok), and the workflow has one fixed-name marker step per state that
runs only for that state (so exactly one marker step shows "success"). Each run reads the newest completed scheduled
run's steps through the API (read only) to learn the state before it. A run that could not read what it needed
records no state at all; a test run records "test" and never sends or records an all-clear.
Python standard library only (runner Python 3.12).
"""
import datetime as dt
import json
import os
import platform
import sys
import time
import urllib.error
import urllib.request

OK_MIN = 80                    # a heartbeat this old or younger is fine
FUTURE_S = 10 * 60             # a heartbeat dated more than this ahead of now is not trusted
OWN_ALERT_MIN = 60             # an alert belongs to this outage only if it started this long after the heartbeat
API_ALERT_MIN = (80, 95)       # API down: alert only while the heartbeat is this old (minutes, start included)
QUIET = (23, 7)                # Sydney hours with no message (23:00-06:59)
STEP_NAME = "Check the PC heartbeat"   # the workflow step that runs this script (fixed: read back through the API)
STATES = ("alerted", "held", "clear", "ok", "test")
MARKERS = {s: f"State: {s}" for s in STATES}   # the workflow's marker step names (a test checks they match the file)
WORKFLOW_FILE = "pc-heartbeat.yml"
MAX_JOB_CALLS = 10             # last_alert(): jobs calls in one run
MAX_STATE_CALLS = 3            # read_state(): jobs calls in one run (reads back past runs with no marker)
WEB_TIMEOUT = 10               # seconds, every web call
API_BUDGET_S = 120             # all API calls of one run end by about here
PING_TRIES = 3
PING_MAX_RETRY_AFTER = 20      # seconds
DEFAULT_SERVER = "https://ntfy.sh"
TITLE = "Track Edge PC is not publishing"
CLEAR_TITLE = "Track Edge PC is publishing again"
TEST_TEXT = "TEST: the Track Edge outside alarm works"
ZONE_NAME = "Australia/Sydney"
DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

SLEEP = time.sleep             # tests swap these
MONO = time.monotonic
OPEN = urllib.request.urlopen


def zone():
    from zoneinfo import ZoneInfo
    return ZoneInfo(ZONE_NAME)


def _local(t, tz):
    return t.astimezone(tz)


def _quiet(local):
    return local.hour >= QUIET[0] or local.hour < QUIET[1]


def _in(local, h, m_from, m_to):
    return local.hour == h and m_from <= local.minute < m_to


def when(epoch, tz):
    """'HH:MM Wed 18 Jun' in Sydney time (fixed English names: no locale)."""
    t = dt.datetime.fromtimestamp(epoch, tz)
    return f"{t:%H:%M} {DAYS[t.weekday()]} {t.day} {MONTHS[t.month - 1]}"


def decide(now_utc, heartbeat_epoch, last_alert_utc, api_ok=True, tz=None):
    """-> "OK" | "NO_FILE" | "QUIET" | "ALERT" | "REMIND" | "STILL_DOWN" (pure: no clock, no web, no files).
    now_utc: aware datetime. heartbeat_epoch: seconds or None (no readable heartbeat.json). last_alert_utc: the
    start time of the newest scheduled run whose alarm step failed, or None. api_ok False: that time is unknown."""
    tz = tz or zone()
    if heartbeat_epoch is None:
        return "NO_FILE"
    now_s = now_utc.timestamp()
    future = heartbeat_epoch > now_s + FUTURE_S
    age_min = (now_s - heartbeat_epoch) / 60
    if not future and age_min <= OK_MIN:
        return "OK"
    local = _local(now_utc, tz)
    if _quiet(local):
        return "QUIET"
    # a heartbeat dated ahead of the clock cannot show how old it is: treat it as down for a day already, so it is
    # never OK and an alert in the last 24 hours counts as this outage's (no alert every 15 minutes)
    since = now_s - 86400 if future else heartbeat_epoch
    if not api_ok:
        if not future and API_ALERT_MIN[0] < age_min < API_ALERT_MIN[1]:
            return "ALERT"
        old_at = _local(dt.datetime.fromtimestamp(since + OK_MIN * 60, dt.timezone.utc), tz)
        night_start = dt.datetime.combine(local.date() - dt.timedelta(days=1), dt.time(QUIET[0]), tzinfo=tz)
        if old_at >= night_start and _in(local, QUIET[1], 0, 15):
            return "ALERT"          # it turned old during the night just ended: once, 07:00-07:15
        beat_day = _local(dt.datetime.fromtimestamp(since, dt.timezone.utc), tz).date()
        if old_at < night_start and beat_day < local.date() and _in(local, 8, 0, 15):
            return "ALERT"          # down since an earlier day: once a day, 08:00-08:15
        return "STILL_DOWN"
    own_from = now_s - 86400 if future else since + OWN_ALERT_MIN * 60   # alerts from here on belong to this outage
    if last_alert_utc is None or last_alert_utc.timestamp() < own_from:
        return "ALERT"
    if _local(last_alert_utc, tz).date() < local.date() and local.hour >= 8:
        return "REMIND"
    return "STILL_DOWN"


def plan(verdict, prior, prior_ok, api_ok, quiet):
    """-> (action, state) (pure). action: "alert" | "remind" | "all_clear" | "hold" | "none". state: what this run
    records (one of STATES, or None = no marker). prior: the state the newest readable scheduled run recorded;
    prior_ok False: it could not be read (then no all-clear, and no marker). api_ok False: the last alert could not
    be read (then no marker either). quiet: the time is 23:00-06:59 Sydney."""
    if verdict == "NO_FILE":
        return "none", "ok"
    if verdict in ("ALERT", "REMIND"):
        return verdict.lower(), ("alerted" if prior_ok and api_ok else None)
    if not prior_ok:
        return "none", None
    owed = prior in ("alerted", "held")
    if verdict == "OK":
        if not owed:
            return "none", "ok"
        return ("hold", "held") if quiet else ("all_clear", "clear")
    if verdict == "QUIET":
        return "none", (prior if owed else "ok")
    # STILL_DOWN: with api_ok, an alert for this outage went out and has no all-clear yet
    return "none", ("alerted" if api_ok else None)


# ---------------------------------------------------------------- reading the heartbeat and the run history
def read_heartbeat(root):
    """(epoch, "HH:MM" Sydney) or (None, None) when heartbeat.json is missing or unreadable."""
    try:
        with open(os.path.join(root, "heartbeat.json"), encoding="utf-8") as fh:
            d = json.load(fh)
        e = d.get("epoch")
        if isinstance(e, bool) or not isinstance(e, (int, float)) or e <= 0:
            return None, None
        return int(e), str(d.get("at") or "")[11:16]
    except (OSError, ValueError, AttributeError):
        return None, None


def _parse(ts):
    return dt.datetime.fromisoformat(str(ts).replace("Z", "+00:00"))


def api_get(path, token):
    req = urllib.request.Request("https://api.github.com" + path, headers={
        "Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "pc-heartbeat-check"})
    with OPEN(req, timeout=WEB_TIMEOUT) as r:
        return json.loads(r.read().decode("utf-8"))


def _budget(t0):
    if MONO() - t0 > API_BUDGET_S:
        raise RuntimeError("API time budget used up")


def last_alert(repo, token, get=None, t0=None):
    """Start time of the newest SCHEDULED run of this workflow whose alarm step failed, or None.
    Raises on any API problem (the caller then treats the API as down)."""
    get = get or api_get
    t0 = MONO() if t0 is None else t0
    _budget(t0)
    runs = get(f"/repos/{repo}/actions/workflows/{WORKFLOW_FILE}/runs?status=failure&event=schedule&per_page=30",
               token).get("workflow_runs") or []
    runs = sorted((r for r in runs if r.get("event") == "schedule"), key=lambda r: _parse(r["created_at"]),
                  reverse=True)
    calls = 0
    for r in runs:
        if calls >= MAX_JOB_CALLS:
            raise RuntimeError("too many runs to read")
        _budget(t0)
        calls += 1
        jobs = get(f"/repos/{repo}/actions/runs/{int(r['id'])}/jobs", token).get("jobs") or []
        if any(s.get("name") == STEP_NAME and s.get("conclusion") == "failure"
               for j in jobs for s in (j.get("steps") or [])):
            return _parse(r.get("run_started_at") or r["created_at"])
    return None


def read_state(repo, token, get=None, t0=None, own_id=None):
    """The state recorded by the newest completed SCHEDULED run that has one (its one marker step whose conclusion is
    "success"). Reads back past runs with no marker (cancelled, runner fault, a run that could not read the API), at
    most MAX_STATE_CALLS jobs calls. The API answered but no marker was found, or there is no earlier run: "ok" (an
    all-clear may then be lost, never repeated). Raises on any API problem."""
    get = get or api_get
    t0 = MONO() if t0 is None else t0
    _budget(t0)
    runs = get(f"/repos/{repo}/actions/workflows/{WORKFLOW_FILE}/runs?status=completed&event=schedule&per_page=10",
               token).get("workflow_runs") or []
    runs = sorted((r for r in runs if r.get("event") == "schedule" and str(r.get("id")) != str(own_id)),
                  key=lambda r: _parse(r["created_at"]), reverse=True)
    names = {v: k for k, v in MARKERS.items() if k != "test"}
    for r in runs[:MAX_STATE_CALLS]:
        _budget(t0)
        jobs = get(f"/repos/{repo}/actions/runs/{int(r['id'])}/jobs", token).get("jobs") or []
        found = [names[s.get("name")] for j in jobs for s in (j.get("steps") or [])
                 if s.get("name") in names and s.get("conclusion") == "success"]
        if len(found) == 1:
            return found[0]
    return "ok"


# ---------------------------------------------------------------- the phone ping (best effort)
def ping(topic, server, title, body, priority=4):
    """One message to the private phone channel, published as JSON to the server's root address (the channel is
    inside the body, never in the address). Prints only a fixed line: never the channel, the address, the reply
    or an error text. A new try only after a network error or a short Retry-After."""
    payload = json.dumps({"topic": topic, "title": title, "message": body, "priority": priority}).encode("utf-8")
    url = (server or DEFAULT_SERVER).rstrip("/") + "/"
    for n in range(1, PING_TRIES + 1):
        wait = None
        try:
            req = urllib.request.Request(url, data=payload, method="POST",
                                         headers={"Content-Type": "application/json", "User-Agent": "pc-heartbeat-check"})
            with OPEN(req, timeout=WEB_TIMEOUT) as r:
                r.read()
            print("phone ping sent")
            return True
        except urllib.error.HTTPError as e:
            code = e.code
            try:
                ra = e.headers.get("Retry-After") if e.headers is not None else None
                wait = int(str(ra).strip()) if ra is not None else None
            except (TypeError, ValueError):
                wait = None
            if wait is None or wait < 0 or wait > PING_MAX_RETRY_AFTER or n == PING_TRIES:
                print(f"phone ping not sent (HTTP {code})")
                return False
        except Exception as e:  # noqa: BLE001  (network error: try again)
            if n == PING_TRIES:
                print(f"phone ping not sent ({type(e).__name__})")
                return False
            wait = 2
        SLEEP(wait)
    return False


# ---------------------------------------------------------------- the run
def summary(line):
    p = os.environ.get("GITHUB_STEP_SUMMARY", "")
    if p:
        try:
            with open(p, "a", encoding="utf-8") as fh:
                fh.write(line + "\n")
        except OSError:
            pass


def set_state(state):
    """The step output "state" (read by the workflow's marker steps). None: nothing is written (no marker)."""
    p = os.environ.get("GITHUB_OUTPUT", "")
    if state and p:
        try:
            with open(p, "a", encoding="utf-8") as fh:
                fh.write(f"state={state}\n")
        except OSError as e:     # never let this stop an alarm: the run then simply has no marker
            print(f"state could not be recorded ({type(e).__name__})")
            return
    print(f"state recorded: {state or 'none'}")


def _hm(t, tz):
    return _local(t, tz).strftime("%H:%M")


def _say(line):
    print(line)
    summary(line)


def main(now_utc=None, root=None):
    """-> 1 for ALERT, REMIND or a test; 0 otherwise. Never calls sys.exit itself."""
    tz = zone()
    now_utc = now_utc or dt.datetime.now(dt.timezone.utc)
    topic = os.environ.get("TE_ALARM_TOPIC", "").strip()
    server = os.environ.get("TE_ALARM_SERVER", "").strip() or DEFAULT_SERVER
    test = os.environ.get("TE_TEST", "") == "yes"
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    token = os.environ.get("GITHUB_TOKEN", "")
    own_id = os.environ.get("GITHUB_RUN_ID", "")
    t0 = MONO()
    epoch, _ = read_heartbeat(root or os.environ.get("GITHUB_WORKSPACE") or ".")
    quiet = _quiet(_local(now_utc, tz))
    first = decide(now_utc, epoch, None, True, tz)
    prior, prior_ok = None, True
    if first != "NO_FILE":
        try:
            prior = read_state(repo, token, t0=t0, own_id=own_id)
        except Exception as e:  # noqa: BLE001
            prior_ok = False
            print(f"state of the last run could not be read ({type(e).__name__})")
    api_ok, last = True, None
    verdict = first
    read_last = first not in ("NO_FILE", "OK", "QUIET")
    if read_last:
        try:
            last = last_alert(repo, token, t0=t0)
        except Exception as e:  # noqa: BLE001
            api_ok = False
            print(f"run history could not be read ({type(e).__name__})")
        verdict = decide(now_utc, epoch, last, api_ok, tz)
    action, state = plan(verdict, prior, prior_ok, api_ok, quiet)
    since = when(epoch, tz) if epoch is not None else ""
    future = epoch is not None and epoch > now_utc.timestamp() + FUTURE_S
    if verdict == "NO_FILE":
        line = "No heartbeat file yet: nothing to check."
    elif verdict == "OK":
        line = f"OK: last update {since} (Sydney time), {int((now_utc.timestamp() - epoch) // 60)} minutes ago."
    elif verdict == "QUIET":
        line = f"Quiet hours (23:00-06:59 Sydney time): no message now; last update {since} (Sydney time)."
    elif verdict in ("ALERT", "REMIND"):
        line = (f"No trustworthy update time: the last heartbeat is dated {since} (Sydney time), ahead of now."
                if future else f"No update since {since} (Sydney time).")
    else:
        line = (f"Still down since {since}, alerted at {_hm(last, tz)} (Sydney time)." if last is not None and api_ok
                else f"Still down since {since} (Sydney time); no new alarm now.")
    todo = {"alert": "ALERT: phone ping and a failed run (GitHub's email)",
            "remind": "REMIND: phone ping and a failed run (GitHub's email)",
            "all_clear": "all-clear phone ping (the run passes)",
            "hold": "the all-clear is held until 07:00 (quiet hours)",
            "none": "nothing to send"}[action]
    print(f"decision: {verdict}; previous state: {(prior or 'not needed') if prior_ok else 'unknown'}; "
          f"last alert: {_hm(last, tz) if last is not None else ('unknown' if not api_ok else ('none' if read_last else 'not needed'))}; "
          f"would do: {todo}")
    if test:
        set_state("test")
        say = {"alert": f"ALERT, {line}", "remind": f"REMIND, {line}",
               "all_clear": f"all-clear, last update {since}", "hold": f"all-clear held to 07:00, last update {since}",
               "none": line}[action]
        if topic:
            ping(topic, server, TITLE, f"{TEST_TEXT} (it would now say: {say})")
        else:
            print("phone ping not tried (no channel set)")
        _say("TEST run: this failure is on purpose, to prove the alarm notice arrives.")
        return 1
    set_state(state)
    if action in ("alert", "remind"):
        if topic:
            body = (f"No update since {since} (Sydney time). The PC or the home internet may be down."
                    if not future else f"{line} The PC clock may be wrong.")
            ping(topic, server, TITLE, body)
        else:
            print("phone ping not tried (no channel set)")
        print(f"{verdict}:")
        _say(line)
        return 1
    if action == "all_clear":
        text = f"Track Edge PC is publishing again (last update {since}, Sydney time)."
        if topic:
            ping(topic, server, CLEAR_TITLE, text, 3)
        else:
            print("phone ping not tried (no channel set)")
        _say("All-clear: " + text)
        return 0
    if action == "hold":
        line += " Back after an alarm: the all-clear waits for 07:00."
    _say(line)
    return 0


def run(now_utc=None, root=None):
    """The whole check, wrapped: any unexpected error ends with exit 0 and one fixed line (a broken check is silent,
    never an alarm every 15 minutes)."""
    print(f"heartbeat check, Python {platform.python_version()}")
    try:
        code = main(now_utc=now_utc, root=root)
    except Exception as e:  # noqa: BLE001
        line = f"The heartbeat check could not run ({type(e).__name__})."
        print(line)
        try:
            summary(line)
        except Exception:  # noqa: BLE001
            pass
        code = 0
    return 1 if code == 1 else 0


if __name__ == "__main__":
    sys.exit(run())
