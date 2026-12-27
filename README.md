# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export filtered records as CSV or GeoJSON. [Download the complete Excel, CSV and QGIS package](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Corridors_Stage_40_Data.zip).

## December 2026 edition

The register covers 891 investments on 137 of 142 sections across 50 corridors. [Road and bridge change](https://lamarque-mapping.github.io/Transport-Corridors/#view=road) covers 462 packages. [Railway change](https://lamarque-mapping.github.io/Transport-Corridors/#view=rail) covers 104. Historical geography comes from a 2013 archive. Operation and precise construction limits remain uncertain.

[Compare the Northern and Central corridors](https://lamarque-mapping.github.io/Transport-Corridors/#compare=16,17) or choose two to four routes under **Analysis → Corridors**. Filter by year, host country or asset type. Each route includes all its matching records. The combined count includes each investment just once. Select a figure to map the underlying investments or export the comparison as CSV.

[Analysis](https://lamarque-mapping.github.io/Transport-Corridors/#analysis) includes an **Origins** view. The register identifies at least one financier origin and one contractor origin for 479 investments (53.8%), up from 437 (49.0%) in the last edition. The [financier](https://lamarque-mapping.github.io/Transport-Corridors/#view=financeOrigin) and [contractor](https://lamarque-mapping.github.io/Transport-Corridors/#view=worksOrigin) maps distinguish host-country, other African, external and institutional participation. A reported origin can describe a subsidiary, parent group or institution. It does not establish beneficial ownership or the source of every pound invested.

[Two gateways to Kigali](https://lamarque-mapping.github.io/Transport-Corridors/#journeys) compares selected works on the Mombasa and Dar es Salaam routes. Of 15 investments previously represented by endpoint places on these corridors, two now use approximate 2013 traces. One is part of the Kampala–Mukono railway, the other the Kayonza–Rusumo road. The archive establishes neither current service nor surveyed contract limits.

[Crossings](https://lamarque-mapping.github.io/Transport-Corridors/#crossings) groups 70 investments under 50 crossing or programme headings and distinguishes side, construction and reported operation. Operating evidence remains unknown for 49 records. [Dates](https://lamarque-mapping.github.io/Transport-Corridors/#dates) separates the last recorded milestone from the evidence check. The new review recorded six further milestones, including the completion of 24 km of Trans-Gambia Highway pavement works. In the original group of 86 older unfinished investments, 29 now have updates, 45 have no newer qualifying milestone and 12 remain unresolved.

The **Evidence** view flags 15 sections with at most one investment, including five with none. Of 555 records with a reported amount, [129 have a separately comparable project cost](https://lamarque-mapping.github.io/Transport-Corridors/#costs). Price dates and scope vary. The comparison excludes the revised Chongwe contract sum. Figures for individual lots, financing and projects may overlap.

[Explore the evidence](https://lamarque-mapping.github.io/Transport-Corridors/#origins) for every financier and contractor category. Select a row to map its investments. The [contractor evidence map](https://lamarque-mapping.github.io/Transport-Corridors/#view=buildGap) distinguishes missing names from undocumented origins, tender notices, in-house delivery and conflicting reports.

## Review completed 27 December 2026

The register retains all 891 investments. Both roles have names in 514 cases. There are 456 investments with origins for all listed parties and both roles present. The 412 investments still missing an origin for at least one role include direct delivery and unawarded tenders. Origin refers to a documented participant, including some group-level roles, and does not imply the principal funder or lead contractor is known.

The release includes 485 decisions covering 389 distinct investments and 15 sections. Reviews overlap. The downloadable log distinguishes source checks, record reviews and desk screening. Some source material was available through indexed excerpts. The 20-case pilot produced seven new pairs. A separate exploratory sample of 20 difficult cases found new names on one investment and stopped under the agreed threshold. No additional origin is inferred from silence. Future review dates for eight tenders and 49 other financing cases are suggestions only.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
