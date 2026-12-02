"""Experimental calibration of reference hints, not authority or identity proof."""
from dataclasses import dataclass

_STRATA = ('explicit_candidate', 'single_unverified_candidate')
_DETAILS = frozenset({'compact','standard','detailed'})
_DOMAINS = frozenset({'general','software','finance','education','science','design','logistics','law'})


@dataclass(frozen=True, slots=True)
class PresentationProfile:
    detail: str = 'standard'
    domain: str = 'general'

    def __post_init__(self):
        if not isinstance(self.detail,str) or not isinstance(self.domain,str) or self.detail not in _DETAILS or self.domain not in _DOMAINS:
            raise ValueError('unsupported presentation preference')


@dataclass(frozen=True, slots=True)
class ReferenceCalibrator:
    # Each row stores (correct, total) for the corresponding fixed stratum.
    counts: tuple[tuple[int,int], ...]

    def __post_init__(self):
        if len(self.counts) != len(_STRATA) or any(not isinstance(row,tuple) or len(row)!=2 or
            any(type(n) is not int for n in row) or not 0 <= row[0] <= row[1] for row in self.counts):
            raise ValueError('invalid calibration counts')

    @classmethod
    def train(cls, observations):
        counts = [[0,0] for _ in _STRATA]
        for stratum, correct in observations:
            if stratum not in _STRATA or type(correct) is not bool:
                raise ValueError('invalid calibration observation')
            row = counts[_STRATA.index(stratum)]
            row[0] += int(correct)
            row[1] += 1
        return cls(tuple(tuple(row) for row in counts))

    def estimate(self, stratum):
        if stratum not in _STRATA:
            return None
        correct,total = self.counts[_STRATA.index(stratum)]
        if total < 3:
            return None
        return {'estimated_probability':(correct+1)/(total+2),'calibration_samples':total,
                'method':'laplace_smoothed_stratum_frequency','independent_real_world_calibration_verified':False}

    def checkpoint(self):
        return {'format':'xsus-en-reference-calibrator-v9.8','strata':list(_STRATA),'counts':[list(r) for r in self.counts]}

    @classmethod
    def restore(cls,payload):
        if not isinstance(payload,dict) or set(payload) != {'format','strata','counts'} or payload['format']!='xsus-en-reference-calibrator-v9.8' or payload['strata']!=list(_STRATA) or not isinstance(payload['counts'],list) or any(not isinstance(r,list) for r in payload['counts']):
            raise ValueError('invalid calibration checkpoint')
        return cls(tuple(tuple(row) for row in payload['counts']))


def annotate_reference(result, calibrator, profile=PresentationProfile()):
    """Apply presentation metadata and experimental score without weakening clarification."""
    if not isinstance(calibrator,ReferenceCalibrator) or not isinstance(profile,PresentationProfile):
        raise ValueError('typed calibrator and presentation profile required')
    candidates = result['candidates']
    suitable = (len(candidates)==1 and not result['history_truncated'] and
                not candidates[0]['conflicting_assertions'] and
                (result['status']!='explicit_candidate' or not result['requires_clarification']))
    estimate = calibrator.estimate(result['status']) if suitable else None
    return {'reference':result,'confidence_estimate':estimate,
            'presentation':{'detail':profile.detail,'domain':profile.domain},
            'requires_clarification':result['requires_clarification'] or (estimate is None and result['status']!='no_supported_reference'),
            'confidence_calibrated_for_production':False,'identity_verified':False,
            'policy_overrides_allowed':False,'production_authorized':False}
