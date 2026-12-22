"""Bounded composition of application requirements using the technical registry."""
from dataclasses import dataclass
import re
import unicodedata
from .text import normalize
from .technical_lexicon import lookup_technical_term
from .technical_requests import analyze_technical_request

@dataclass(frozen=True, slots=True)
class ApplicationRequirements:
    action: str
    platform: str | None
    features: tuple[str, ...]

def form_profile(body):
    kinds = {"tekst":"text", "numër":"number", "numer":"number", "datë":"date", "date":"date", "email":"email"}
    label = r"[A-Za-zËëÇç][A-Za-zËëÇç0-9 ]{0,31}"
    pages, seen = [], set()
    for part in re.split(r"(?<=\))\s*(?:;|\s+dhe\s+)\s*", body, flags=re.I):
        match = re.fullmatch(r"([^()]+)\(([^()]+)\)", part.strip())
        if not match:
            return None
        name = match[1].strip()
        if not re.fullmatch(label, name) or name.lower() in seen or len(pages) >= 5:
            return None
        seen.add(name.lower())
        fields, used = [], set()
        for field in match[2].split(","):
            key, colon, kind = field.partition(":")
            key = key.strip()
            fmt = kinds.get(kind.strip().lower()) if colon else "text"
            if not fmt or not re.fullmatch(label, key) or key.lower() in used or len(fields) >= 8:
                return None
            used.add(key.lower())
            fields.append(key + ":" + fmt)
        pages.append(name + "(" + ",".join(fields) + ")")
    feature = "forms_v1:" + ";".join(pages)
    return feature if len(feature) <= 1200 else None


def analyze_requirements(text: str) -> ApplicationRequirements | None:
    if not isinstance(text, str):
        raise TypeError("Expected text")
    if len(text) > 4096:
        return None
    original = " ".join(unicodedata.normalize("NFC", text).split()).removesuffix(".")
    sector = re.fullmatch(r"(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? për (?:një )?(hotel|restorant|klinikë|servis) me (.+)", original.lower())
    if sector:
        options = {
            "hotel": (["dhoma","rezervime","fatura","pagesa","shpenzime"], "Rezervime (Numri, Biznesi, Klienti, Kodi, Hyrja:datë, Dalja:datë, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Dhoma (Kodi, Emri, Çmimi për natë:numër)"),
            "restorant": (["menu","porosi","fatura","pagesa","shpenzime"], "Porosi (Numri, Biznesi, Klienti, Kodi, Sasia:numër, Tavolina, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Menu (Kodi, Emri, Çmimi:numër)"),
            "klinikë": (["specialistë","termine","fatura","pagesa","shpenzime"], "Termine (Numri, Biznesi, Klienti, Kodi, Dita:datë, Fillimi, Mbarimi, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Specialistë (Kodi, Emri, Tarifa:numër)"),
            "servis": (["shërbime","riparime","fatura","pagesa","shpenzime"], "Riparime (Numri, Biznesi, Klienti, Kodi, Orë:numër, Targa, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Shërbime (Kodi, Emri, Çmimi për orë:numër)"),
        }
        labels, schema = options[sector[1]]
        terms = re.split(r" *, *| dhe ", sector[2])
        if sorted(terms) == sorted(labels):
            profile = form_profile(schema)
            return ApplicationRequirements("create", "android", (profile,)) if profile else None
    shop = re.fullmatch(r"(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? për (?:një )?dyqan me (.+)", original.lower())
    if shop:
        terms = re.split(r" *, *| dhe ", shop[1])
        features = {"inventar" if term == "stok" else term for term in terms}
        if len(terms) == 5 and features == {"inventar", "shitje", "fatura", "pagesa", "shpenzime"}:
            profile = form_profile("Shitje (Numri, Biznesi, Klienti, Kodi, Sasia:numër, Çmimi:numër, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Produkte (Kodi, Emri, Stok:numër, Çmimi:numër) dhe Hyrje (Kodi, Sasia:numër, Data:datë)")
            return ApplicationRequirements("create", "android", (profile,)) if profile else None
    form = re.fullmatch(r"krijo (?:një )?(?:aplikacion|app) android me faqe (.+)", original, re.I)
    if form:
        profile = form_profile(form[1])
        return ApplicationRequirements("create", "android", (profile,)) if profile else None
    value = " ".join(normalize(text).split()).removesuffix(".")
    business = re.fullmatch(
        r"(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? për "
        r"(?:një )?(hotel|dyqan|palestër|palester|sallon|sallon bukurie|servis makinash|autoservis)(?:,? me (.+))?", value)
    generic = re.fullmatch(
        r"(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? me (.+)", value)
    if business or generic:
        profiles = {
            "hotel": ("hotel_bookings", {"dhoma", "rezervime", "klientë", "datat e qëndrimit"}),
            "dyqan": ("shop_inventory", {"produkte", "stok", "shitje", "inventar", "çmime"}),
            "palestër": ("gym_memberships", {"anëtarë", "abonime", "hyrje", "anetare", "vizita"}),
            "sallon": ("salon_appointments", {"takime", "rezervime", "specialistë", "specialiste", "klientë", "kliente", "orare", "kohëzgjatje"}),
            "servis makinash": ("garage_orders", {"urdhra pune", "targa", "klientë", "kliente", "riparime", "preventiv", "preventiva", "status"}),
        }
        aliases = {"palester": "palestër", "sallon bukurie": "sallon", "autoservis": "servis makinash"}
        base = aliases.get(business[1], business[1]) if business else None
        tail = business[2] if business else generic[1]
        terms = re.split(r"\s*,\s*(?:dhe\s+)?|\s+dhe\s+", tail) if tail else []
        if len(terms) > 24 or "" in terms:
            return None
        selected = [base] if base else []
        # Shared words such as "klientë" cannot select a business on their own.
        signals = {
            "hotel": {"dhoma", "rezervime hoteli", "rezervime dhomash", "datat e qëndrimit"},
            "dyqan": {"produkte", "inventar", "stok", "shitje"},
            "palestër": {"abonime", "anëtarë", "anetare", "hyrje në palestër"},
            "sallon": {"takime", "rezervime salloni", "specialistë", "specialiste"},
            "servis makinash": {"urdhra pune", "riparime", "targa"},
        }
        for term in terms:
            for name, words in signals.items():
                if term in words and name not in selected:
                    selected.append(name)
        if selected and (base or len(selected) >= 2):
            supported = set().union(*(profiles[n][1] | signals[n] for n in selected))
            if not set(terms) <= supported:
                return None
            if "rezervime" in terms and "hotel" in selected and "sallon" in selected and base not in ("hotel", "sallon"):
                return None
            return ApplicationRequirements("create", "android", tuple(profiles[n][0] for n in selected))
        if business:
            return None
    restaurant = re.fullmatch(
        r"(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app) android për "
        r"(?:(?:një )?restorant|restorantin tim)(?:,? me (.+))?", value)
    if restaurant:
        terms = set(re.split(r"\s*,\s*(?:dhe\s+)?|\s+dhe\s+", restaurant[1] or "menu dhe porosi"))
        if {"menu", "porosi"} <= terms <= {"menu", "porosi", "historik", "historik të porosive"}:
            return ApplicationRequirements("create", "android", ("restaurant_orders",))
        return None
    if value.endswith(" me"):
        return None
    head, separator, tail = value.partition(" me ")
    base = analyze_technical_request(head)
    if base is None or base.action != "create" or base.target != "application":
        return None
    features = [base.feature] if base.feature else []
    if separator:
        parts = re.split(r"\s*,\s*|\s+dhe\s+", tail)
        if len(parts) > 16:
            return None
        for part in parts:
            term = lookup_technical_term({"temë të errët": "temë e errët", "temë të çelët": "temë e çelët"}.get(part, part))
            if term is None or term.category not in {"features", "security", "data", "design", "interface"}:
                return None
            if term.concept not in features:
                features.append(term.concept)
    return ApplicationRequirements(base.action, base.platform, tuple(features))

