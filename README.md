# ayothedoc-tech-site

Static single-page site for **Ayothedoc De-identify**, intended to be served from <https://ayothedoc.tech>.

- Product: on-device de-identification of clinical text for African (starting with Nigerian) healthcare.
- Engine: [ayothedoc3/ayothedoc-deidentify](https://github.com/ayothedoc3/ayothedoc-deidentify) (Apache-2.0). The compiled engine files in `engine/` are built from upstream commit recorded in `engine/UPSTREAM_COMMIT`. Refresh with `scripts/sync-engine.sh [ref]`.
- No build step, no dependencies, no analytics, no cookies. Plain HTML, CSS and ES modules. The demo runs fully in the browser.

## Local preview

```bash
python3 -m http.server 8080   # then open http://127.0.0.1:8080/
```

## Hosting (GitHub Pages)

Settings → Pages → Source: **Deploy from a branch**, branch `main`, folder `/ (root)`. Preview URL: <https://ayothedoc3.github.io/ayothedoc-tech-site/>. To attach the domain, commit a `CNAME` file containing `ayothedoc.tech` (or set the custom domain in Settings → Pages), create the DNS records below at the DNS host for `ayothedoc.tech`, then tick **Enforce HTTPS** once GitHub has issued the certificate.

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | 185.199.108.153 |
| A | `@` | 185.199.109.153 |
| A | `@` | 185.199.110.153 |
| A | `@` | 185.199.111.153 |
| AAAA | `@` | 2606:50c0:8000::153 |
| AAAA | `@` | 2606:50c0:8001::153 |
| AAAA | `@` | 2606:50c0:8002::153 |
| AAAA | `@` | 2606:50c0:8003::153 |
| CNAME | `www` | ayothedoc3.github.io |

Do not add a redirect: `ayothedoc.tech` must serve this site directly.

## Licence

Apache-2.0, same as the engine. © 2026 Ayothedoc.
