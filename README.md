# African Trade Corridors, 2016–2026

[Open the interactive atlas](https://lamarque-mapping.github.io/Transport-Corridors/)

Mapping by Hugh Lamarque

Explore physical infrastructure and investment along international trade corridors in Africa. The map distinguishes existing networks from investments documented since 2016. Select a symbol to inspect its sources, or use the timeline to see milestones.

**Analysis** opens across all investment records. Choose **Map selection** to analyse the active filters, highlighted group or individual investment. **Dataset** lets you inspect and export filtered records as CSV or GeoJSON. [Download the archived 27 December Excel, CSV and QGIS package](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Corridors_Stage_91_Data.zip).

## Funding review · 29 December 2026

[Africa (896)](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Trade_Corridors_Africa.xlsx?edition=97) · [North Africa (107)](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Trade_Corridors_North_Africa.xlsx?edition=97) · [West Africa (257)](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Trade_Corridors_West_Africa.xlsx?edition=97) · [Central Africa (111)](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Trade_Corridors_Central_Africa.xlsx?edition=97) · [East Africa (279)](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Trade_Corridors_East_Africa.xlsx?edition=97) · [Southern Africa (235)](https://lamarque-mapping.github.io/Transport-Corridors/downloads/African_Trade_Corridors_Southern_Africa.xlsx?edition=97)

Regional workbooks include every project with a matching Atlas region or host country. East Africa includes the Horn. Cross-regional projects appear in each applicable file. Use Atlas ID to deduplicate projects or use the continental workbook for Africa-wide analysis. Run `python scripts/regions.py` with openpyxl and lxml to rebuild and check the regional files. The host country list is in the script.

[Funding records](https://lamarque-mapping.github.io/Transport-Corridors/#funding) displays 1,763 figures across 723 of 896 investments. Search for a location, investor, amount or source, then filter by review result, type, currency or edition. Open Evidence to check the scope and the original source. Figures CSV follows the applied filters, including results beyond the current page. Amounts can overlap.

The [funding map](https://lamarque-mapping.github.io/Transport-Corridors/#view=fundingStatus) shows the strongest result for each investment. 305 have a supported figure. A further 417 have a qualified figure and none fully supported. One has only unresolved amounts. No separate figure is recorded for the remaining 173. The investment panel shows the limits on each figure and the checks on roles, project details and shared programmes.

The current register keeps 938 of the 940 original figures alongside 825 additions. Two overlapping Accra–Tema entries were withdrawn. The historical archive remains unchanged. The [cost comparison](https://lamarque-mapping.github.io/Transport-Corridors/#costs) keeps the 98 previously eligible costs with an exact source match and a supported or qualified decision. The other 32 remain visible in the register. Both review rounds are complete. The figures include 674 supported, 1,078 qualified and 11 unresolved observations. Some sources were inaccessible or could only be checked through excerpts. The earlier ZIP is a historical snapshot. Use the site’s current CSV and GeoJSON exports for the revised data.

The site loads the original geography and investment records, then joins the additional data in `dist/data/funding-checks.json`, `dist/data/funding-additions.json` and `dist/data/project-checks.json` before computing the map and analytical views. Run `node scripts/check-atlas.js` from the repository root to verify the baseline and the resulting records.

## Audit corrections

RN4 Farié–Téra in Niger is included under WX6 as a programme branch with two lots. The Aouda–Aléhéridé contract covers two stretches in Togo. Uganda’s Koboko–Yumbe–Moyo road is documented in the section notes pending evidence of a mapped route connection. Reports of physical completion at Mora–Tchakamari do not establish formal acceptance. The Botswana amount describes project value. The DRC RN2 cost excludes urban roads and spurs. For Belfast–Machadodorp and Tunduru–Nakapanya–Mangaka, read the conflicting amounts as alternatives. Four comparative costs were set aside for scope or valuation differences (4S07, 4E39, 5W37, 4S69).

## December 2026 edition

The register covers 896 investments on 140 of 142 sections across 50 corridors. [Road and bridge change](https://lamarque-mapping.github.io/Transport-Corridors/#view=road) covers 466 packages. [Evidence](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#evidence) separates two sections with no records from twelve with one record. The section register and its CSV cover all 142 sections.

### Corridor briefings and contract evidence

[See the stage-by-stage review and limits](STAGES_82-91.md). The atlas now contains 1,257 milestones. Under **Analysis → Corridors**, select two routes and choose **Corridor briefing** for a printable comparison, two maps, milestone counts and downloads that count each investment once. Open [Northern and Central](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#compare=16,17&year=2026&brief=1) or [Lobito and Dar es Salaam](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#compare=20,42&year=2026&brief=1).

In [Connections](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#connections), select **Documented packages only** to see ten specific links between funding and works. Each shows the buyer, instrument, works provider and sources. Broader project associations remain available.

### Section evidence reviewed on 27 December 2026

[Four additions](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#research?review=Section+additions) brought the previous edition to 895 investments. Three previously empty sections now have an investment. A further review of all 14 sections with zero or one investment did not establish any additional qualifying works.

| Corridor section | What the sources establish | Project |
| --- | --- | --- |
| [Niger · 08.3](https://lamarque-mapping.github.io/Transport-Corridors/#profile=8&section=08.3) | The Général Seyni Kountché bridge opened in 2021. Its approaches connect RN6 to RN4 in Niamey. The RN6 gateway is shared with WX6.3. | [81W01](https://lamarque-mapping.github.io/Transport-Corridors/#id=81W01) |
| [Angola · SX2.2](https://lamarque-mapping.github.io/Transport-Corridors/#profile=39&section=SX2.2) | The ministry reported 45% progress on the EN105 toll and weighing station near Xangongo. The atlas locates the town. | [81S01](https://lamarque-mapping.github.io/Transport-Corridors/#id=81S01) |
| [Mali · WX4.3](https://lamarque-mapping.github.io/Transport-Corridors/#profile=48&section=WX4.3) | The Samé and Koulouba widening contract covers the common Kati–Bamako approach shared with 05.2. The historical line cannot distinguish both branches. | [81W02](https://lamarque-mapping.github.io/Transport-Corridors/#id=81W02) |
| [Niger · 03.1](https://lamarque-mapping.github.io/Transport-Corridors/#profile=3&section=03.1) | Open. Road inventories use different section limits. A dated works record for Agadez–Toureyat or a financing agreement for the dry port could establish coverage. | Excluded |
| [South Africa · SX3.2](https://lamarque-mapping.github.io/Transport-Corridors/#profile=40&section=SX3.2) | Open. A 2018 study documents repairs to three bridges and 24 culverts on the N10. The works tender dates to 2015. The review found no date for construction or completion within the atlas period. | Excluded |

[81W03](https://lamarque-mapping.github.io/Transport-Corridors/#id=81W03) resolves an additional lead on the northern Dakar–Bamako route. Mali’s monitoring team inspected the RN3 rehabilitation from Kati towards Didiéni. The follow-up identified a 2022 completion reported in a 2025 assessment. This contract is separate from the shared urban approach.

Coverage means that at least one qualifying investment is linked to a section, even where it serves only a single site. Shared projects count once in the atlas. The four additions carry reported amounts and named participants. Their values remain outside the original 130 comparable project costs because of differences in scope or conflicting estimates.

### Explore hosts and organisations

[Countries](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#countries) covers 48 host countries and reporting areas. Select a country on the shaded map or in the list and choose a year. Each of the 69 shared investments appears in two host profiles and counts once in the combined figure. [Kenya](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#countries?host=Kenya) has 73 records including joint projects.

[Organisations](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#organisations) covers 275 financier names and 487 contractor names. Select a participant to compare host areas, origins and other organisations on the same investments. Select a table cell to map its underlying records. [African Development Bank example](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#organisations?name=African+Development+Bank). Records can name groups, subsidiaries or individual joint venture members. Sharing an investment does not establish a direct contract.

[Research](https://lamarque-mapping.github.io/Transport-Corridors/?edition=91#research) shows changes since the 891-record baseline and the outstanding origin checks. Each view supports CSV downloads. Full-dataset filters can be shared as links. Read the [30-stage plan and results](STAGES_51-80.md).

### Follow railway investments and compare routes

[Railways](https://lamarque-mapping.github.io/Transport-Corridors/#railways) traces 104 investments from 2016 to 2026. There are 73 upgrades, 28 new investments, two mixed packages and one unclassified record. Choose a year and filter by stage, type of work or location evidence. Map the results or download the matching records. For 42 investments the mapped trace can be linked to one or more of 77 historical railway links. The 2013 archive has 228 named links. It cannot establish current operation or precise construction limits.

[The Copperbelt approaches](https://lamarque-mapping.github.io/Transport-Corridors/#copperbelt) compares 32 investments on routes inland from Lobito and Dar es Salaam. The western route runs towards Tenke and Kolwezi, the eastern route to New Kapiri Mposhi. Their different endpoints matter when comparing works. [Two gateways to Kigali](https://lamarque-mapping.github.io/Transport-Corridors/#journeys) compares selected works on the Mombasa and Dar es Salaam routes to a common destination.

[Compare the Northern and Central corridors](https://lamarque-mapping.github.io/Transport-Corridors/#compare=16,17) or choose two to four routes under **Analysis → Corridors**. Each route includes all its matching records. The combined count includes each investment just once.

### Check the evidence

[Origins](https://lamarque-mapping.github.io/Transport-Corridors/#origins) shows which records lack a participant name, origin or confirmation of an award. Map or export a group for further research. The [financier](https://lamarque-mapping.github.io/Transport-Corridors/#view=financeOrigin) and [contractor](https://lamarque-mapping.github.io/Transport-Corridors/#view=worksOrigin) maps distinguish host-country, other African, external and institutional participation.

Both roles have names in 575 records. At least one financier and one contractor have documented origins in 549 investments (61.3%). The preceding edition had 542 of 895 (60.6%). Of these 549, there are 523 with an origin for every listed participant after the Goma works update. The 347 records missing an origin for at least one role include in-house work, unawarded tenders and conflicting accounts. A reported origin can describe a subsidiary, parent group or institution. It does not establish beneficial ownership, the principal lender or the lead contractor.

[Crossings](https://lamarque-mapping.github.io/Transport-Corridors/#crossings) groups 70 investments under 50 crossing or programme headings. Twelve groups have reported one-stop operation. Four have evidence of a joint site or pilot and five have deployment limits or conflicting evidence. Operation remains unverified for 29 groups. These categories describe the evidence available for each group. They do not give live clearance status or establish that both sides provide the same service.

[Dates](https://lamarque-mapping.github.io/Transport-Corridors/#dates) distinguishes each investment’s last recorded milestone from the date its evidence was checked. Of 723 records with a reported amount, [98 have a separately comparable project cost](https://lamarque-mapping.github.io/Transport-Corridors/#costs). Price dates and scope vary. Figures for individual lots, financing and projects may overlap.

### Review completed 27 December 2026

Stages 51–80 covered 88 investments missing a documented origin for at least one role and all 26 previously paired records with partial origins. The review made 114 decisions and included 24 independent secondary checks. Of the 36 additional pairs, 28 came from document checks and eight relied on indexed excerpts. A role may concern a specific component, wider programme, concession obligation or later refinancing. Read the individual scope and evidence before drawing conclusions about the principal parties.

## Interpreting the atlas

Locations and linework are indicative. Coverage varies by corridor, period and asset type. The absence of a record does not establish that no investment took place. Project costs, financing and contracts can overlap. See **Sources & method** inside the atlas for definitions and limitations.

## Running and updating the site

The static website is in `dist/`. For a local preview, run `python3 -m http.server 8000 --directory dist` and open [localhost](http://localhost:8000/). The map loads the bundled JSON over HTTP.

GitHub Actions checks the site on pushes to `main` and deploys only `dist/` to GitHub Pages.

The map uses Natural Earth geography and Leaflet. The font and Leaflet licences are in `dist/vendor/`.
