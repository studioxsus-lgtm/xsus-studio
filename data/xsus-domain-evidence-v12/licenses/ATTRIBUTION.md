# Upstream data attribution

The selected dataset contains transformed factual fields and SQ/EN/FR
localisation values from Unicode CLDR 49, pinned to commit
7d2b9cb11cec08f4d333ad73209deb3df0711c3b in
[unicode-org/cldr-json](https://github.com/unicode-org/cldr-json/tree/7d2b9cb11cec08f4d333ad73209deb3df0711c3b).
Unicode copyright and permission notices are in UNICODE-LICENSE.txt and
CLDR-PACKAGE-LICENSE.txt. Only data-file content released under Unicode-3.0
was selected; the restricted UTS #35 specification text is not part of the
corpus.

City attributes are from
[Natural Earth](https://github.com/nvkelso/natural-earth-vector/tree/ca96624a56bd078437bca8184e78163e5039ad19),
public-domain vector map data, pinned at commit
ca96624a56bd078437bca8184e78163e5039ad19.
Made with Natural Earth. See NATURAL-EARTH-LICENSE.md.

Exact upstream paths and Git blob identifiers: ../provenance.json.
Changes: select fields; align CLDR names by identifier; select unambiguous
single active currency in the pinned snapshot; derive containing geographic
regions and CLDR default maximisation fields; identify and remove duplicate
entity aliases; generate original, experimental evidence sentences and
questions from those records. Natural Earth's original city name is reused
in SQ, not asserted as a reviewed Albanian translation. The data are a
source snapshot, not official or currently guaranteed claims. No endorsement
by either project is implied. Source-prose copying and UTS #35 text are
excluded. These sources do not license independent XSUS code or models.
