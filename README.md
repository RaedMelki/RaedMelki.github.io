# Portfolio · Raed Melki (v2, 3D server room)

Personal portfolio of Raed Melki, Master's student in Systems and Network Administration and Security (ISMAIK).
Hand-written static site: HTML, CSS and JavaScript, with a local copy of Three.js for the 3D scene. No framework, no build step, no trackers, no external requests.

## What it does

- **Desktop:** a full-screen 3D server room (Three.js primitives only) behind the content. Scrolling moves the camera through six chapters: home, terminal, Windows Server infrastructure, Linux labs, stack, contact.
- **Colour system:** one accent per chapter (cyan, emerald, azure, amber, violet, coral), shared by the page and the matching 3D zone; bloom glow, zone lights, pulse rings, scanner beam and floating particles.
- **Interactive parts:** typed terminal, Hyper-V Replica failover simulation, Ansible playbook simulation (both clearly labelled as simulations and reflected in the 3D scene), hover inspector, traffic and lighting toggles, copy-email button, downloadable CV (FR and EN PDF, `docs/`) and proof documents for each training badge (`docs/justificatifs/`, thumbnails in `img/proofs/`).
- **Tested labs portfolio** (Stack chapter): one row per lab with its status: verified on my laptop, tested in CI or in containers, original lab, and what is still to do.
- **Mobile (≤ 900 px):** stacked cards with a bottom tab bar. Three.js is only downloaded if the visitor taps "Labo 3D".
- **Fallbacks:** without WebGL a static grid background is shown; `prefers-reduced-motion` turns off the animations; without JavaScript the page is still readable (in French).
- **Languages:** French by default, English with the FR/EN button (or `?lang=en`). Both languages live in `index.html`.

## Structure

```
index.html                  content (FR + EN)
css/style.css               styles (desktop + mobile)
css/fonts.css               self-hosted fonts (IBM Plex Sans/Mono, Instrument Serif · SIL OFL 1.1)
js/main.js                  language, chapters, terminal, simulations, copy buttons
js/scene.js                 3D server room (ES module)
docs/                       CV PDFs (FR, EN) and proof PDFs (justificatifs/)
vendor/three/               Three.js r187 (MIT), minified copy, plus the bloom post-processing addons
fonts/  img/  404.html  .nojekyll
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(ES modules do not load from `file://`, so use a local server.)

## Publish on GitHub Pages

1. Create a public repository named `RaedMelki.github.io` and push these files to `main`.
2. Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. The site is served at `https://raedmelki.github.io/`.
