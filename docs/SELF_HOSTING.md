# Self-hosting

You need a machine with Docker and Compose v2. There is no published image:
Compose builds it from the source.

## Start

```bash
git clone <this repository> monki-roots && cd monki-roots
cp .env.selfhost.example .env
# set APP_KEY in .env to the output of: openssl rand -base64 32
docker compose up -d --build --wait
curl -s http://localhost:3333/api/health
```

The answer shows `status`, `version` and `sha`. Open `http://localhost:3333`.

## Create a tree

```bash
docker compose exec app node ace tree:create <slug> --name="<name>" --root=<person id>
```

`<slug>` is its address (lowercase letters, digits, hyphens) and `<person id>`
the id, in your export, of the person the tree starts from. The command asks for
the passphrase you will share with your family. Without a terminal, pass it in a
variable, and never write it in a command, which your shell would remember:

```bash
read -rs TREE_PASSPHRASE && export TREE_PASSPHRASE
docker compose exec -T -e TREE_PASSPHRASE app node ace tree:create <slug> --name="<name>" --root=<person id>
unset TREE_PASSPHRASE
```

## Import a tree

The app reads a GEDCOM X JSON export document (`docs/CONTRACTS.md`), or a tree
pack made from one with `node ace tree:pack`.

```bash
docker compose exec -T app sh -c 'umask 077; cat > /tmp/family.json.gz' < <export>.json.gz
docker compose exec app node ace tree:import <slug> /tmp/family.json.gz
docker compose exec app rm /tmp/family.json.gz
```

Living persons are served with their name only. Change that with
`node ace tree:policy <slug> --living=hidden` (or `full`). The database keeps the
whole export, so protect the volume and its backups. Keep one database in each data folder.
`docs/RUNBOOK.md` lists the other commands.

## Add portraits

Name each photo by the person's id in your export, then make them small WebP files
without metadata and put them in a tar. With `cwebp` (package `webp`), from the folder of
the photos:

```bash
mkdir small && for f in *.jpg; do cwebp -quiet -metadata none -resize 512 0 "$f" -o "small/${f%.jpg}.webp"; done
(cd small && COPYFILE_DISABLE=1 tar --format=ustar -cf ../portraits.tar -- *.webp)
docker compose exec -T app sh -c 'umask 077; cat > /tmp/portraits.tar' < portraits.tar
docker compose exec app node ace tree:portraits <slug> /tmp/portraits.tar
docker compose exec app rm /tmp/portraits.tar
```

`-resize 512 0` makes them 512 pixels wide; a photo more than twice as high as wide
passes the limit of 1,024, so crop it first. Turn photos upright before: `cwebp` does not
read which way up they are. Keep `portraits.tar`, because `db:snapshot` does not copy the
images.

Those of living persons are not shown, unless the tree has `--living=full` or you turn them
on (`hidden` turns them off again):

```bash
docker compose exec app node ace tree:policy <slug> --living-portraits=shown
```

Everybody who knows the passphrase then sees their face next to their name, and a browser
can keep an image it has seen after you turn it off (`SECURITY.md`). Under `--living=hidden`
nobody living is shown, whatever this setting says.

## Correct places

When the source put somebody in the wrong country, write your corrections in a JSON file:

```json
{
  "version": 1,
  "corrections": [{ "place": "Zandrobar", "standard": null, "centuries": [5, 6], "country": "GE" }]
}
```

`place` is the text exactly as the app shows it, and `standard` the standardised text of your
export, or `null`. `centuries` is `"all"` or a list, where 5 is 400 to 499. `country` is a code
of two capitals, or `null` for "this cannot be right". `docs/CONTRACTS.md` has every rule.

```bash
docker compose exec -T app sh -c 'umask 077; cat > /tmp/places.json' < places.json
docker compose exec app node ace tree:places <slug> /tmp/places.json
docker compose exec app rm /tmp/places.json
```

The app still shows what was written, and says that the country comes from you. A new import
keeps the corrections. Keep the file: loading another one replaces them all.

## Reach it from your phone

The app listens on `127.0.0.1:3333` only. Put a reverse proxy with TLS in front
of it, for example at `https://roots.example.com`. The unlock cookie and the
installed app need HTTPS. The proxy must pass the `Host` header on.

Failed unlocks are counted per address. Behind a proxy that is the proxy's own
address, so five wrong passphrases in a minute, or twenty in an hour, make the
whole family wait. Set
`TRUSTED_PROXY=cloudflare` if, and only if, the app is reachable through
Cloudflare alone.

## Upgrade

```bash
git pull
docker compose up -d --build --wait
```

Compose stops the old container before it starts the new one, and the new one
migrates the database first. Back up before upgrading.

## Back up

```bash
docker compose exec app node ace db:snapshot
```

It writes a consistent, compressed copy to `/data/backups` while the app runs, and
deletes those older than 14 days (`BACKUP_KEEP_DAYS`), never the newest three. Run
it every night from the host's crontab (`docker compose ps` tells the container's
name):

```cron
15 3 * * * docker exec <container> node ace db:snapshot
```

The copies are still on the same disk. Take them to another machine:

```bash
mkdir -p monki-roots-backup && chmod 700 monki-roots-backup
docker compose cp app:/data/backups/. ./monki-roots-backup
```

They hold everything the export told about living persons, and what the visitors of
your trees said about themselves, so encrypt them before
they go to a storage service. "Restore" in [RUNBOOK.md](RUNBOOK.md#restore) puts
one back. Never copy `monki-roots.sqlite` itself from a running app, and never run
two containers on the same volume.

## Let relatives in

You do not have to hand out the passphrase. Inside a tree, anybody can make a link that
lets one more device in: it works 50 times and for 30 days, and you can withdraw each
one. Whoever came in with a link you withdraw is locked out, with everybody they invited.

```bash
docker compose exec app node ace tree:invitations <slug>                 # every link, and its uses
docker compose exec app node ace tree:invitations <slug> --revoke=all    # or a number
```

**What is stored about a visitor.** The first screen asks who is looking and tells them
that the answer is kept: the name they type, the side of the family, who they say they
are, the link they came in with and when. Nothing else: no address, no browser. A note
they send with "something is not right" is kept with its text. You read both in the app
after typing the passphrase, or on the server, and erase them for good in either place:

```bash
docker compose exec app node ace tree:visitors <slug>      # --forget=<number>, --forget=all or --forget-link=<link>
docker compose exec app node ace tree:feedback <slug>      # --forget=<number>, --forget=all or --forget-link=<link>
```

Both are in the database, so in every backup too. [RUNBOOK.md](RUNBOOK.md#links-and-visitors)
has the details.

## Remove

```bash
docker compose down      # keeps the data
docker compose down -v   # deletes the data too
```
