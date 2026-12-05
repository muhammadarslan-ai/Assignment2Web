# E-commerce user registration API

## Run locally

Start PostgreSQL with Docker:

```sh
docker run --name ecommerce-postgres -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=ecommerce_test -p 5432:5432 -d postgres:16
```

Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell), then install dependencies and run the integration tests:

```sh
cp .env.example .env
npm install
npm test
```

Start the API with `npm start`; registration is available at `POST /users`.

## Continuous integration

The GitHub Actions workflow runs on every push. It starts a PostgreSQL 16 service,
sets up Node.js 20, installs dependencies, and runs the same integration tests
against that database.
