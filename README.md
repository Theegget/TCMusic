# TC Music

Official Theegget Creations music website, using the monochrome Creations styling. Worker entry point: src/index.js.

## Deployment

Use npx wrangler deploy and match the Worker name in wrangler.jsonc to your dashboard. Bind a D1 database as MUSIC_DB and apply schema.sql. Set TC_STORAGE_TOKEN to the existing server-side bridge token. Set separate strong random TC_MUSIC_UPLOAD_TOKEN and TC_MUSIC_ADMIN_TOKEN (at least 32 characters) as Worker secrets. Never publish them in GitHub or give the admin or storage token to contributors. These temporary access codes are for controlled testing, not a replacement for TC Accounts. Public account-based uploads remain pending.

## Workflow

Uploads (MP3/OGG up to 20 MiB, optional PNG up to 1 MiB) are sent through the Worker to data.theegget.com/TC%20Music/Pending/. Pending must not be publicly accessible. Staff review at /admin before approving. Approved audio moves to Audio and approved disc artwork to DiscTextures. D1 lists only approved tracks. See BRIDGE_SETUP.md for the required local bridge change, configuration and limitations. Keep the current private/public folder checks.

The Worker API and interface are implemented but have not been deployed or end-to-end tested here. The Windows bridge must support MOVE and real OneDrive PUT/rename must be tested. TC Accounts integration, rejection/deletion, per-user ownership, rate limiting and Minecraft pack generation are not implemented. Do not open unrestricted uploads until identity verification and moderation controls are ready.
