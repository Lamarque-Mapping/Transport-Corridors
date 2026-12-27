# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export filtered records as CSV or GeoJSON. [Download the complete Excel, CSV and QGIS package](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Corridors_Stage_50_Data.zip).

## December 2026 edition

The register covers 891 investments on 137 of 142 sections across 50 corridors. [Road and bridge change](https://lamarque-mapping.github.io/Transport-Corridors/#view=road) covers 462 packages. The **Evidence** view identifies 15 sections with at most one investment, including five with none.

### Follow railway investments and compare routes

[Railways](https://lamarque-mapping.github.io/Transport-Corridors/#railways) traces 104 investments from 2016 to 2026. There are 73 upgrades, 28 new investments, two mixed packages and one unclassified record. Choose a year and filter by stage, type of work or location evidence. Map the results or download the matching records. For 35 investments the mapped trace can be linked to one or more of 70 historical railway links. The 2013 archive has 228 named links. It cannot establish current operation or precise construction limits.

[The Copperbelt approaches](https://lamarque-mapping.github.io/Transport-Corridors/#copperbelt) compares 32 investments on routes inland from Lobito and Dar es Salaam. The western route runs towards Tenke and Kolwezi, the eastern route to New Kapiri Mposhi. Their different endpoints matter when comparing works. [Two gateways to Kigali](https://lamarque-mapping.github.io/Transport-Corridors/#journeys) compares selected works on the Mombasa and Dar es Salaam routes to a common destination.

[Compare the Northern and Central corridors](https://lamarque-mapping.github.io/Transport-Corridors/#compare=16,17) or choose two to four routes under **Analysis → Corridors**. Each route includes all its matching records. The combined count includes each investment just once.

### Check the evidence

[Origins](https://lamarque-mapping.github.io/Transport-Corridors/#origins) shows which records lack a participant name, origin or confirmation of an award. Map or export a group for further research. The [financier](https://lamarque-mapping.github.io/Transport-Corridors/#view=financeOrigin) and [contractor](https://lamarque-mapping.github.io/Transport-Corridors/#view=worksOrigin) maps distinguish host-country, other African, external and institutional participation.

Both roles have names in 536 records. At least one financier and one contractor have documented origins in 502 investments (56.3%), up from 479 (53.8%). Of these 502, there are 476 with an origin for every listed participant. The 389 records missing an origin for at least one role include in-house work, unawarded tenders and conflicting accounts. A reported origin can describe a subsidiary, parent group or institution. It does not establish beneficial ownership, the principal lender or the lead contractor.

[Crossings](https://lamarque-mapping.github.io/Transport-Corridors/#crossings) groups 70 investments under 50 crossing or programme headings. Twelve groups have reported one-stop operation. Two have evidence of a joint site or pilot and five have deployment limits or conflicting evidence. Operation remains unverified for 31 groups. These categories describe the evidence available for each group. They do not give live clearance status or establish that both sides provide the same service.

[Dates](https://lamarque-mapping.github.io/Transport-Corridors/#dates) distinguishes each investment’s last recorded milestone from the date its evidence was checked. Of 566 records with a reported amount, [129 have a separately comparable project cost](https://lamarque-mapping.github.io/Transport-Corridors/#costs). Price dates and scope vary. Figures for individual lots, financing and projects may overlap.

### Review completed 27 December 2026

Stages 41–50 include 127 decisions across 122 distinct investments. Regional searches covered 51 investments. A separate review examined the 70 crossing records and six decisions on railway scope. The download includes an additional 30 second checks, of which 22 drew on documents, seven on indexed material and one on an existing record. The logs distinguish these sources of evidence. A concession by itself does not identify a building contractor.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
