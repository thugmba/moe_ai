# Data and interpretation notes

Checked against `data/tpr_ai_projects_113_114.json` on 2026-11-27. The file records an AI search keyword and a crawl on 2026-11-25; it is a local snapshot, not proof of exhaustive coverage of all AI-related projects.

- 484 records; 484 distinct IDs. Years: 113: 131; 114: 353. The processed `projects_data.json` has the same set of IDs.
- Original domain `商業及管理`: 77 records. All domain charts in the revised analysis use `domainName`, including original special-project categories, rather than the processed domain grouping.
- 483 titles contain the case-insensitive string `AI`; one does not. Do not describe the data as exclusively titles containing AI.
- The original records contain metadata, not descriptions of intervention, evaluation, selection scores, or unsuccessful applications. Processed AI type, teaching method, EMI and other labels are derived and their coding rules and accuracy are not established. They remain available as exploratory search filters and are identified as such on the page.
- The analysis view counts literal title substrings; categories overlap and alternative wording is missed. A zero count means only no matching title in the selected snapshot, not no prior projects.
- Unsupported review weights, claims of universal selection requirements, invented findings about project contents and unsupported comparisons of institutional quality were removed from the displayed analytical views. Earlier drafts remain in source code but are hidden, pending any evidence-based reworking.
- 116 call/format source: https://www.ouk.edu.tw/FileDownload/Activities/20261109111634235274338.pdf (official ministry document hosted by a university). 116 special-project changes: https://www.npust.edu.tw/portaldoc/news/117044_1.PDF (ministry letter hosted by a university). Check the applicable year and institution deadline before applying.
- Semantic topic display: multilingual sentence embeddings, K-means k=8, and three-dimensional PCA. The 8 clusters and their segmented-word TF-IDF labels are exploratory, not validated categories; 3D projection distorts distances. See `scripts/build_topics.py` for reproducibility.

## Feature analysis

The displayed feature and pair counts are computed dynamically from the 484 processed record titles. The per-feature page exposes the exact case-insensitive substring list; it is a descriptive keyword dictionary rather than validated manual coding. A record can belong to several categories; category labels are broad and the literal matched phrase is not necessarily the full construct. Counts can miss synonymous wording, and must not be interpreted as prevalence of actual methods or outcomes. Example titles are the first two matches in the original order, not representative or exemplary projects. The four pairs are selected comparisons, not an exhaustive ranking of least frequent topics.
