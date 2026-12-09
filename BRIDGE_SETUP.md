# Windows bridge promotion
The existing bridge needs one additional authenticated operation. In bridge.cjs, insert the following block immediately before the existing PUT upload handler, inside the request try block. The current variables p, service, auth, ext, req, res, fs, path, fsp and contained are already defined.

```js
if (req.method === 'MOVE') {
    if (!auth) return reply(res, 401, 'Unauthorized');
    if (service.folder !== 'TC Music' || p.length !== 3 ||
        p[1] !== 'Pending' || !service.uploadFolders.includes('Pending') ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(ogg|mp3|png)$/.test(p[2])) {
        return reply(res, 403, 'Promotion not allowed');
    }
    const target = ext === '.png' ? 'DiscTextures' : 'Audio';
    if (!service.publicFolders.includes(target)) {
        return reply(res, 403, 'Destination not configured');
    }
    const fromDir = await contained(['TC Music', 'Pending']);
    const toDir = await contained(['TC Music', target]);
    const from = path.join(fromDir, p[2]);
    const to = path.join(toDir, p[2]);
    if (fs.existsSync(to)) {
        if (fs.existsSync(from)) return reply(res, 409, 'Destination exists');
        const existing = await contained(['TC Music', target, p[2]]);
        if (!fs.statSync(existing).isFile()) return reply(res, 409, 'Invalid destination');
        return reply(res, 200, 'Already promoted');
    }
    const checked = await contained(p);
    if (!fs.statSync(checked).isFile()) return reply(res, 400, 'Invalid source');
    await fsp.rename(checked, to);
    return reply(res, 200, 'Promoted');
}
```

Ensure config.json lists Pending under uploadFolders but **not** publicFolders. Audio and DiscTextures should be publicFolders. The bridge token must be the same secret as TC_STORAGE_TOKEN in the Worker. The token is for backend use only, never give it to contributors.

Restart the bridge and test with your own small original track before publishing. The rename operation has not yet been validated against the actual rclone mount. If it fails, approval stays in the approving state and can be retried; do not change the record to approved manually. Files can become public during a partially completed approval; staff must review both files before clicking approve. Failed uploads can leave private orphan files requiring manual cleanup. Keep the bridge's other security checks intact.
