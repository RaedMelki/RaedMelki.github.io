# Portfolio · Raed Melki

Personal portfolio of Raed Melki, second-year Master's student in Systems and Network Administration and Security (ISMAIK), published with GitHub Pages at https://raedmelki.github.io/.
Hand-written static site: HTML, CSS and JavaScript. No framework, no build step, no trackers, no external requests.

## Pages

- `/` — the main portfolio: projects with their pipeline, details, tools and code links, background timeline, experience and education, training and badges with proof documents, skills, contact.
  - **Firewall tester** (hero): pick a source zone, destination and service; the decision follows the rules of `05-network-segmentation-firewall/firewall/nftables.nft` in the labs repository, and the 17 flows of its automated test give the same verdicts.
  - **Monitoring simulation**: stop the web site, try SSH passwords, damage the backup or skip time; alerts use the thresholds of `06-monitoring-alerting-backup` (Prometheus and Loki rules, Alertmanager routing).
  - **Where I used it**: the skills cloud is built from the `data-tools` list of each project.
  - `?view=3d` redirects to the 3D room.
- `/3d/` — the 3D server room (Three.js, vendored in `3d/vendor/three/`), the previous version of the site.

Both pages are in French by default, English with the FR/EN button or `?lang=en`; the choice is shared between them.

## Structure

```
index.html              main page (FR + EN)
assets/site.css         styles
assets/site.js          language, copy buttons, firewall tester, monitoring simulation, skills cloud
3d/                     3D server room (index.html, css/, js/, vendor/three/)
docs/                   CV PDFs (FR, EN) and proof documents (docs/justificatifs/)
img/                    photo, project screenshots (from the labs repository), proof thumbnails, 3D preview
fonts/                  self-hosted IBM Plex Sans, Sans Condensed, Mono, Instrument Serif (SIL OFL 1.1)
404.html                not-found page
```

Paths under `docs/` are stable: the CVs link to `docs/justificatifs/Cisco_CCNA_SRWE.pdf`.

## Run locally

Any static server works, for example `python -m http.server 8000`, then open http://localhost:8000/.
The 3D page needs a server (ES modules); opening the file directly does not load it.

## Licences

Code: personal portfolio, all rights reserved. Three.js: MIT (`3d/vendor/three/LICENSE`). Fonts: SIL Open Font License 1.1 (`fonts/LICENSE.txt`).
