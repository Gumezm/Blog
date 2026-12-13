# Cloudflare Pages deployment

Pushing to `main` (or manually running the `Publish` workflow) builds the site
and deploys `_site` to Cloudflare Pages. The `production` release workflow is
independent and no longer dispatches an external Builder repository.

## Required GitHub Secrets

Configure these under **Settings → Secrets and variables → Actions** in the
GitHub mirror repository (`Gumezm/Blog`):

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token with **Account / Cloudflare Pages / Edit** permission for the target account.
- `CLOUDFLARE_ACCOUNT_ID`: the target Cloudflare account ID.
- `CLOUDFLARE_PROJECT_NAME`: the existing Pages project name, not the custom domain.

After changing these secrets, run the `Publish` workflow manually. The legacy
`GH_PAT` and `BUILDER` secrets are no longer used and can be removed.

## Cloudflare project settings

Use a **Direct Upload** Pages project. Set the production branch to `main`.
GitHub Actions uploads the generated `_site` directory, so no Cloudflare build
command or output directory is required. Keep the `temp.seija.org` custom domain
attached to this project.

Do not upload the repository root: it contains Jekyll templates and source files,
not the compiled site.
