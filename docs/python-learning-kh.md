# រៀន Python ជាមួយ InsightFlow AI

## Phase 1 · ការរចនាប្រព័ន្ធ

Python package គឺជាក្រុម module ដែលទាក់ទងគ្នា។ ឧទាហរណ៍ analytics គណនាលទ្ធផល ហើយ ai យកលទ្ធផលដែលបានផ្ទៀងផ្ទាត់ទៅពន្យល់។ ការបំបែកនេះជួយឱ្យរបាយការណ៍ និងចម្លើយ AI ប្រើរូបមន្តដូចគ្នា។

Type hint ដូចជា `cost: Decimal | None` ប្រាប់អ្នកអាន និងឧបករណ៍ពិនិត្យថា ថ្លៃដើមអាចជាចំនួនទសភាគ ឬអាចបាត់។ ត្រូវពិនិត្យ `cost is None` ព្រោះ `Decimal("0")` មានន័យថាថ្លៃដើមសូន្យពិតៗ។ លំហាត់សម្រាប់ Phase 5 គឺយកឧទាហរណ៍ក្នុង [metrics](metrics.md) មកគណនាដោយដៃ។ បើដកថ្លៃដើមចេញ តើអាចបង្ហាញប្រាក់ចំណេញបានទេ?

Dependency injection មានន័យថា function ទទួលអ្វីដែលវាត្រូវការពីខាងក្រៅ។ យើងអាចផ្ដល់ repository សម្រាប់តេស្តជំនួសការភ្ជាប់ទិន្នន័យពិត។ Repository ទទួលបន្ទុកអាន និងសរសេរទិន្នន័យ។ Service ពិនិត្យសិទ្ធិ និងអនុវត្តច្បាប់អាជីវកម្ម។

## Phase 2 · ពី HTTP request ទៅ PostgreSQL និង Redis

1. **Settings និង type hints** — ក្នុង `backend/app/core/config.py` ថ្នាក់ Settings ទទួលតម្លៃពី environment ហើយ Pydantic ពិនិត្យប្រភេទ និងដែនកំណត់។ `SecretStr` ជួយលាក់ពាក្យសម្ងាត់ពេលបង្ហាញ object។ វាមិនអ៊ិនគ្រីបទិន្នន័យនៅលើ disk ទេ។ `@lru_cache` ឱ្យ process មួយប្រើការកំណត់ដដែលឡើងវិញ។ ពេលកែ .env ត្រូវបង្កើត container ឡើងវិញដើម្បីអានតម្លៃថ្មី។
2. **Factory និង dependency injection** — `create_app()` នៅក្នុង `app/main.py` បង្កើត FastAPI។ ពេលដំណើរការពិត វាបង្កើត Runtime។ ពេលតេស្ត យើងបញ្ចូល FakeProbes ដើម្បីកំណត់ដោយខ្លួនឯងថា database ឬ cache ឆ្លើយតបឬអត់។ `Protocol` បញ្ជាក់ថា object ត្រូវមាន method អ្វីខ្លះ ដោយមិនបង្ខំឱ្យវាស្នងពី class តែមួយ។
3. **async និង await** — ក្នុង `app/services/readiness.py` ការហៅ `await asyncio.gather(...)` អនុញ្ញាតឱ្យការត្រួតពិនិត្យ Redis និង PostgreSQL រង់ចាំចម្លើយស្របពេលគ្នា។ `asyncio.timeout(3)` កំណត់ពេលរង់ចាំ។ បើ check មួយបរាជ័យ អ្នកនៅតែឃើញលទ្ធផលមួយទៀត។ ការងារគណនាធ្ងន់ដូចជាបង្រៀនម៉ូដែលនឹងត្រូវបញ្ជូនទៅ worker។
4. **ការគ្រប់គ្រងធនធាន** — `async with` ក្នុង `app/database/runtime.py` ប្រគល់ connection ទៅ pool វិញ ទោះបីមាន exception ក៏ដោយ។ ក្នុង lifespan កូដមុន `yield` រៀបចំធនធាន។ ផ្នែក `finally` បិទ connection ពេលកម្មវិធីឈប់។
5. **Migration និង transaction** — Alembic កត់ revision នៅក្នុង alembic_version។ Phase 2 បង្កើតតែកំណែគោល ដើម្បីឱ្យ API ដឹងថា database រួចរាល់។ តេស្ត `infrastructure/smoke.sh` ប្រើ BEGIN, CREATE TEMP TABLE, INSERT, SELECT ហើយ ROLLBACK។ ការសរសេរនេះមិនបន្សល់ទិន្នន័យលក់ទេ។
6. **ការសរសេរតេស្ត** — `@pytest.mark.parametrize` រត់ test function ដដែលជាមួយ input ចំនួនបួនគូ។ ពាក់ព័ន្ធនឹង database និង cache ដែលអាចដំណើរការ ឬបរាជ័យ។ លំហាត់៖ ចូលក្នុង backend រួចរត់ `uv run --locked pytest -v -k readiness`។ សង្កេតគូដែលទទួល 200 និងគូដែលទទួល 503។

### កំហុស និងដំណោះស្រាយ

- ពេល sandbox រារាំងការប្រើ Docker socket, DNS និង Chrome ត្រូវប្រើការអនុញ្ញាតសម្រាប់តែការងារនោះ។ មិនចាំបាច់ប្ដូរសិទ្ធិជាសកលទេ។
- Ruff រាយការណ៍ E501 ពេលបន្ទាត់កូដវែងពេក។ ក្រោយរត់ `ruff format` និង `ruff check` ម្ដងទៀត កំហុសនេះបានបាត់។
- Starlette ព្រមានថា TestClient ប្រើ httpx ចាស់។ យើងបានប្ដូរ dependency សម្រាប់តេស្តទៅ httpx2 តាមការណែនាំក្នុង package របស់ Starlette រួចពិនិត្យ lock file និងរត់តេស្តឡើងវិញ។
- បើ /health ឆ្លើយ 200 ប៉ុន្តែ /ready ឆ្លើយ 503 សូមមើល postgres និង redis ក្នុង JSON។ ប្រសិនបើ postgres បង្ហាញ unavailable ពិនិត្យទាំងការតភ្ជាប់ និង revision។ កុំប្ដូរ database ទៅប្រព័ន្ធ Retail ដើម្បីដោះស្រាយបញ្ហានេះ។

## Phase 3 · គណនី និងសិទ្ធិ

FastAPI ប្រើ Depends ដើម្បីរកអ្នកប្រើពី cookie មុនពេលអានទិន្នន័យ។ ក្នុង app/services/access.py កូដ Scope.allowed() ប្រៀបធៀបសាខាដែលស្នើជាមួយសាខាដែលគណនីមានសិទ្ធិ។ បើមិនត្រូវគ្នា វាឆ្លើយ 403។ @dataclass(frozen=True) ជួយកុំឱ្យកែបរិបទសិទ្ធិដោយចៃដន្យ។ Token ចាស់អាចប្ដូរថ្មីបានតែមួយដង។ បើមានការប្រើម្ដងទៀត គ្រួសារ token នោះត្រូវបានដកហូត។

កំហុសលើ Mac គឺ SQLAlchemy ខ្វះ greenlet ពេលធ្វើការជាមួយ async។ យើងជ្រើស sqlalchemy[asyncio] និងកែ cache សាកល្បងឱ្យ get ជា async ដូច Redis ពិត។ សាករត់ uv run pytest tests/test_accounts.py -v ក្នុង backend។

## Phase 4 · បង្កើតទិន្នន័យគំរូ

random.Random(7284) បង្កើតចំនួនចៃដន្យតាមលំដាប់ដែលអាចធ្វើឡើងវិញបាន បើថ្ងៃគោលដូចគ្នា។ app/seed.py ប្រើ loop បង្កើតប្រតិបត្តិការតាមថ្ងៃ ហើយសរសេរជាក្រុមក្នុង transaction តែមួយ។ ការចាប់ផ្ដើមឡើងវិញរកឃើញគណនីគំរូ ហើយមិនបញ្ចូលជាន់គ្នា។ ពេល PostgreSQL រាយការណ៍ DuplicateTable យើងរកឃើញថា unique constraints ពីរមានឈ្មោះស្ទួន។ ការប្រើ column_0_N_name បញ្ចូលឈ្មោះជួរឈរទាំងអស់។ npm ចាស់ក៏បានបង្កើត lock file មិនគ្រប់។ យើងប្រើ npm 11.21.3 ហើយផ្ទៀងផ្ទាត់ដោយ npm ci។

## Phase 5 · គណនាតាម Ledger

ក្នុង app/analytics/engine.py យើងប្រើ Decimal សម្រាប់ទឹកប្រាក់ និង set សម្រាប់រាប់លេខវិក្កយបត្រដោយមិនស្ទួន។ ទំនិញពីរមុខក្នុងវិក្កយបត្រតែមួយចូលក្នុងចំណូលទាំងពីរ ប៉ុន្តែចំនួនវិក្កយបត្រនៅតែ ១។ បើលក់ ១៨ ដុល្លារ សង ៩ ដុល្លារ ថ្លៃដើមនៅសល់ ៤ និងចំណាយ ៣ ប្រាក់ចំណេញសុទ្ធស្មើ ២ ដុល្លារ។ បើមិនដឹងថ្លៃដើម លទ្ធផលគឺ None។ សាករត់ uv run pytest tests/test_sales.py -v។

## Phase 6 · របៀបដែល Python ឆ្លើយសំណួរ

ឧទាហរណ៍ «បង្ហាញក្រាហ្វការលក់ ៧ ថ្ងៃចុងក្រោយ»។

1. Ask ពិនិត្យសំណួរ និង filters។ ក្រោមការកំណត់ auto កូដពិនិត្យអក្សរខ្មែរ ហើយប្ដូរលេខ ៧ ទៅ 7 សម្រាប់ការស្វែងរកក្នុង Mock។
2. Provider ជា Protocol ដែលកំណត់ថាគ្រប់ provider ត្រូវមាន method select។ LocalDemo ស្វែងរកពាក្យគន្លឹះ។ OpenAIProvider ប្រើ structured function calling ពេលកំណត់ key និង model។
3. Plan ជា Pydantic model។ Literal អនុញ្ញាតតែឈ្មោះ tool ដែលស្គាល់ ហើយ extra="forbid" បដិសេធ fields លើស។ ឧទាហរណ៍ provider មិនអាចបញ្ចូល business_id ថ្មីដោយខ្លួនឯងបានទេ។
4. មុនគណនា Scope.allowed() ពិនិត្យសិទ្ធិម្ដងទៀត។ ពេលគណនាចំនួន ៧ ថ្ងៃ ត្រូវរាប់ថ្ងៃនេះផង ដូច្នេះដក timedelta(days=6)។ ទឹកប្រាក់គណនានៅ backend។ សាកប្រៀបធៀបចំណូលសរុបជាមួយ Dashboard នៅតម្រងដូចគ្នា។
5. AsyncIterator និង yield ផ្ញើចម្លើយដែលផ្ទៀងផ្ទាត់រួចជាផ្នែកតូចៗ។ បន្ទាត់ចុងក្រោយមានទិន្នន័យក្រាហ្វ។ JavaScript ពិនិត្យ Zod ម្ដងទៀតមុនគូរ ECharts។ ពេលចុចរក្សាទុក យើងរក្សាវិធីគណនា ហើយគណនាឡើងវិញពេលតម្រងប្ដូរ។

សាកល្បងក្នុង backend ដោយរត់ `uv run --locked pytest -v tests/test_assistant.py`។ ប្រសិនបើ provider ផ្ញើ JSON ខុស ឬបាត់ការតភ្ជាប់ តេស្តរំពឹង HTTP 502 ឬ 503។ ប្រព័ន្ធមិនបង្កើតចំនួនទឹកប្រាក់ជំនួសទេ។
