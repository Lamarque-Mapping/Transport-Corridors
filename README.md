# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export filtered records as CSV or GeoJSON. [Download the complete Excel, CSV and QGIS package](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Corridors_Stage_80_Data.zip).

## December 2026 edition

The register covers 891 investments on 137 of 142 sections across 50 corridors. [Road and bridge change](https://lamarque-mapping.github.io/Transport-Corridors/#view=road) covers 462 packages. The **Evidence** view identifies 15 sections with at most one investment, including five with none.

### Explore hosts and organisations

[Countries](https://lamarque-mapping.github.io/Transport-Corridors/?edition=80#countries) covers 48 host countries and reporting areas. Select a country on the shaded map or in the list and choose a year. Each of the 69 shared investments appears in two host profiles and counts once in the combined figure. [Kenya](https://lamarque-mapping.github.io/Transport-Corridors/?edition=80#countries?host=Kenya) has 73 records including joint projects.

[Organisations](https://lamarque-mapping.github.io/Transport-Corridors/?edition=80#organisations) covers 272 financier names and 486 contractor names. Select a participant to compare host areas, origins and other organisations on the same investments. Select a table cell to map its underlying records. [African Development Bank example](https://lamarque-mapping.github.io/Transport-Corridors/?edition=80#organisations?name=African+Development+Bank). Records can name groups, subsidiaries or individual joint venture members. Sharing an investment does not establish a direct contract.

[Research](https://lamarque-mapping.github.io/Transport-Corridors/?edition=80#research) shows changes since the preceding edition and the remaining evidence gaps. Each view supports CSV downloads. Full-dataset filters can be shared as links. Read the [30-stage plan and results](STAGES_51-80.md).

### Follow railway investments and compare routes

[Railways](https://lamarque-mapping.github.io/Transport-Corridors/#railways) traces 104 investments from 2016 to 2026. There are 73 upgrades, 28 new investments, two mixed packages and one unclassified record. Choose a year and filter by stage, type of work or location evidence. Map the results or download the matching records. For 35 investments the mapped trace can be linked to one or more of 70 historical railway links. The 2013 archive has 228 named links. It cannot establish current operation or precise construction limits.

[The Copperbelt approaches](https://lamarque-mapping.github.io/Transport-Corridors/#copperbelt) compares 32 investments on routes inland from Lobito and Dar es Salaam. The western route runs towards Tenke and Kolwezi, the eastern route to New Kapiri Mposhi. Their different endpoints matter when comparing works. [Two gateways to Kigali](https://lamarque-mapping.github.io/Transport-Corridors/#journeys) compares selected works on the Mombasa and Dar es Salaam routes to a common destination.

[Compare the Northern and Central corridors](https://lamarque-mapping.github.io/Transport-Corridors/#compare=16,17) or choose two to four routes under **Analysis → Corridors**. Each route includes all its matching records. The combined count includes each investment just once.

### Check the evidence

[Origins](https://lamarque-mapping.github.io/Transport-Corridors/#origins) shows which records lack a participant name, origin or confirmation of an award. Map or export a group for further research. The [financier](https://lamarque-mapping.github.io/Transport-Corridors/#view=financeOrigin) and [contractor](https://lamarque-mapping.github.io/Transport-Corridors/#view=worksOrigin) maps distinguish host-country, other African, external and institutional participation.

Both roles have names in 564 records. At least one financier and one contractor have documented origins in 538 investments (60.4%), up from 502 (56.3%). Of these 538, there are 509 with an origin for every listed participant. The 353 records missing an origin for at least one role include in-house work, unawarded tenders and conflicting accounts. A reported origin can describe a subsidiary, parent group or institution. It does not establish beneficial ownership, the principal lender or the lead contractor.

[Crossings](https://lamarque-mapping.github.io/Transport-Corridors/#crossings) groups 70 investments under 50 crossing or programme headings. Twelve groups have reported one-stop operation. Two have evidence of a joint site or pilot and five have deployment limits or conflicting evidence. Operation remains unverified for 31 groups. These categories describe the evidence available for each group. They do not give live clearance status or establish that both sides provide the same service.

[Dates](https://lamarque-mapping.github.io/Transport-Corridors/#dates) distinguishes each investment’s last recorded milestone from the date its evidence was checked. Of 580 records with a reported amount, [129 have a separately comparable project cost](https://lamarque-mapping.github.io/Transport-Corridors/#costs). Price dates and scope vary. Figures for individual lots, financing and projects may overlap.

### Review completed 27 December 2026

Stages 51–80 covered 88 investments missing a documented origin for at least one role and all 26 previously paired records with partial origins. The review made 114 decisions and included 24 independent secondary checks. Of the 36 additional pairs, 28 came from document checks and eight relied on indexed excerpts. A role may concern a specific component, wider programme, concession obligation or later refinancing. Read the individual scope and evidence before drawing conclusions about the principal parties.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
