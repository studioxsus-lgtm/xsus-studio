# XSUS Web V19.6 — page-directed, accessible motion

A generated website can request distinct motion for up to eight named
pages, using bounded existing style vocabulary (SQ, EN, FR). For example:

    Motion on page "Home": cinematic
    Motion on page "Menu": lively
    Motion on page "Reservations": auto

    Animacionet në faqen "Kreu": kinematografik
    Animacionet në faqen "Menuja": i lehtë
    Animacionet në faqen "Rezervimet": asnjë

    Animations sur la page "Accueil": cinématographique
    Animations sur la page "Menu": minimal
    Animations sur la page "Réservations": automatique

Page names must be unique, existing pages or exact HTML paths. Unspecified
pages use auto in scoped mode. Auto inspects the actual generated roles:
forms, collections and interactive business components are still; a home
with scoped imagery is cinematic, a secondary media page is subtle,
other pages are minimal or subtle based on the hero. An explicit fixed
site-wide preference combined with scoped preferences is contradictory and
returns clarification; existing site-wide motion remains unchanged
when no page-specific directives occur.

Motion is a finite CSS-only animation (200–420ms) on a heading and a mild
cinematic image reveal. No hidden or off-screen content, no infinite
animation, no scripts or new resources. Minimal has no entrance animation;
none suppresses motion. Functional controls inside business components
do not animate, transition or move on focus/hover. Every style respects
prefers-reduced-motion, leaving content visible. Navigation offers
nonmoving color feedback and visible focus.

The engine strips directives from the reviewed content, binds exact pages,
validates byte budgets, source audit and publication, and verifies the
complete per-page motion manifest again before persistence. Existing
scoped image composition, image choice, business rules and records are
preserved. Existing saved projects are not rewritten.
