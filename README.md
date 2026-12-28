# Let's Gather

See who's around, get together, keep the photos. A private web app for a small circle of family or friends.

Next.js 16, Postgres 16, Tailwind 4. Photos are stored on disk, everything else in Postgres. In English and Spanish.

## Install

Needs Docker with the compose plugin. On the server:

```
git clone https://github.com/juans-nfc/letsgather.git
cd letsgather
./setup.sh 192.168.1.50            # the server's own IP, to try it on your home network
./setup.sh https://your-domain     # or a domain, with a web server or tunnel in front
```

`setup.sh` writes `.env` with a random database password, picks a free port, builds, starts and prints the address. Run it again with a domain to switch over later; the password and data stay as they are.

Without Twilio, sign-in codes show up in the log:

```
docker compose logs app | grep "text to"
```

To update: `git pull && docker compose up -d --build`

**Sign in first, before you share the address.** The first person in starts the first group. After that, new numbers need an invite link from the People tab.

## Put it online

1. Run `./setup.sh https://your-domain`. It prints the local port to use.
2. Send the domain's traffic to that port, with HTTPS. Replace 3000 below with your port. The proxy has to pass the original `Host`, set `X-Forwarded-For`, and allow 26 MB uploads.

Never point a web server's document root at this folder. `.env` holds the passwords, and the app isn't a folder of web pages: it only works through the port.

nginx:

```
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
  client_max_body_size 26m;
}
```

Apache on Ubuntu or Debian, with a certificate from Let's Encrypt:

```
sudo ./deploy/apache.sh your-domain
sudo certbot --apache -d your-domain -d www.your-domain --redirect
```

A Cloudflare Tunnel pointed at `http://localhost:3000` works with no other settings.

## Texts

- **Sign-in codes:** create a Twilio Verify service and fill in `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SID`.
- **Text alerts (optional):** set `TWILIO_FROM`. US carriers require that number to be registered (A2P 10DLC) first. A "Text me alerts" checkbox then appears under People.
- **Invitations** never use Twilio. The host sends the link from their own phone.

## Photos and videos

Photos can be up to 25 MB and videos up to 500 MB or 10 minutes. Videos arrive in 8 MB pieces, so the 26 MB proxy limit above still fits, and `ffmpeg` (included in the image) converts them one at a time to a format every phone can play. A minute of video takes roughly 10 to 25 MB on disk. Uploads stop when the disk is nearly full.

## Languages

People see the app in their phone's language, English or Spanish, and can switch at the bottom of any page or under People. All the Spanish is in `lib/es.ts`. A new English phrase without a Spanish one fails the type check.

## Alerts

Push alerts need HTTPS and are turned on per device under People. On iPhone, the app has to be added to the Home Screen first.

## Back up

```
docker compose exec -T db pg_dump -U letsgather letsgather | gzip > letsgather.sql.gz
docker compose cp app:/data ./photos-backup
```

## Work on it

```
npm install
DATABASE_URL=postgres://user:password@localhost:5432/letsgather npm run dev
```

| Where | What |
|---|---|
| `app/actions.ts` | Everything that changes data |
| `lib/auth.ts` | Sessions, and who may see what |
| `lib/queries.ts` | Shared reads |
| `lib/notify.ts`, `lib/sms.ts` | Push and texts |
| `lib/series.ts` | Repeating gatherings. Two months of dates are kept ready |
| `lib/videos.ts` | Video conversion |
| `lib/es.ts` | Spanish |
| `lib/chores.ts` | Reminders, repeats and cleanup, every five minutes |
| `components/art.ts` | The invitation pictures |
| `components/pictures.ts` | The street, the home screen buttons and the ideas |
| `db/*.sql` | Schema. Add `005_name.sql` and it runs at the next start. Never edit one that has run |

Run one copy of the app. Reminders are safe with more, but photos live on that machine's disk.
