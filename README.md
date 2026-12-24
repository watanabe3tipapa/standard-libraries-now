[![standard-libraries-now](assets/banner.svg)](https://github.com/watanabe3tipapa/standard-libraries-now)

<!-- badges -->
[![Deployment](https://img.shields.io/github/deployments/watanabe3tipapa/standard-libraries-now/github-pages)](https://github.com/watanabe3tipapa/standard-libraries-now/deployments)

[English](README.md) | [日本語](README_ja.md)

# standard-libraries-now

A daily-updated index of standard libraries for Node.js, Python, Rust, Go, Tauri, MoonBit, Blood, PHP, and Ruby. The data is crawled automatically every morning and published as a static site.

Live site: https://watanabe3tipapa.github.io/standard-libraries-now/

## Table of contents

- About
- Features
- Supported languages
- Live preview
- Repository structure
- Installation
- Usage
- Contributing
- Development & maintenance
- License
- Contact

## About

standard-libraries-now provides a consolidated, daily-refreshed listing of standard libraries across multiple languages. The project publishes the collected data as a static website.

## Features

- Daily crawling — GitHub Actions runs at 5:00 JST and refreshes the library data automatically
- Contains entries for 9 languages (Node.js / Python / Rust / Go / Tauri / MoonBit / Blood / PHP / Ruby) and 998 modules (as of 2026-12-24)
- Single-page drill-down UI — expand language → category → module, implemented using native HTML `<details>` / `<summary>` (no JavaScript)
- Neo Brutalism design — flat cards, thick black borders, and neon accents

## Supported languages

| Language | Modules | Version (2026-12-24) | Data source |
| --- | ---: | --- | --- |
| Blood | 66 | 0.0.21 | `anomalyco/blood` `std/` directory (GitHub API) |
| Go | 248 | 1.26.2 | `go list std` |
| MoonBit | 122 | 0.1.20261223 | mooncakes.io `module_index.json` (`moonbitlang/core`) |
| Node.js | 58 | 26.15.1 | <https://nodejs.org/api/> |
| PHP | 82 | 8.6.1 | php.net manual, extension membership list |
| Python | 316 | 3.15.3 | <https://docs.python.org/3/py-modindex.html> |
| Ruby | 53 | 4.0.10 | <https://docs.ruby-lang.org/en/> standard library list |
| Rust | 42 | 1.100.1 | <https://doc.rust-lang.org/std/> |
| Tauri | 11 | 2.13.0 | `@tauri-apps/api` npm package |
| **Total** | **998** | | |

## Live preview

![Screenshot](assets/IMGSS.jpg)

Visit the live site: https://watanabe3tipapa.github.io/standard-libraries-now/

## Repository structure (selected)

The repository includes the following top-level items (selection):

- assets/ — banner and screenshot images used by the READMEs
- crawler/ — per-language crawlers under `src/<language>/` (nodejs, python, rust, go, tauri, moonbit, blood, php, ruby)
- site/ — Astro static site source (single-page UI in `src/pages/index.astro`)
- data/ — generated JSON, one file per language (`nodejs.json`, `python.json`, …)
- .github/workflows/crawl-and-deploy.yml — daily crawl → commit data → build → GitHub Pages deploy
- package.json — project scripts (see Installation / Usage)

## Installation

Clone the repository and install dependencies for the crawler and site:

```bash
# Clone the repository
git clone https://github.com/watanabe3tipapa/standard-libraries-now.git

# Install crawler dependencies
cd crawler
npm install

# Install site dependencies
cd ../site
npm install
```

## Usage

The top-level package.json provides three scripts that coordinate the pipeline:

```bash
# Run the full pipeline (crawl + build)
npm run run

# Crawl all languages only
npm run crawl

# Build the static site only
npm run build
```

(The above scripts invoke commands in the crawler/ and site/ subfolders.)

## Contributing

Contributions are welcome. A suggested flow:

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Development & maintenance

- Every day at 5:00 JST, GitHub Actions runs all crawlers (`npm run crawl:all` in `crawler/`), commits any `data/*.json` changes as `chore: update library data`, rebuilds the Astro site, and deploys it to GitHub Pages. The workflow can also be triggered manually (`workflow_dispatch`).
- Crawlers fail loudly on unexpected upstream changes (missing sections, empty results) and never overwrite the previous JSON with an empty result.
- Background and design decisions are recorded in [PLAN.md](PLAN.md) and [DEV-MEMO.md](DEV-MEMO.md); deployment status is visible via the repository deployment badge above.

## License

License not yet specified.

## Contact

Repository: https://github.com/watanabe3tipapa/standard-libraries-now

Homepage: https://watanabe3tipapa.github.io/standard-libraries-now/
