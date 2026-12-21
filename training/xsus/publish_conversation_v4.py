"""Publish the current scoped graph using a trusted host's DB-API transaction."""
import json
from uuid import UUID
from formalization_model import require

SQL="""insert into public.xsus_ai_reviewed_graph as current_graph
    (conversation_id,user_id,revision,edges,published_at)
    values (%s,%s,%s,%s::jsonb,clock_timestamp())
    on conflict (conversation_id) do update set
    revision=excluded.revision,edges=excluded.edges,published_at=excluded.published_at
    where current_graph.user_id=excluded.user_id and current_graph.revision<=excluded.revision
    returning revision"""


def publish(memory,cursor):
    """The host binds owner and project to verified user and conversation UUIDs."""
    owner,conversation=memory._scope
    require(all(str(UUID(s))==s for s in (owner,conversation)),'canonical scope required')
    with memory._transaction(True):
        graph=memory.answer_graph()
        require(graph['revision']>0,'uninitialized scope')
        cursor.execute(SQL,(conversation,owner,graph['revision'],json.dumps(graph['edges'])))
        result=cursor.fetchone()
        require(result and result[0]==graph['revision'],'stale publication')
        return dict(revision=result[0],links=len(graph['edges']))
