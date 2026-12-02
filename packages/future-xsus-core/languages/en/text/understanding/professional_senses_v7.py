"""Experimental English professional vocabulary; no runtime routing changes."""
from .word_sense_v1 import _SENSES, _analyze_with_inventory

_PROFESSIONAL = {
    'material': {'significant': ('audit', 'disclosure', 'misstatement', 'decision', 'financial'),
                 'substance': ('fabric', 'wood', 'steel', 'plastic', 'texture')},
    'tender': {'procurement_offer': ('bid', 'procurement', 'supplier', 'contract', 'submission'),
               'gentle': ('affection', 'gentle', 'care', 'touch'),
               'soft_food': ('meat', 'steak', 'cooked', 'chew')},
    'charge': {'electrical': ('battery', 'electric', 'voltage', 'electron', 'capacitor'),
               'fee': ('invoice', 'fee', 'billing', 'payment', 'price'),
               'legal_accusation': ('court', 'criminal', 'prosecution', 'accused', 'offense')},
    'current': {'water_flow': ('river', 'stream', 'tide', 'water', 'ocean'),
                'electric_flow': ('circuit', 'ampere', 'voltage', 'conductor', 'electrical'),
                'present_time': ('present', 'latest', 'today', 'existing', 'recent')},
    'equity': {'ownership_value': ('shares', 'assets', 'capital', 'ownership', 'investor'),
               'fairness': ('fairness', 'justice', 'inclusion', 'equal', 'access')},
    'margin': {'financial_difference': ('profit', 'revenue', 'cost', 'gross', 'sales'),
               'page_border': ('page', 'paper', 'layout', 'print', 'paragraph')},
    'interest': {'financial_return': ('loan', 'rate', 'principal', 'deposit', 'debt'),
                 'curiosity': ('curiosity', 'hobby', 'enthusiasm', 'fascination', 'topic')},
    'balance': {'account_value': ('account', 'ledger', 'statement', 'deposit', 'bank'),
                'stability': ('posture', 'equilibrium', 'standing', 'weight', 'steady')},
}


def analyze_professional_sense(text, target, *, window=6):
    """Resolve only explicit local evidence; abstain on unsupported or tied cues."""
    return _analyze_with_inventory(text, target, {**_SENSES, **_PROFESSIONAL}, window=window)
