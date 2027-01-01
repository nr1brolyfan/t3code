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
