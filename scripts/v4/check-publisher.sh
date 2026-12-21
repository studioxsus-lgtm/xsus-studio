set -eu
export PATH=$(pg_config --bindir):$PATH
export PYTHONPATH=training/xsus${PYTHONPATH:+:$PYTHONPATH}
PGDIR=$(mktemp -d)
export PGDIR
trap 'rm -rf -- "$PGDIR"' EXIT
export PGDATABASE=postgres PGUSER="$(id -un)"
export PGHOST=127.0.0.1 PGPORT=35437 PGPASSWORD=$(python -c "import secrets; print(secrets.token_hex(32))")
echo "$PGPASSWORD" > "$PGDIR/pwd"
initdb -D "$PGDIR/data" --no-locale -E UTF8 -A scram-sha-256 --pwfile="$PGDIR/pwd" > /dev/null
pg_ctl -D "$PGDIR/data" -o "-h 127.0.0.1 -k '' -p 35437" -l "$PGDIR/log" -w start || { cat "$PGDIR/log"; exit 1; }
trap 'pg_ctl -D "$PGDIR/data" -m fast -w stop && rm -rf -- "$PGDIR"' EXIT
createdb xsus_disposable_check
PGDATABASE=xsus_disposable_check python scripts/v4/check-publisher.py
