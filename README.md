# Cloud Architecture Designer

Turn a business use case into a cloud architecture you can take to your team. Describe what the business needs in plain words, answer a few questions, and get:

- the **components** and the matching services on **Microsoft Azure, AWS, Google Cloud or a portable open source stack**, with the reason each one is there
- an **architecture diagram** (SVG and Mermaid)
- the **key decisions** as architecture decision records: hosting, data, messaging, resilience, identity, tenancy, migration, devices and AI
- **availability and recovery targets** (99.9, 99.95 or 99.99 percent, with recovery time and data loss)
- **security controls**, including PCI DSS, HIPAA, GDPR, SOC 2 and data residency
- a **Well-Architected review** across reliability, security, cost, operations, performance and sustainability
- **cost drivers and saving levers**, **risks**, and **delivery phases**
- an **avoid list** of services that are retired, retiring or closed to new customers on your chosen cloud

**Use it now:** https://azcloudops.github.io/cloud-architecture-designer/

Free and open source (MIT). It runs entirely in your browser: no account, no tracking, no AI calls, and nothing you type is sent anywhere.

![Cloud Architecture Designer](docs/images/screenshot.png)

## Twelve business use cases

| Use case | Typical pattern |
|---|---|
| Customer-facing web app or portal | Layered web application |
| Online store | Web store with asynchronous order processing |
| APIs for partners and mobile apps | API-first backend behind a gateway |
| Multi-tenant SaaS product | Multi-tenant SaaS with a shared control plane |
| Internal business app for employees | Private line-of-business application |
| Data platform, reporting and dashboards | Lakehouse with governed self-service BI |
| Real-time events and streaming | Event streaming with hot and cold paths |
| Connect business systems (ERP, CRM, SaaS) | Event-driven integration hub |
| Connected devices and sensors | Device telemetry pipeline with hot and cold paths |
| Batch and document processing | Queue-based batch processing |
| Move existing applications to the cloud | Rehost first, then modernize |
| Add AI to a product or process | Application with a grounded AI feature (hands off to the [AI Solution Blueprint](https://azcloudops.github.io/ai-solution-blueprint/)) |

Missing one? [Suggest a new use case](https://github.com/azCloudOps/cloud-architecture-designer/issues/new?template=use-case.yml).

## Command line

Needs Node.js 20 or later. No dependencies.

```bash
npx github:azCloudOps/cloud-architecture-designer list
npx github:azCloudOps/cloud-architecture-designer analyze "We sell furniture online across Europe with card payments and Black Friday peaks"
npx github:azCloudOps/cloud-architecture-designer example ecommerce --platform aws > answers.json
npx github:azCloudOps/cloud-architecture-designer design answers.json --format md > architecture.md
```

Formats: `md` (design document), `json` (architecture spec), `adr` (decision records), `mermaid`, `svg`. Keep `answers.json` next to your code and regenerate the design after each quarterly update.

## Updates every quarter

Cloud services are renamed, launched and retired all the time. A release ships on the **first Tuesday of January, April, July and October**, with every service name reviewed and the accepted feedback from the quarter. The next one is **April 6, 2027**. Urgent corrections, such as a service retirement, ship as soon as they are confirmed.

- Quarterly releases are patch versions (1.0.1, 1.0.2, ...) for data updates and fixes, or minor versions when they add features.
- See [ROADMAP.md](ROADMAP.md) for what is planned and [CHANGELOG.md](CHANGELOG.md) for what changed.
- Watch the repository (Custom, then Releases) to get notified.

## Feedback

Every suggestion is read and triaged in the quarterly review.

- In the tool, use **Suggest an improvement**. It opens a pre-filled GitHub issue; nothing is sent until you submit it.
- [Correct a service](https://github.com/azCloudOps/cloud-architecture-designer/issues/new?template=correction.yml): renamed, retired or wrong. Please include a link to the provider's documentation.
- [Feedback or idea](https://github.com/azCloudOps/cloud-architecture-designer/issues/new?template=feedback.yml)
- [Questions and design discussions](https://github.com/azCloudOps/cloud-architecture-designer/discussions)

## How it works

The designer is a rules engine, not a language model. `data/catalog.json` holds the capabilities, the service for each cloud, the use cases, availability tiers, compliance controls and retirements. `src/designer.js` picks the components for your answers, maps them to your cloud and writes the decisions, controls and review. Same answers, same design, every time.

```
data/catalog.json      Capabilities, services per cloud, use cases, retirements and sources
src/designer.js        Design engine and exports (Markdown, JSON, ADR, Mermaid, SVG)
site/                  The web page (body, app and shared styles)
bin/cad.js             Command line
scripts/build.mjs      Builds dist/ for GitHub Pages
test/                  Tests (node --test)
```

```bash
npm test         # run the tests
npm run build    # build dist/index.html
```

## Good to know

- This is a starting design, not a certified architecture. Review it with your architects, security and finance teams.
- Service names marked **verify** change often. Confirm the name, status and regional availability before you build.
- The tool shows cost drivers, not prices. Price the design in your provider's calculator with your own agreement.
- Compliance controls are design inputs, not certification.

## Part of azCloudOps

- [azCloudOps Toolkit](https://azcloudops.github.io/toolkit/): Cloud AI Service Map, Workload Identity Federation Builder and the Autonomous Multi-Agent Utility System for Unified Knowledge
- [AI Solution Blueprint](https://azcloudops.github.io/ai-solution-blueprint/): design an AI solution from idea to production
- [azcloudops.org](https://azcloudops.org)

Maintained by Manoj Annavajjala as an independent, noncommercial project. MIT License.
