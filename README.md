# TC Music

Cloudflare Worker for music.theegget.com. Entry point: src/index.js.

Deploy command: npx wrangler deploy. Set the Worker name in wrangler.jsonc to match the dashboard Worker if necessary.

Routes: /, /library, /upload, /health. Upload page previews local MP3/OGG files and optional PNG disc artwork; submissions are disabled until TC Accounts and moderation are integrated.

Planned storage: data.theegget.com/TC%20Music/Audio/ and DiscTextures/. Pending files must be private. Keep service tokens in Worker secrets, never in source or browser code. Verify TC Accounts identities server-side and use staff approval before publishing. D1 will store metadata. Do not publish copyrighted test audio.

The 20 MiB audio limit and 1 MiB PNG preview limit are provisional. No storage writes or live catalog are implemented yet.
