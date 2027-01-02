# Photo Sources

Where DuckDeck may take photos from, and where not. This is the result of a search on 2026-12-30 (DD-6.3), kept so that nobody checks the same source twice. The rules that a source has to meet are in `AGENTS.md` (**Content Rules**), D-005 (licenses), and D-067 (who has to stand behind the species).

At the time of the search, `photo-searches.json` listed 74 gaps in 47 species: kinds of photos of which a species has fewer than three. A source closes a gap when enough of its photos fit, and passed a look at a larger size. The verdicts are:

- **In use:** approved before this search.
- **Accepted:** meets the rules and closes gaps, with the decision record that is named. Its photos were added on 2027-01-01 (DD-6.4).
- **No use now:** the license is fine, but nothing there closes a gap, or it could not be tested.
- **Refused:** the license, the terms, or the photos do not fit.

## Overview

| Source                                                       | Verdict                  | License on the photos                          | Who names the species                           | Gaps it closes        |
| :----------------------------------------------------------- | :----------------------- | :--------------------------------------------- | :---------------------------------------------- | :-------------------- |
| iNaturalist                                                  | In use                   | Per photo                                      | Several people                                  | Searched for all 74   |
| U.S. Fish and Wildlife Service, National Digital Library     | In use                   | Per photo, mostly public domain                | The agency                                      | Searched for all 74   |
| Wikimedia Commons                                            | In use                   | Per photo                                      | The agency, or players                          | None yet (see below)  |
| Artsobservasjoner (Norway), through GBIF                     | **Accepted (D-117)**     | Per photo, about a third CC BY 4.0             | Validators, named on each record                | 4, and 1 in part      |
| U.S. Geological Survey                                       | **Accepted (D-118)**     | Per photo, mostly public domain                | The agency's biologists                         | 1 or 2, and 1 in part |
| National Park Service, NPGallery                             | No use now (D-118)       | Per photo, but the statement is not reliable   | Park staff and volunteers                       | None                  |
| Bureau of Land Management                                    | No use now (D-118)       | Public domain, or CC BY 2.0 on Flickr          | The agency                                      | None found            |
| Accounts of federal agencies on Flickr                       | No use now (D-118)       | Per photo, public domain or CC BY 2.0          | The agency                                      | Could not be tested   |
| NASA image library                                           | No use now (D-118)       | Public domain unless a credit says otherwise   | Press staff                                     | None                  |
| Forest Service, NOAA, Army Corps of Engineers                | No use now (D-118)       | Public domain unless a credit says otherwise   | Staff                                           | None found            |
| Estonia (PlutoF, eElurikkus), through GBIF                   | No use now               | Per photo, about a sixth CC BY                 | Not stated                                      | None by itself        |
| Birds of Ireland, Wingeds.World, and others, through GBIF    | No use now               | CC BY 4.0                                      | One author each                                 | None                  |
| California Department of Fish and Wildlife                   | No use now               | Mostly public domain, with exceptions          | The agency                                      | None found            |
| Arter.dk (Denmark), through GBIF                             | Refused until they agree | Per photo, nearly all CC BY 4.0, but see below | Experts or votes, but the data does not say who | Up to 2, if allowed   |
| Observation.org, through GBIF                                | Refused                  | 8 of about 15,000 photos CC0, none CC BY       | Experts                                         | None                  |
| naturgucker (Germany), through GBIF                          | Refused                  | All rights reserved                            | -                                               | -                     |
| Löydös (Finland), through GBIF                               | Refused                  | Mostly CC BY-SA                                | -                                               | -                     |
| Birds of Ukraine, through GBIF                               | Refused                  | None stated                                    | -                                               | -                     |
| Museum collections, through GBIF                             | Refused                  | Often CC0                                      | Museums                                         | None: skins, eggs     |
| USGS and other datasets of aerial images                     | Refused                  | CC0 or CC BY                                   | Researchers                                     | None: from above      |
| MultimodalBirds and similar collections for machine learning | Refused                  | One license for photos of many people          | -                                               | -                     |
| Texas, Minnesota, Indiana, Oregon                            | Refused                  | Rights reserved or permission needed           | The agency                                      | -                     |
| Canadian federal agencies                                    | Refused                  | Crown copyright, or non-commercial             | The agency                                      | -                     |
| CalPhotos (University of California, Berkeley)               | Refused                  | Set by each photographer, permission needed    | The photographer                                | -                     |
| Ottenby Ringers' DigiGuide, Puget Sound wing collection      | Refused                  | CC BY-NC-SA, and none stated                   | Ringers, museum                                 | -                     |
| National Zoo (Smithsonian)                                   | Refused                  | CC0                                            | The zoo                                         | None: no waterfowl    |
| Avicommons, Openverse                                        | Not sources themselves   | Per photo                                      | -                                               | Search tools          |

Macaulay Library, eBird, and Audubon stay ruled out by `AGENTS.md`.

## Accepted Sources

### Artsobservasjoner, the Norwegian Species Observation Service (D-117)

- **What it is:** Norway's public portal for observations of nature, run by Artsdatabanken. Many North American sea ducks, loons, grebes, and auks live there too, and are the same species.
- **License:** the photographer picks one for each photo: CC BY 4.0, CC BY-SA, CC BY-NC-SA, or none ([announcement](https://artsdatabanken.no/Pages/231839)). Without a choice, all rights are reserved, so CC BY is always a choice somebody made. Both the page of the photo ([example](https://artsobservasjoner.no/Image/2465211)) and the data at GBIF state it. The license of the dataset covers the observations, not the photos.
- **Who names the species:** the observer. Then validators from nature organizations, among them the Norwegian Ornithological Society, and specialists check observations, first of all those of rare species ([quality checks](https://artsdatabanken.no//Files/37678), [presentation, 2020](https://www.gbif.no/events/2020/openpsd-slides/20200205-03-artsobservasjoner-toril-moen.pdf)). GBIF marks a checked observation as `validated`, and names the validator and what the check rests on: the photo (`Approved Media`), documents, a specimen, or only the report.
- **How far to trust it:** of 1,049 checked observations with open photos, 746 were approved from the photo by somebody who was not among the observers. Of the rest, 39 were approved by the photographer or another observer, 67 name no validator, and the others rest on documents, a specimen, or the report. The check covers the species, not sex, age, or plumage.
- **Programs:** GBIF passes on the records and photos ([dataset](https://www.gbif.org/dataset/b124e1e0-4755-430f-9eab-894f25a9b59c)) without an account. Its [image service](https://techdocs.gbif.org/en/openapi/images) passes on the photos, most of them 1,200 pixels wide, and asks programs to use one connection at a time. That gives about 80 photos a minute.
- **What it has:** 3,757 open photos were found for the species with gaps that live there, 1,464 of them validated. About 1,600 small copies from Norway, Denmark, and Estonia were looked at, and about 45 larger ones.

  | Gap                                       | Needed | Fitting photos, approved from the photo                                                                                                                                                                                                                                |
  | :---------------------------------------- | :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Steller's Eider, hens on the water        | 2      | 3: [Tore Vang](https://www.gbif.org/occurrence/5204259679), [Kjell Aga Ulvestad](https://www.gbif.org/occurrence/4065280521), [Pål A. Olsvik](https://www.gbif.org/occurrence/4131976236) (small)                                                                      |
  | Greater Scaup, hens in flight             | 2      | 2: [Eirik Wiik](https://www.gbif.org/occurrence/4437089564), [Atle Jektvik](https://www.gbif.org/occurrence/4974563153)                                                                                                                                                |
  | Yellow-billed Loon in flight              | 1      | 1: [Terje Hansen](https://www.gbif.org/occurrence/5149947602). A better one by [Per Morten Selle](https://www.gbif.org/occurrence/2627023106) was approved from documents                                                                                              |
  | Razorbill, young birds                    | 2      | 4: [Are Nakrem](https://www.gbif.org/occurrence/5841829459) ([second](https://www.gbif.org/occurrence/4416022773)), [Geir Maribu](https://www.gbif.org/occurrence/4416103151) ([second](https://www.gbif.org/occurrence/4416136674)), with small names in the pictures |
  | Red-breasted Merganser, drakes in eclipse | 3      | 2, still changing: [Line Eid](https://www.gbif.org/occurrence/4147982449), [Roar Ottesen](https://www.gbif.org/occurrence/3309995311)                                                                                                                                  |

- **What came of it (DD-6.4):** at full size, the photos in the table close two of these gaps:
  - The Steller's Eider by Kjell Aga Ulvestad has a small name in the picture, so the other two are used.
  - The Greater Scaup in flight are from October. Young birds look the same then, so the photos do not show whether these are hens.
  - The Razorbills of the table are full-grown birds in fall, whose age a photo does not show (D-088). A photo by [John Haugen](https://www.gbif.org/occurrence/4907882288) shows a young bird next to its parent, so one more is needed. In [another one](https://www.gbif.org/occurrence/3008228360), the young bird is too small.
  - The mergansers are still between plumages, like two photos that the packs have.
- **What it lacks:** no fitting photo was found of Horned, Eared, and Red-necked Grebes in flight, Steller's Eiders in eclipse or young, hens of scoters in flight, or young Long-billed Dowitchers. Common Goldeneyes in eclipse are there, but nobody has checked them.
- **Watch out for:** Green-winged Teal from Europe belong to the Eurasian form, whose drakes look different, and Muscovy Ducks there are domestic, so neither are used. Some photos were taken by somebody other than the person who uploaded them, which only a note says. The license is then not theirs to give, so these are left out. Others show the back of a camera, a drawing, or a chart of a sound.

### U.S. Geological Survey (D-118)

- **License:** each page says "Public Domain", or that some content has restrictions. The [credit policy](https://www.usgs.gov/information-policies-and-instructions/crediting-usgs) says that photos made by others can be under copyright.
- **Who names the species:** the title and caption, often by the biologist who took the photo.
- **Programs:** www.usgs.gov refuses programs, so somebody has to find the photos with a search engine or a browser. The files themselves are on a public storage site and load without limits.
- **What it has:** a few hundred photos of waterbirds, mostly from Alaska.
  - Red-faced Cormorants in flight (1 needed): [one by the agency](https://www.usgs.gov/media/images/red-faced-cormorant-western-aleutians) and [one by Sarah K. Schoen](https://www.usgs.gov/media/images/red-faced-cormorant-aleutian-islands). The first one closes the gap. The second shows only the outline of the bird.
  - Mottled Duck, drake on the water (1 needed): [a pair](https://www.usgs.gov/media/images/mottled-duck), credited to the Fish and Wildlife Service. The drake is in the pack, but the gap stays open, because nothing shows whether it is an adult.
  - Barrow's Goldeneye, hens in flight (2 needed): [a flock taking off](https://www.usgs.gov/media/images/numerous-barrows-goldeneye-taking-water). Two hens in it wait for players to name them. They do not close the gap, because [a study](https://pubs.usgs.gov/publication/70214033) found that experts got the age of 15% of the hens wrong in winter.
- **Watch out for:** some pages are wrong or say too little. An American Black Duck in flight has [a page without a license](https://www.usgs.gov/media/images/american-black-duck-anas-rubripes-0) and the copyright mark of a private photographer in the picture. The caption of the flock above says "Common Goldeneye", while its title and file name say Barrow's, as do the bills and heads of the birds. So every page needs a statement of its own, and the title, caption, file name, and field marks have to agree.

### Wikimedia Commons (D-111)

The file names for the last 12 species with gaps were read on 2027-01-01. Four photos could show a missing kind, but the image server refused to load them that day, so nobody has looked at them yet. All are CC BY 2.0 and not from an agency, so they would wait for players to name them.

- Tufted Duck, perhaps hens in flight in spring: [one by Jac. Janssen](https://commons.wikimedia.org/?curid=75076950) and [one by Bengt Nyman](https://commons.wikimedia.org/?curid=105577048)
- Mexican Duck with ducklings: [two](https://commons.wikimedia.org/?curid=82957706) [photos](https://commons.wikimedia.org/?curid=82957697) by Bettina Arrigoni

## Sources Without a Use Now

- **National Park Service:** [work of its employees](https://home.nps.gov/aboutus/disclaimer.htm) is in the public domain, and [NPGallery](https://npgallery.nps.gov/) states "Public domain" or a restriction for each photo. The statement is wrong for some: five photos of birds that were looked at are credited to the Macaulay Library, and more to private photographers. The photos for the gaps do not fit either. A [young Pigeon Guillemot](https://npgallery.nps.gov/GetAsset/eccc1f81-155d-4519-3eb8-a701ea0a9a79) names no photographer, and the Clapper Rails are drawings.
- **Bureau of Land Management:** [most of its content](https://www.blm.gov/info/notices/drctp-policy) is in the public domain, and it says so where it is not. Its bird photos are on Flickr.
- **Federal agencies on Flickr:** the pages state the license, such as [CC BY 2.0](https://www.flickr.com/photos/usfwsmtnprairie/8600071291) for a Ruddy Duck drake in flight by the Fish and Wildlife Service, and [public domain](https://www.flickr.com/photos/usfws_alaska/6728262129) for a Spectacled Eider. Flickr's [interface for programs](https://www.flickr.com/services/api/tos/) needs a key that belongs to a person's account. Its image server refused the computer that made this search, so no photo could be checked at full size. Many of these photos are on Wikimedia Commons too, which is approved.
- **NASA:** [not under copyright](https://www.nasa.gov/nasa-brand-center/images-and-media/) unless a credit names somebody else. The wildlife refuge around Kennedy Space Center gave about 65 photos of waterbirds, but of kinds that DuckDeck has. Press staff wrote the captions.
- **Forest Service, NOAA, Army Corps of Engineers:** public domain with exceptions ([NOAA](https://www.noaa.gov/noaa-collections/photo-library), [Forest Service](https://www.fs.usda.gov/photovideo)). A web search for the missing kinds found nothing.
- **Estonia:** [the photographers](https://elurikkus.ee/en/observations/faq) keep the rights to their photos, and about one in six is CC BY. Nobody is named who checks the species, so every photo would have to wait for players.
- **Small collections at GBIF:** [Birds of Ireland](https://www.gbif.org/dataset/81b551f9-3e4f-47b4-952e-56e870c1b363) (365 photos of common birds), Wingeds.World, Wings of the Steppe, and [Project Timberdoodle](https://www.gbif.org/dataset/3c12c56c-7766-47c8-b348-c63b39e79c8b) (15 photos of woodcock) have nothing for the gaps, and one author each.
- **California:** its site is ["in general" in the public domain](https://wildlife.ca.gov/Conditions-of-Use), but uses photos under copyright too. Only a photo credited to its own staff would count. None was found for a gap.

## Refused Sources

- **Arter.dk (Denmark):** nearly every photo is marked CC BY 4.0 at GBIF, and it has good photos of mergansers and grebes. But its [rules](https://om.arter.dk/vidensbase/bag-om-arter/regler-og-vilkar/) say that photos may be used only for the purpose of Arter, and that a private firm needs the photographer's permission. That contradicts CC BY, and `AGENTS.md` refuses unclear terms. The data does not say either who checked a species. Ask Arter first (see below).
- **Observation.org:** [experts check the records](https://www.gbif.org/dataset/8a863029-f435-446a-821e-275f4f641165), but nearly all photos are CC BY-NC-ND or stricter.
- **Datasets of aerial images:** the lead of DD-6.3, ["Images and annotations to automate the classification of avian species"](https://doi.org/10.5066/P9YL80R6) (CC0), shows Common Eiders, King Eiders, Long-tailed Ducks, scoters, and Buffleheads as small shapes from an airplane. The [Izembek Lagoon surveys](https://www.usgs.gov/data/counts-birds-aerial-photos-fall-waterfowl-surveys-izembek-lagoon-alaska-2017-2019) and the drone images of [waterbirds in New Mexico](https://zenodo.org/records/18317282) are alike.
- **Collections for machine learning:** [MultimodalBirds](https://zenodo.org/records/17633387) passes on photos from iNaturalist under one license, without the license of each photo.
- **States:** a state holds the copyright to its photos unless it says otherwise. [Texas](https://tpwd.texas.gov/site/policies/copyright-policy/) allows only non-commercial use, [Minnesota](https://www.dnr.state.mn.us/aboutdnr/disclaimers_and_policies.html) and [Indiana](https://www.in.gov/dnr/communications/photos/intellectual-property-use-rights-request-form) want to be asked, and [Oregon](https://www.dfw.state.or.us/images/photo_gallery/photo_gallery_terms_conditions.asp) says nothing about reuse. No state was found that publishes photos of birds under CC BY.
- **Canada:** federal works are under [Crown copyright](https://www.canada.ca/en/canadian-heritage/services/crown-copyright-request.html). [Hinterland Who's Who](https://www.hww.ca/terms-and-conditions/) allows only non-commercial use, and Birds Canada reserves all rights.
- **CalPhotos:** [programs may not search it](https://calphotos.berkeley.edu/use.html), and larger photos need permission.
- **Museums:** photos of skins, eggs, and wings, not of living birds. The [National Zoo](https://nationalzoo.si.edu/openaccess/search?page=0) has no waterfowl in its open collection.

## Search Tools

[Openverse](https://openverse.org) searches Flickr, Commons, and museums by license, but allows only a few searches a day without an account. [Avicommons](https://avicommons.org/) lists one photo per species. The license has to be checked at the source in both cases.

## People and Organizations to Ask

Nobody has been asked. DuckDeck needs CC BY or CC0, because it passes the photos on, and permission for DuckDeck alone is not enough.

| Who                                                           | Why                                                                                                                     |
| :------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| Arter.dk (Danish Environmental Protection Agency and museums) | Whether CC BY on its photos holds for everybody. Mergansers, Tufted Ducks, and grebes                                   |
| Texas Parks and Wildlife Department                           | Mottled Duck, Mexican Duck, Fulvous Whistling-Duck, Muscovy Duck, and Least Grebe: 12 of the 74 gaps. Perhaps rails too |
| Sea Duck Joint Venture (U.S. and Canadian agencies)           | Hens of scoters and goldeneyes in flight, and eiders in eclipse. Some of its photos come from federal staff             |
| State agencies with programs for Black and Yellow Rails       | Nearly nobody else photographs these birds, their young, or their flight                                                |
| Ducks Unlimited and Delta Waterfowl                           | Hens in flight, and drakes in eclipse                                                                                   |
