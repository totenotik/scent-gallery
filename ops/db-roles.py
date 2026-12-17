"""Run from the Compose directory. Never print environment values or SQL errors."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess

DB = "scentory-db"
ADMIN = "scentory_user"
APP = "scentory_app"
NAME = "scentory_db"
ENV = Path(".env")
PENDING = Path(".env.roles-pending")


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def psql(user, statements, password=None):
    cmd = ["docker", "exec", "-i", DB, "psql", "-X", "-qAt",
           "-v", "ON_ERROR_STOP=1", "-U", user, "-d", NAME]
    if password is not None:
        cmd.extend(["-h", "db", "-W"])
    for sql in statements:
        cmd.extend(["-c", sql])
    return cmd


def run(cmd, data=""):
    result = subprocess.run(cmd, input=data, text=True, capture_output=True, timeout=30)
    require(result.returncode == 0, "Command failed: " + " ".join(cmd[:2]))
    return result.stdout.strip()


def check_login(user, password):
    sql = """SELECT current_user, rolsuper, rolcreatedb, rolcreaterole,
        rolreplication, rolbypassrls, inet_client_addr() IS NOT NULL,
        has_database_privilege(current_database(),'CREATE'),
        has_schema_privilege('public','CREATE'),
        EXISTS (SELECT FROM pg_auth_members WHERE member = pg_roles.oid)
        FROM pg_roles WHERE rolname=current_user"""
    row = run(psql(user, [sql], password), password + "\n")
    if user == APP:
        require(row == APP + "|f|f|f|f|f|t|f|f|f", "Unexpected application privileges")
    else:
        require(row.startswith(ADMIN + "|t|"), "Expected administrator")
    print(user, "TCP OK")


def change(user, secret, create=False):
    commands = ["BEGIN", "SET LOCAL password_encryption = 'scram-sha-256'"]
    if create:
        commands.extend([
            "CREATE ROLE scentory_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE "
            "NOREPLICATION NOBYPASSRLS NOINHERIT",
            "GRANT CONNECT ON DATABASE scentory_db TO scentory_app",
        ])
    # psql hashes the new secret on the client. No password in SQL or argv.
    commands.extend(["\\password " + user, "COMMIT"])
    run(psql(ADMIN, commands), (secret + "\n") * 2)


def check_compose(path, app_secret, admin_secret=None):
    services = json.loads(run(["docker", "compose", "-p", "scent-gallery",
        "--env-file", str(path), "-f", "docker-compose.yml",
        "config", "--format", "json"]))["services"]
    db = services["db"]["environment"]
    app = services["scentory-app"]["environment"]
    require(db.get("POSTGRES_USER") == ADMIN and db.get("POSTGRES_DB") == NAME
            and db.get("POSTGRES_PASSWORD") and db["POSTGRES_PASSWORD"] != app_secret
            and (admin_secret is None or db["POSTGRES_PASSWORD"] == admin_secret),
            "Check database configuration")
    require(app.get("DB_USER") == APP and app.get("DB_NAME") == NAME
            and app.get("DB_PASSWORD") == app_secret and db["POSTGRES_PASSWORD"] not in app.values(),
            "Check application configuration")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["prepare", "rotate", "check"])
    action = parser.parse_args().action
    os.umask(0o077)
    info = ENV.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid()
            and stat.S_IMODE(info.st_mode) == 0o600, "Check .env owner and mode")
    require(not os.path.lexists(PENDING), "Pending credentials exist. See OPERATIONS.md")
    original = ENV.read_text()
    keys = ("DB_NAME", "DB_USER", "DB_PASSWORD", "APP_DB_PASSWORD")
    for key in keys:
        require(key not in os.environ, "Unset " + key + " in shell")
        count = len(re.findall(r"^\s*(?:export\s+)?" + key + r"\s*=", original, re.M))
        require(count == (0 if action == "prepare" and key == "APP_DB_PASSWORD" else 1),
                "Check .env key " + key)
    require(run(psql(ADMIN, ["SELECT current_database(), current_user, rolsuper "
                            "FROM pg_roles WHERE rolname=current_user"])) == NAME+"|"+ADMIN+"|t",
            "Unexpected database or administrator")
    if action == "prepare":
        require(run(psql(ADMIN, ["SELECT count(*) FROM pg_roles WHERE rolname='scentory_app'"])) == "0",
                "Existing role: stop for review")
    else:
        match = re.search(r"^APP_DB_PASSWORD=([0-9a-f]{64})$", original, re.M)
        require(match, "Expected generated application secret")
        app_secret = match[1]
        check_login(APP, app_secret)
        values = json.loads(run(["docker", "inspect", "scentory-app", "--format", "{{json .Config.Env}}"]))
        env = dict(item.split("=", 1) for item in values)
        require(env.get("DB_USER") == APP and env.get("DB_PASSWORD") == app_secret
                and env.get("DB_NAME") == NAME, "Application has not switched roles")
        if action == "check":
            match = re.search(r"^DB_PASSWORD=([0-9a-f]{64})$", original, re.M)
            require(match and match[1] != app_secret, "Check administrator credentials")
            check_compose(ENV, app_secret, match[1])
            check_login(ADMIN, match[1])
            return

    secret = secrets.token_hex(32)
    if action == "prepare":
        updated = original.rstrip("\n") + "\nAPP_DB_PASSWORD=" + secret + "\n"
        user = APP
    else:
        updated, count = re.subn(r"^DB_PASSWORD=.*$", "DB_PASSWORD=" + secret, original, flags=re.M)
        require(count == 1, "Expected a single-line DB_PASSWORD assignment")
        user = ADMIN

    with PENDING.open("x") as f:
        f.write(updated)
        f.flush()
        os.fsync(f.fileno())
    require(ENV.read_text() == original, "Configuration changed concurrently")
    if action == "prepare":
        check_compose(PENDING, secret)
    else:
        check_compose(PENDING, app_secret, secret)
    change(user, secret, create=action == "prepare")
    check_login(user, secret)
    require(ENV.read_text() == original, "Configuration changed concurrently")
    PENDING.replace(ENV)
    print(action, "OK")


if __name__ == "__main__":
    main()
