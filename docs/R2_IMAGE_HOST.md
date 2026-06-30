# R2 Image Host

The admin panel uploads new post images to a Cloudflare R2 image host. Markdown image links and post cover links are stored as public R2 URLs.

## Cloudflare Setup

1. Create a new R2 bucket, for example `fuwari-blog-images`.
2. Add a public/custom domain for reads, for example `https://img.example.com`.
3. Copy `cloudflare/wrangler.r2-image-worker.example.toml` to your Worker project as `wrangler.toml`.
4. Set:

```toml
[[r2_buckets]]
binding = "IMAGE_BUCKET"
bucket_name = "your-new-r2-bucket-name"

[vars]
PUBLIC_BASE_URL = "https://img.example.com"
```

5. Set the upload token as a Worker secret:

```powershell
pnpm dlx wrangler secret put UPLOAD_TOKEN
```

6. Deploy the Worker. The blog expects the upload URL to be the Worker route, for example:

```text
https://your-worker.workers.dev/upload
```

## Blog Environment Variables

Set these locally and on Vercel:

```env
R2_UPLOAD_ENDPOINT=https://your-worker.workers.dev/upload
R2_UPLOAD_TOKEN=your-upload-token
R2_PUBLIC_BASE_URL=https://img.example.com
R2_IMAGE_KEY_PREFIX=blog
```

`R2_UPLOAD_TOKEN` must match the Worker secret `UPLOAD_TOKEN`. Do not expose it in client code.

## Admin Behavior

- `/admin/` uploads selected images through `/api/admin/image/`.
- `/api/admin/image/` requires an admin session, then forwards the file to the R2 Worker with the token.
- The editor inserts Markdown such as:

```md
![image.png w-70%](https://img.example.com/blog/user/2026-06-29/image-a1b2c3d4e5f6.png)
```

- Cover images are saved in frontmatter as public R2 URLs.
- New uploads are no longer committed into `src/content/posts/<post>/`.

## Existing Post Image Migration

Dry scan:

```powershell
pnpm images:migrate -- --dry-run
```

Upload resolved local images and write `.image-migration/r2-post-image-map.json`:

```powershell
pnpm images:migrate -- --upload
```

Rewrite Markdown/frontmatter image references to R2 URLs:

```powershell
pnpm images:migrate -- --rewrite
```

The script skips `http://`, `https://`, root-relative `/...`, protocol-relative, and `data:` images.
