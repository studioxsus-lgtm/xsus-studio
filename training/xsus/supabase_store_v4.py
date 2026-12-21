"""Private Supabase-backed SQLite for trusted XSUS AI reviewers only.

Pass a fresh psycopg connection, verified identity and a host-side callback.
Never accept SQLite bytes, SQL, arbitrary callbacks or approvals from chat.
Use a dedicated backend connection with TLS and run this module daily for
time-dependent revalidation. No reusable local files or client secrets.
"""
import os
import zlib
from conversation_v4 import ConversationMemory
from publish_conversation_v4 import publish
from sync_conversation_v4 import canonical, utc_day

LIMIT = 16 * 1024 * 1024


def restore(memory, payload):
    decoder = zlib.decompressobj()
    raw = decoder.decompress(payload, LIMIT + 1)
    if len(raw) > LIMIT or not decoder.eof or decoder.unused_data:
        raise ValueError("Invalid SQLite image")
    db = memory._db
    db.deserialize(raw)
    db.execute("pragma trusted_schema=off")
    if db.execute("pragma quick_check").fetchall() != [('ok',)]:
        raise ValueError("Invalid database")
    for table in ('xsus47_revisions','xsus47_facts','xsus48_support','xsus49_edges',
                  'xsus52_history','xsus52_last','xsus53_receipts','xsus54_checks'):
        if db.execute(f"select 1 from {table} where owner is not ? or project is not ? limit 1",
                      memory._scope).fetchone():
            raise ValueError("Scope mismatch")


def transact(conn, owner, conversation, session, review=None):
    if not canonical(owner) or not canonical(conversation):
        raise ValueError("Canonical UUIDs required")
    key = conversation, owner
    with conn.transaction(), conn.cursor() as cur:
        cur.execute("select 1 from public.ai_conversations where id=%s and user_id=%s for update", key)
        if not cur.fetchone():
            raise PermissionError("Unknown scope")
        cur.execute("""select generation,sqlite_zlib from xsus_ai_v4.bound_stores
                       where conversation_id=%s and user_id=%s""", key)
        generation, payload = cur.fetchone()
        day = utc_day()
        with ConversationMemory(':memory:', owner, conversation, session) as memory:
            restore(memory, payload)
            if review is not None:
                review(memory)
            graph = memory.answer_graph(day=day)
            if not graph['revision'] and not generation and review is None:
                return dict(revision=0, links=0)
            result = publish(memory, cur) if graph['revision'] else dict(revision=0, links=0)
            raw = memory._db.serialize()
            if len(raw) > LIMIT or day != utc_day():
                raise RuntimeError("Size limit or day boundary")
            cur.execute("""insert into xsus_ai_v4.stores as s
                (conversation_id,user_id,sqlite_zlib,checked_on) values(%s,%s,%s,%s)
                on conflict(conversation_id) do update set generation=s.generation+1,
                sqlite_zlib=excluded.sqlite_zlib, checked_on=excluded.checked_on,
                updated_at=clock_timestamp()
                where s.generation=%s and s.user_id=excluded.user_id returning generation""",
                (*key, zlib.compress(raw), day, generation))
            if not cur.fetchone():
                raise RuntimeError("Concurrent change")
            return result


def refresh(conn):
    with conn.transaction():
        due = conn.execute("""select user_id::text,conversation_id::text
            from xsus_ai_v4.stores where checked_on < %s""", (utc_day(),)).fetchall()
    failures = 0
    for owner, conversation in due:
        try:
            transact(conn, owner, conversation, 'publisher')
        except Exception as error:
            failures += 1
            print(type(error).__name__)
    print(dict(due=len(due), failed=failures))
    return failures


if __name__ == '__main__':
    import psycopg
    with psycopg.connect(os.environ['XSUS_AI_PUBLISH_DATABASE_URL'], sslmode='verify-full',
            connect_timeout=5, options='-c statement_timeout=10000 -c lock_timeout=3000') as conn:
        failed = refresh(conn)
    raise SystemExit(int(bool(failed)))
