"""Read-only projection of currently supported edges. Never accept scope from chat."""
from pathlib import Path
import json
import subprocess
from formalization_model import require
from discovery_model import RULES,NODES
from reference_model import LABELS
from knowledge_integration_model import IntegratedMemory
from consolidation_model import day_number,REVIEW_DAYS
from history_model import RETENTION
from source_trust_model import profile
from probabilistic_model import exact


def vocabulary():
    labels={'feature/'+k:v for k,v in LABELS.items()}
    labels.update(Storage=('ruajtja','storage','stockage'),Access=('qasja','access','accès'),
                  Platform=('platforma','platform','plateforme'),Language=('gjuha','language','langue'))
    data=dict(labels=labels,nodes=NODES,rules=RULES,days=REVIEW_DAYS,retention=RETENTION)
    return 'export default '+json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+';\n'


class ConversationMemory(IntegratedMemory):
    def answer_graph(self,*,day=None):
        """Pass only to a trusted renderer within the authorized request."""
        today=day_number(day)
        with self._transaction():
            revision,_,edges=self._graph(today)
            checks=self._checks(today)
            result=[]
            for (a,b),edge in edges.items():
                entry=self._receipt(a,b,edge['revision'])
                if not entry or not entry.get('integration') or entry['action'] not in ('approve','replace'):
                    continue
                stored=entry['after']
                if not stored or not exact(stored,dict(relation=edge['relation'],weight=edge['weight'],
                        revision=edge['revision'],day=edge['confirmed'],session=edge['session'])):
                    continue
                pair=tuple(sorted((a,b)))
                evidence=[e for c in entry['claims'] if c['relation']==edge['relation']
                          for e in c['evidence'] if not e['negative']]
                families={e['family'] for c in entry['claims'] for e in c['evidence']}
                if len({e['family'] for e in evidence})<2 or any(
                        profile(checks.get(f,[]),pair)['tier']!='established' for f in families):
                    continue
                result.append(dict(source=a,target=b,relation=edge['relation'],revision=edge['revision'],
                                   sources=sorted({e['document'] for e in evidence})))
            return dict(revision=revision,edges=result)


    def answer_question(self,query,*,history=(),day=None):
        """Only pass history authorized by the host for the same project."""
        require(type(query) is str and 0<len(query)<=1500,'query')
        require(type(history) in (tuple,list) and len(history)<=6 and
                all(type(s) is str and len(s)<=1500 for s in history),'history')
        script=Path(__file__).resolve().parents[2]/'scripts/v4/answer.mjs'
        payload=dict(query=query,history=history,edges=self.answer_graph(day=day)['edges'])
        output=subprocess.run(['node',str(script)],input=json.dumps(payload),text=True,
                              capture_output=True,check=True,timeout=4)
        return json.loads(output.stdout)


if __name__=='__main__':
    Path('src/server/v4/vocabulary.js').write_text(vocabulary())
