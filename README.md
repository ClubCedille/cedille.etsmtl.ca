# Site web du club CEDILLE

[![Argo CD status](https://argocd.etsmtl.club/api/badge?name=cedille-shared&showAppName=true)](https://argocd.etsmtl.club/applications/cedille-shared)
[![Gatus status](https://status.cedille.club/api/v1/endpoints/production_cedille-etsmtl-ca/health/badge.svg)](https://status.cedille.club/)
[![30-day uptime](https://status.cedille.club/api/v1/endpoints/production_cedille-etsmtl-ca/uptimes/30d/badge.svg)](https://status.cedille.club/)

The [CEDILLE club website](https://cedille.etsmtl.ca/) is built with [Hugo](https://gohugo.io/) and a custom theme.

## Getting Started

Run the following commands from the repository root. The Make targets require `make`.

### With Docker

With [Docker](https://docs.docker.com/get-docker/) running, start the development server.

```sh
make dev
```

Open <http://localhost:3000>.

### Without Docker

With Hugo installed, start the development server.

```sh
make dev-hugo
```

Open <http://localhost:1313>. This mode includes draft content.

## Preview the Production Build

Build and serve the site locally with Docker and Nginx.

```sh
make prod
```

Open <http://localhost>. Hugo uses the production `baseURL` in [config.toml](config.toml) when generating the site.

## Contributing

Report bugs and suggest improvements in [GitHub Issues](https://github.com/ClubCedille/cedille.etsmtl.ca/issues).
