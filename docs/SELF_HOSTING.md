# Self-hosting

You need a machine with Docker and Compose v2. There is no published image:
Compose builds it from the source.

> This version has no access control yet. Keep it on your own machine or
> network.

## Start

```bash
git clone <this repository> monki-roots && cd monki-roots
cp .env.selfhost.example .env
# set APP_KEY in .env to the output of: openssl rand -base64 32
docker compose up -d --build --wait
curl -s http://localhost:3333/api/health
```

The answer shows `status`, `version` and `sha`. Open `http://localhost:3333`.

## Reach it from your phone

The app listens on `127.0.0.1:3333` only. Put a reverse proxy with TLS in front
of it, for example at `https://roots.example.com`. A PWA needs HTTPS to install.

## Upgrade

```bash
git pull
docker compose up -d --build --wait
```

Compose stops the old container before it starts the new one, and the new one
migrates the database first. Back up before upgrading.

## Back up

Everything is in the `data` volume. Stop the app so the copy is consistent:

```bash
docker compose stop
docker compose cp app:/data ./monki-roots-backup
docker compose start
```

Never run two containers on the same volume.

## Remove

```bash
docker compose down      # keeps the data
docker compose down -v   # deletes the data too
```
