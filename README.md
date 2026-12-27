# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export the records as CSV.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
