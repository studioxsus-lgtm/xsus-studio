"""Reproduce V9 local fixtures and verify experimental checkpoint bytes.

This audit cannot authorize production or establish open-domain capability.
It uses only a fixed list of local benchmark modules and a temporary directory.
"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT.parents[1]
MODULES = (
    ('9.1','context_v9','v9-context-experimental-checkpoint.json'),
    ('9.2','context_state_v92',None),
    ('9.3','context_reference_v93',None),
    ('9.4','context_intent_v94',None),
    ('9.5','context_rank_v95','v95-context-experimental-checkpoint.json'),
    ('9.6','context_temporal_v96',None),
    ('9.7','context_documents_v97',None),
    ('9.8','context_confidence_v98','v98-reference-calibration-checkpoint.json'),
    ('9.9','context_rank_v99','v99-context-experimental-checkpoint.json'),
)


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def benchmark(phase,module,checkpoint,directory):
    command = [sys.executable,'-m',f'languages.en.evaluation.{module}']
    output = directory / f'checkpoint-{phase}.json'
    if checkpoint:
        command.extend(('--output',str(output)))
    completed = subprocess.run(command,cwd=PACKAGE,check=True,capture_output=True,text=True,timeout=30)
    report = json.loads(completed.stdout)
    if report.get('production_authorized') is not False:
        raise ValueError(f'unsafe or invalid benchmark report for {phase}')
    verified = None
    if checkpoint:
        regenerated = sha256(output)
        bundled = sha256(ROOT/'evaluation'/checkpoint)
        verified = regenerated == bundled == report.get('checkpoint_sha256')
    return {'report':report,'checkpoint_reproduced':verified}


def gate(results):
    expected = {phase for phase,_,_ in MODULES}
    if set(results)!=expected:
        raise ValueError('incomplete phase evidence')
    checkpoints = all(results[phase]['checkpoint_reproduced'] is True
                      for phase,_,checkpoint in MODULES if checkpoint)
    r = {phase:item['report'] for phase,item in results.items()}
    fixture_checks = {
        'v9_2_explicit_state':r['9.2']['full_retained_history']['recall']==1,
        'v9_3_reference_candidates':r['9.3']['candidate']['exact_candidate_sets']==r['9.3']['candidate']['cases'],
        'v9_4_intent_timeline':r['9.4']['timeline']['exact_matches']==r['9.4']['timeline']['cases'],
        'v9_6_temporal_context':r['9.6']['full_retained_history']['exact_chronologies']==r['9.6']['full_retained_history']['cases'],
        'v9_7_document_context':r['9.7']['all_documents']['exact_matches']==r['9.7']['all_documents']['cases'],
        'v9_8_reference_calibration':r['9.8']['candidate_improved'] is True,
        'v9_9_ranking_comparison':r['9.9']['candidate_improved'] is True,
    }
    return {'checkpoint_integrity_passed':checkpoints,'fixture_checks':fixture_checks,
            'fixture_gate_passed':checkpoints and all(fixture_checks.values()),
            'historical_candidates_rejected':[phase for phase in ('9.1','9.5') if r[phase]['candidate_improved'] is not True],
            'independent_annotation_verified':False,'real_world_generalization_verified':False,
            'albanian_v9_implemented':False,'v7_v8_regressions_resolved':False,
            'authenticated_production_integration_verified':False,
            'release_authorized':False,'v9_complete':False}


def audit():
    with TemporaryDirectory(prefix='xsus-v910-') as name:
        results={phase:benchmark(phase,module,checkpoint,Path(name)) for phase,module,checkpoint in MODULES}
    data = sorted(path for directory in (ROOT/'data',ROOT/'evaluation') for path in directory.glob('v9*.jsonl'))
    return {'contract':'future-xsus-core.context-release-audit.v9.10','phases':results,
            'dataset_sha256':{str(path.relative_to(ROOT)):sha256(path) for path in data},
            'gate':gate(results),'production_authorized':False}


def main():
    print(json.dumps(audit(),indent=2,allow_nan=False))


if __name__=='__main__':
    main()
