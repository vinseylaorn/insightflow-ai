# InsightFlow AI

Standalone bilingual business intelligence platform. Phases 1–6 include a local demo, accounts, retail analytics and the bilingual assistant. No Retail, POS or DMS database connection.

## ចាប់ផ្ដើមប្រើប្រាស់

1. ចូល [InsightFlow AI](http://localhost:3310) រួចចុច **Explore demo dashboard** ឬប្ដូរភាសាខ្មែរ ហើយចុច **បើកផ្ទាំងទិន្នន័យគំរូ**។ គណនីគំរូមិនត្រូវការពាក្យសម្ងាត់ទេ។
2. ជ្រើសសាខា ប្រភេទទំនិញ ថ្ងៃ និង USD ឬ KHR។ ការប្ដូររូបិយប័ណ្ណជ្រើសតែប្រតិបត្តិការក្នុងរូបិយប័ណ្ណនោះ។ ថ្ងៃនេះក្នុង demo គឺថ្ងៃដែលបង្កើតទិន្នន័យដំបូង។
3. ចុច **AI Assistant** ឬរូបផ្កាយខាងស្ដាំក្រោម។ សាកសួរ «បង្ហាញក្រាហ្វការលក់ ៧ ថ្ងៃចុងក្រោយ» ឬ «តើផលិតផលណាលក់ដាច់ជាងគេ?»។ Mock ឆ្លើយតាមក្បួនជាមួយទិន្នន័យគំរូ។ ប៊ូតុង PDF បើកប្រអប់បោះពុម្ព។ ជ្រើស Save as PDF។
4. ចុចរូបគណនីដើម្បីចាកចេញ។ ប្រវត្តិសំណួរគំរូ និងក្រាហ្វរក្សាទុកមានសុពលភាពក្នុងសម័យប្រើប្រាស់នេះ។ ក្រាហ្វលើ Dashboard គណនាឡើងវិញតាមតម្រងបច្ចុប្បន្ន។

### Development accounts

Newly registered accounts own an empty business. Use the demo for populated charts. Register an address with a password of at least 12 characters. External email is off. To read a single-use local verification code, run the command below with your registered address, then paste the code into the verification form within 20 minutes. The reset command applies after requesting a password reset. Treat both codes as secrets. The local mailbox is lost on container replacement.

```sh
docker compose exec -T backend python -m app.mailbox verify you@example.com
docker compose exec -T backend python -m app.mailbox reset you@example.com
```

Use Settings to add businesses, branches, assign verified members by email or configure an authenticator. Demo access cannot modify account security or team grants. Use a separate development origin if other applications use the same cookie names. When changing the web port set WEB_ORIGINS in .env to the exact comma-separated origins including scheme and port. Use the same host consistently for a session.

### Optional OpenAI

Without both OPENAI_MODEL and OPENAI_API_KEY, development uses the visible local rules provider. For live testing set both only in the private root .env and run `docker compose up -d --no-deps backend`. Live calls may cost money. Configure INPUT_PRICE and OUTPUT_PRICE as USD per million tokens from the account's current rate card to record a simple estimate. Omitted rates give null. Do not send customer details in questions. See [assistant design](docs/ai-assistant.md). No key is required for the demo.

## Design index

- [Requirements and use cases](docs/requirements.md) · [Architecture](docs/architecture.md) · [ERD and database specification](docs/database.md)
- [API](docs/api.md) · [Metrics](docs/metrics.md) · [UI design system](docs/ui-design-system.md) · [Security](docs/security.md)
- [Assistant](docs/ai-assistant.md) · [Machine learning](docs/machine-learning.md) · [Integration](docs/data-integration.md) · [Reports](docs/reports.md)
- [Deployment and backup](docs/deployment.md) · [Roadmap](docs/development-roadmap.md) · [Progress](docs/progress.md) · [រៀន Python](docs/python-learning-kh.md)

## macOS · ដំណើរការលើម៉ាស៊ីនផ្ទាល់ខ្លួន

ត្រូវមាន Docker Desktop កំពុងដំណើរការ។ ជំហានខាងក្រោមប្រើ Compose v2.40 និង OpenSSL។ មិនចាំបាច់បើក PostgreSQL របស់ macOS ទេ។ ប្រសិនបើ Docker Desktop មិនទាន់មាន សូមដំឡើងពី [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/) ហើយបើកកម្មវិធីជាមុន។

1. ចូលទៅក្នុងថតគម្រោងថ្មី។ ពិនិត្យថា Docker daemon ឆ្លើយតប។

```sh
cd ~/Documents/GitHub/insightflow-ai
docker version
docker compose version
```

2. បង្កើត .env ជាមួយពាក្យសម្ងាត់ចៃដន្យ។ Script នេះរក្សាឯកសារដែលមានស្រាប់។ រក្សាពាក្យសម្ងាត់ដដែលពេលប្រើ volume ដដែល។ កុំចម្លង .env ពីគម្រោងផ្សេង។

```sh
sh infrastructure/init-env.sh
docker compose config --quiet
docker compose pull postgres redis
docker compose build backend frontend
docker compose up -d --wait --wait-timeout 150 --pull never
```

3. ពិនិត្យសេវាទាំងប្រាំមួយ។ ការតេស្តទិន្នន័យប្រើតារាងបណ្ដោះអាសន្ន ហើយលុបចោលប្រតិបត្តិការនោះដោយ ROLLBACK។

```sh
docker compose ps
sh infrastructure/smoke.sh
curl -fsS http://127.0.0.1:8310/health
curl -fsS http://127.0.0.1:8310/ready
curl -fsS http://127.0.0.1:3310/api/status
```

4. បើក [Dashboard](http://127.0.0.1:3310), [ទំព័រស្ថានភាព](http://127.0.0.1:3310/status) និង [Swagger](http://127.0.0.1:8310/docs)។ សាកល្បងជ្រើសភាសាខ្មែរ ប្ដូរពណ៌ផ្ទៃ និងចុចប៊ូតុងពិនិត្យម្ដងទៀត។ ទំព័រពិនិត្យ web, API, PostgreSQL និង Redis រៀងរាល់ ៣០ វិនាទី។ ពិនិត្យ worker និង Beat តាម Compose។

5. បញ្ឈប់ ឬបើកឡើងវិញដោយរក្សាទិន្នន័យ។

```sh
docker compose stop
docker compose up -d --wait --pull never
```

បើ port ជាន់គ្នា កែ WEB_PORT និង API_PORT ក្នុង .env រួចដំណើរការ docker compose up ម្ដងទៀត និងប្រើលេខ port ថ្មី។ បើមានកំហុស សូមពិនិត្យ logs មុនពេលប្ដូរការកំណត់។ កុំប្រើ down -v លើទិន្នន័យដែលត្រូវរក្សា។

```sh
docker compose logs --tail 60 backend postgres redis
docker compose exec -T backend alembic current --check-heads
```

## Local checks for contributors

Docker is sufficient to run the application. Optional host testing requires Node 24, npm 11, uv and Python 3.12. On Homebrew macOS with Chrome already installed, run the following from the project root. Skip installation of tools already present.

```sh
brew install uv node@24
export PATH="$(brew --prefix node@24)/bin:$PATH"
uv python install 3.12
cd backend
uv sync --locked
uv pip check
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy app tests
uv run --locked pytest -q
cd ../frontend
npx --yes npm@11.21.3 ci --strict-peer-deps --engine-strict
npm run lint
npm run typecheck
npm run build
CHROME_CHANNEL=chrome npm run test:e2e
```

If Chrome is unavailable, use `npx playwright install chromium` then `npm run test:e2e`. Set TEST_URL if the web port changed. For UI development run `cp -n .env.example .env.local` inside frontend then `npm run dev`. The development server uses port 3000 and the running Compose API. Rebuild the relevant image after editing containerized code. Backend, worker and Beat share one image. Backend startup applies Alembic migrations and seeds a single demo in development. The host backend example is only for a separately provisioned, dedicated InsightFlow database and Redis. Never point it at a business database.

## Compatibility and boundaries

- Runtime lines are Python 3.12, PostgreSQL 18, Redis 7.4 and Node 24. See backend/uv.lock and frontend/package-lock.json for the actual resolved versions. Use the [Next.js prerequisites](https://nextjs.org/docs/app/getting-started/installation) and [uv Docker guide](https://docs.astral.sh/uv/guides/integration/docker/) when updating images. Re-resolve and test both architectures before publishing to GHCR.
- Backend packages under app/ separate transport, settings, data access, probes and workers. Empty domain packages reserve the requested boundaries for later phases. frontend/src contains the status route, UI, messages and schema validation. infrastructure contains setup and checks. See docs/progress.md for results.
- The Postgres initialization account owns only this local cluster. Redis is private to the Compose network. Local credentials, development docs and automatic migrations are for isolated development. No external messages, real customer records or ML models are provisioned. The production overlay only previews private ports and environment flags. Do not deploy it.
