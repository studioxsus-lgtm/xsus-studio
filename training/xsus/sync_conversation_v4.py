"""Synchronize one trusted V4 SQLite store to the private chat read model."""
import argparse
from contextlib import closing
from datetime import datetime,timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import sqlite3
import time
from uuid import UUID

from conversation_v4 import ConversationMemory
from publish_conversation_v4 import publish


def canonical(value):
    try:
        return str(UUID(value))==value
    except (ValueError,TypeError,AttributeError):
        return False


def utc_day():
    return datetime.now(timezone.utc).date().isoformat()


def scopes(path):
    # A missing input must never be replaced with a fresh empty database.
    with closing(sqlite3.connect(path.resolve(strict=True).as_uri()+'?mode=ro',uri=True)) as db:
        return [(u,c) for u,c in db.execute(
            'SELECT owner,project FROM xsus47_revisions WHERE rev>0 ORDER BY owner,project')
            if canonical(u) and canonical(c)]


def sync_one(memory,connect):
    """Serialize readers of this store until PostgreSQL commits the update."""
    with memory._transaction(True):
        db=memory._db
        db.execute("""CREATE TABLE IF NOT EXISTS xsus60_sync(
            owner TEXT,project TEXT,day TEXT,digest TEXT,PRIMARY KEY(owner,project))""")
        day=utc_day()
        graph=memory.answer_graph(day=day)
        fingerprint=sha256(json.dumps(graph,sort_keys=True).encode()).hexdigest()
        previous=db.execute('SELECT day,digest FROM xsus60_sync WHERE owner=? AND project=?',
                            memory._scope).fetchone()
        if previous==(day,fingerprint):
            return False
        # The remote write is idempotent. A crash before local acknowledgement
        # leaves the record due for retry on the next pass.
        with connect() as connection:
            with connection.cursor() as cursor:
                outcome=publish(memory,cursor)
                if outcome['revision']!=graph['revision'] or utc_day()!=day:
                    raise RuntimeError('snapshot changed during publication')
        db.execute('INSERT OR REPLACE INTO xsus60_sync VALUES(?,?,?,?)',
                   (*memory._scope,day,fingerprint))
        return True


def sync_all(path,connect):
    counts=dict(published=0,unchanged=0,failed=0)
    for owner,project in scopes(path):
        try:
            with ConversationMemory(path,owner,project,'publisher') as memory:
                changed=sync_one(memory,connect)
                counts['published' if changed else 'unchanged']+=1
        except Exception as exc:
            # Do not log identifiers, connection strings or source text.
            counts['failed']+=1
            print('sync error',type(exc).__name__,flush=True)
    return counts


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--store',type=Path,required=True)
    parser.add_argument('--once',action='store_true')
    args=parser.parse_args()
    import psycopg
    dsn=os.environ['XSUS_AI_PUBLISH_DATABASE_URL']
    def connect():
        return psycopg.connect(dsn,connect_timeout=5,sslmode='verify-full',
                               options='-c statement_timeout=5000 -c lock_timeout=3000')
    while True:
        counts=sync_all(args.store,connect)
        print(json.dumps(counts),flush=True)
        if args.once:
            return 1 if counts['failed'] else 0
        time.sleep(60)


if __name__=='__main__':
    raise SystemExit(main())
