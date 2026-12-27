# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export filtered records as CSV or GeoJSON. [Download the complete Excel, CSV and QGIS package](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Corridors_Stage_19_Data.zip).

## December 2026 edition

The register covers 891 investments on 137 of 142 sections across 50 corridors. [Road and bridge change](https://lamarque-mapping.github.io/Transport-Corridors/#view=road) covers 462 packages. [Railway change](https://lamarque-mapping.github.io/Transport-Corridors/#view=rail) covers 104. Historical geography comes from a 2013 archive. Operation and precise construction limits remain uncertain.

[Analysis](https://lamarque-mapping.github.io/Transport-Corridors/#analysis) compares participants, shared involvement, individual costs and evidence. The 126 selected cost figures are illustrative. Estimates, budgets and completed costs vary in scope. The follow-up reviewed 28 flagged records and all five empty sections. See the workbook and accompanying methods for the basis of comparison.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
