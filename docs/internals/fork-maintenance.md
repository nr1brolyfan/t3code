# Decision 001: keep upstream history and isolate extensions

This unofficial development fork tracks `pingdotgg/t3code:main`. Keep the upstream
commit graph so Git can recognize previously integrated changes. Always **merge**
sync PRs with a merge commit. Squashing or rebasing loses that ancestry.

Use the existing workspace glob. Put new features in `packages/fork-*`.
Only `packages/fork-integration` may depend on upstream contracts. Translate
them there and pass domain values to the feature. Keep the application wiring
small. A change to a provider field should break the adapter's contract test
without changing the calculation or requiring a running provider.

Keep the installed client and its data separate from development. This fork
does not distribute builds. Before distribution, replace upstream branding,
app IDs, installation and data directories and update endpoints. See
[the upstream policy](../../TRADEMARK.md).

## Updating the fork

[Fork upstream sync](https://github.com/nr1brolyfan/t3code/actions/workflows/fork-sync.yml)
runs daily at 05:23 UTC and on demand. The PR goes **into this fork** from
`pingdotgg:main`. Its head moves whenever upstream pushes. The summary shows
the number of new commits and up to 20 subjects. The sync job reports merge
conflicts and never pushes to `main`.

Before merging, compare both parents in the latest green run summary with
the current fork and upstream tips. Use **Run workflow** again if either
moved. Only merge the tested revision. The check builds the Linux desktop
and server, runs the upstream contracts suite and verifies the extension
packages. Windows packaging and WSL boot need separate testing before release.

The fork uses GitHub-hosted runners. Inherited workflows (including deployment
and CI for private runners) are disabled in this repository's Actions settings.
Review newly added workflows before merging. Automatic PR creation requires
GitHub's combined create/approve setting; neither workflow approves or merges.
Only the API job has PR write access. Test jobs have read-only access.

To resolve a conflict, start a branch from the latest fork `main`, merge
`upstream/main` locally, resolve and test, then open a PR **against the fork**
from that branch. Keep the merge commit. Never force-push over fork history.

```sh
git fetch origin main
git fetch upstream main
git switch -c resolve-upstream origin/main
git merge upstream/main
```

For a focused check with the Node and pnpm versions pinned in `package.json`:

```sh
pnpm install --frozen-lockfile
pnpm --filter @fork/integration run verify
pnpm --filter @t3tools/contracts exec vp test run --maxWorkers=1
```
