# Development checkpoint · P09-PAGES-PORT

On 2026-12-27 the owner asked to deploy the [showcase](https://sdcorejs.github.io/sdcorejs-react/) after the port of Angular `085d4788d` was merged. That deployment served `main` at f6f6822c83d02b412b40945e94fed8a242613bef. The static branch commit is 2b3c008790ad24e1ff5714a45640c92c071bf1e1. [Pages run 52064939915](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52064939915) deployed it. A [second deployment](#second-deployment) on the same day repaired the sample of `SdLayout`, and the site serves that one now.

## Evidence

- Verify React passed on the source commit. The build comes from an empty folder with `npm ci` on Node 24.22.1.
- The artifact has 170 files and no source maps, archives or configuration files. Each file of the static branch commit is the same as in the build.
- All 110 pages opened without a failed request or a page error, in the local build under the project path and on the public site.
- The Pages tests passed on desktop and mobile with the local build. The public check of [Verify React](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52065911561) passed too. From the machine of the deployment only three of six runs passed in full: the others did not find the content in time, most likely because of its network, where the same file of 238 KB took between 0.4 and 4.7 seconds.

## Known

- The header and the installation command name 1.0.0. npm has 1.0.0-beta.0 until the owner releases.
- The first page loads 763 KB of compressed files, 534 KB before.
- In the preview of `SdLayout` of the first deployment the cards of the overview were too narrow and their text left them.

## Second deployment

The owner asked to repair the preview of `SdLayout` and to deploy again. The site serves `main` at 140dba7880d1a9704cc656543fee60ba3588d590. The static branch commit is c8435e2fb19b9d30e36b5889da0155771c1da3ea. [Pages run 52132226516](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52132226516) deployed it. Only the showcase changed:

- The overview shows its table of contents only in the whole window. It takes 320 px, as in Angular, and left between 68 and 204 px for the cards in three of the four versions of the menu.
- The padding of the documentation page no longer reaches the page inside the sample. It took 66 px beside the menu and 36 px above the page.

A browser test checks for each version that no text leaves its card and that the page fills its place beside the menu. The same measurement on the public site found no fault in the four versions, all 110 pages opened without a failed request or a page error, and the Pages tests passed on desktop and mobile. Verify React passed on 6a4e7c5, which has the same tree as the source commit.

Next action: the owner reviews `SdTable` and `SdTree` (P06-017, P06-018) and decides about the release.
