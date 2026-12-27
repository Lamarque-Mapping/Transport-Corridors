# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export filtered records as CSV or GeoJSON. [Download the complete Excel, CSV and QGIS package](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Corridors_Stage_32_Data.zip).

## December 2026 edition

The register covers 891 investments on 137 of 142 sections across 50 corridors. [Road and bridge change](https://lamarque-mapping.github.io/Transport-Corridors/#view=road) covers 462 packages. [Railway change](https://lamarque-mapping.github.io/Transport-Corridors/#view=rail) covers 104. Historical geography comes from a 2013 archive. Operation and precise construction limits remain uncertain.

[Compare the Northern and Central corridors](https://lamarque-mapping.github.io/Transport-Corridors/#compare=16,17) or choose two to four routes under **Analysis → Corridors**. Filter by year, host country or asset type. Each route includes all its matching records. The combined count includes each investment just once. Select a figure to map the underlying investments or export the comparison as CSV.

[Analysis](https://lamarque-mapping.github.io/Transport-Corridors/#analysis) includes an **Origins** view. The register identifies at least one financier origin and one contractor origin for 437 investments (49.0%), up from 282 (31.6%). The [financier](https://lamarque-mapping.github.io/Transport-Corridors/#view=financeOrigin) and [contractor](https://lamarque-mapping.github.io/Transport-Corridors/#view=worksOrigin) maps distinguish host-country, other African, external and institutional participation. A reported origin can describe a subsidiary, parent group or institution. It does not establish beneficial ownership or the source of every pound invested.

The [delivery review](https://lamarque-mapping.github.io/Transport-Corridors/#view=progressStatus) covers 86 investments last recorded as financed or under construction through 2023. It adds 24 milestones, including eight moves into construction and four completions. A further 47 records have no newer qualifying milestone and 15 remain unresolved. The timeline shows the furthest documented stage. It cannot confirm that works continue today.

Location revisions cover 40 border post and three weighbridge records. The **Evidence** view flags 15 sections with at most one investment, including five with none. Only 126 records have a separately comparable project cost. These figures vary in scope and price basis. See the workbook and methods in the data package.

[Explore the evidence](https://lamarque-mapping.github.io/Transport-Corridors/#origins) for every financier and contractor category. Select a row to map its investments. The [contractor evidence map](https://lamarque-mapping.github.io/Transport-Corridors/#view=buildGap) distinguishes missing names from undocumented origins, tender notices, in-house delivery and conflicting reports.

The review covered 609 investments missing at least one role’s origin and 26 more with individual origin gaps. It added a first named financier on 125 records and a first named contractor on 110. Of 891 records, 479 have both roles named, 437 have an origin on each side and 412 have an origin for every listed participant and include both roles. The 454 records still missing at least one role’s origin are available in the download under csv/unresolved.csv.

The package contains 35 batches with the previous and revised values. Open csv/participant_reviews.csv for the evidence and csv/coverage_by_group.csv for counts by country, asset and financier. A random second check of 28 changes identified one additional funder and one price discrepancy. The source notes distinguish reported amounts, specific contracts and broader financing. Some sources were accessible as indexed excerpts. The current review also adds construction evidence for the first Safim–Mpack road section.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
