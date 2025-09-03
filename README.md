# Log Dashboard

NestJS dashboard for PostgreSQL logs.

## Setup

```bash
npm install
cp .env.example .env
# edit .env with database credentials
psql -f sql/setup.sql
npm run build
npm run start:prod
```

The dashboard is served at `GET /dash`.

## Security

Basic security via Helmet and compression is enabled. Placeholders for future OIDC/Keycloak integration are provided in `.env.example`.
