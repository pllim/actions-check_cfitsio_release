# GitHub Action to open issue on new CFITSIO release

Open a GitHub issue for the latest version in the CFITSIO change log.
The Action looks for an open or closed issue titled
`ANN: New CFITSIO <version> released` in the current repository.
Keep that title when closing the issue to prevent a repeat announcement.

The first run can announce an older release if it has no matching issue.
Remove `CFITSIO_CHECK_N_DAYS` from existing workflows. The Action ignores
this input because the change log can predate the announcement by weeks.

Create a `.github/workflows/check_cfitsio_release.yml` with this:

```
name: Check CFITSIO release

on:
  schedule:
    # Weekly Monday 6 AM build.
    # * is a special character in YAML so you have to quote this string.
    - cron: '0 6 * * 1'

jobs:
  check_cfitsio:
    name: Open issue if new release found
    runs-on: ubuntu-latest
    permissions:
      issues: write
    steps:
    - name: Check release
      uses: pllim/actions-check_cfitsio_release@main
      with:
        GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

```
