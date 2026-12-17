# XSUS VIII.29 source attribution

## QASC
Tushar Khot, Peter Clark, Michal Guerquin, Peter Jansen, Ashish Sabharwal,
*QASC: A Dataset for Question Answering via Sentence Composition*
(AAAI 2020; https://arxiv.org/abs/1910.11473).
Official repository https://github.com/allenai/qasc, dataset CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/).
Pinned Hugging Face conversion:
https://huggingface.co/datasets/allenai/qasc/tree/a34ba204eb9a33b919c10cc08f4f1c8dae5ec070.
Train and validation parquet SHA-256 values match the LFS content OIDs
returned by the pinned source tree API. No official test file downloaded.
The source supplies eight options, a correct answer index and two annotated
supporting facts; distractors include human-supplied and adversarially
constructed alternatives (paper section 6.1), not eight independently
human-verified candidate labels per question. XSUS selects benign science
topics, retains supplied options, reorders them deterministically and
uses the annotated supporting facts as given evidence. Not open retrieval,
not an official full validation or leaderboard score.

## OPUS Tatoeba
Tatoeba contributors, https://tatoeba.org/en/downloads.
Corpus release OPUS Tatoeba v2023-04-12,
https://opus.nlpl.eu/datasets/Tatoeba/v2023-04-12.
Credit: Jörg Tiedemann, *Parallel Data, Tools and Interfaces in OPUS*,
LREC 2012. Text license CC BY 2.0 FR
(https://creativecommons.org/licenses/by/2.0/fr/).
Original parallel Moses archive URLs, sizes and locally computed SHA-256
values are in provenance.json. Selected pairs identified by file and
1-based source line; XML link lengths differ from Moses files, so do not
assert individual sentence-ID correspondence. Raw source text is not
redistributed in the repository or weights archive.
Positive translation links come from the corpus; retrieval distractors
are constructed from other held-out groups and may include semantic
equivalents not linked in Tatoeba. FR-SQ direct inventory is extremely
small and has no separate challenge examples after group separation.

## Prior corpora
Reuse only VIII.28's prior separately partitioned SQuAD 2.0, PIAF and UD
Albanian STAF data (see ../xsus-natural-v18/ATTRIBUTION.md). English/French
prior negative alternatives are weak constructed; Albanian questions are
authored from syntactic annotations. No Belebele test-only data is loaded
or fitted in this phase.
