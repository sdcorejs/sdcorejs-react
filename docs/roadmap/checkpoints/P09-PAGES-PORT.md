# Development checkpoint · P09-PAGES-PORT

On 2026-12-27 the owner asked to deploy the [showcase](https://sdcorejs.github.io/sdcorejs-react/) after the port of Angular `085d4788d` was merged. That deployment served `main` at f6f6822c83d02b412b40945e94fed8a242613bef. The static branch commit is 2b3c008790ad24e1ff5714a45640c92c071bf1e1. [Pages run 52064939915](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52064939915) deployed it. A [second deployment](#second-deployment) on the same day repaired the sample of `SdLayout`. A [third](#third-deployment) followed on 2026-12-28. A [fourth](#fourth-deployment) followed on 2026-12-29. A [fifth](#fifth-deployment) followed on 2026-12-30. The site serves the [sixth](#sixth-deployment) of 2027-01-02 now.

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

The owner asked to repair the preview of `SdLayout` and to deploy again. That deployment served `main` at 140dba7880d1a9704cc656543fee60ba3588d590. The static branch commit is c8435e2fb19b9d30e36b5889da0155771c1da3ea. [Pages run 52132226516](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52132226516) deployed it. Only the showcase changed:

- The overview shows its table of contents only in the whole window. It takes 320 px, as in Angular, and left between 68 and 204 px for the cards in three of the four versions of the menu.
- The padding of the documentation page no longer reaches the page inside the sample. It took 66 px beside the menu and 36 px above the page.

A browser test checks for each version that no text leaves its card and that the page fills its place beside the menu. The same measurement on the public site found no fault in the four versions, all 110 pages opened without a failed request or a page error, and the Pages tests passed on desktop and mobile. Verify React passed on 6a4e7c5, which has the same tree as the source commit.

## Third deployment

On 2026-12-28 the owner asked to deploy again after the repairs of the [library](P09-REVIEW-FIXES.md) and of the [guide site](P09-DOCS-FIXES.md) were merged. The site serves `main` at 89c03a2678420af317a0161931d234744dcd362a. The static branch commit is ec709ee6c23dff139e6ad5dd4c1968c8a0f980d5. [Pages run 52274006304](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52274006304) deployed it.

- Verify React passed on 488019b, which has the same tree as the source commit. The build comes from an empty folder with `npm ci` on Node 24.22.1 and has 172 files, without source maps.
- On the public site all 110 pages opened without a failed request or a page error. The five repairs of the guide site were seen there: both providers in the first example, the command for `pdfjs-dist`, the fields of `SdTableOption`, a slash typed in `SdEditor` and the space between the buttons of `SdCheckbox`.
- The Pages tests passed on desktop and mobile, with the local build and on the public site.

## Fourth deployment

On 2026-12-29 the owner asked to deploy again after the [medium and small repairs](P09-MINOR-FIXES.md) were merged. The site serves `main` at 3570e8db820c2255cefd45ec95fc5383fe57e38e. The static branch commit is 25738abb30e6f409f7afdfd78ede03d96e85e6fa. [Pages run 52470222692](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52470222692) deployed it.

- Verify React passed on the source commit. The build comes from an empty folder with `npm ci` on Node 24.22.1 and has 174 files, without source maps. Each file of the static branch commit is the same as in the build.
- On the public site all 115 pages opened without a failed request or a page error.
- The Pages tests passed on desktop and mobile, with the local build and on the public site. The 50 tests of `docs.spec.ts` passed on the public site too, in both sizes.

## Fifth deployment

On 2026-12-30 the owner asked to deploy again after the [public names](P09-API-NAMES.md) were merged. The site serves `main` at fce562f6a3e6813320f11ccd6af20b9b2e58e6f9. The static branch commit is 91bb79d7870febf83467e38ee3afea2c3a5d5541. [Pages run 52571057823](https://github.com/sdcorejs/sdcorejs-react/actions/runs/52571057823) deployed it.

- Verify React passed on 1e7984b, which has the same files as the source commit. The build comes from an empty folder with `npm ci` on Node 26.13.0 and has 174 files, without source maps. Each file of the static branch commit is the same as in the build.
- On the public site all 115 pages opened without a failed request or a page error.
- The Pages tests passed on desktop and mobile, with the local build and on the public site. The 50 tests of `docs.spec.ts` passed on the public site too, in both sizes.

## Sixth deployment

On 2027-01-01 the owner asked to deploy again after the port of [Angular 3.15](P10-ANGULAR-3-15.md) was merged. Since 2027-01-02 the site serves `main` at adea005a11a5b77fc09b394a5bb0d6f0f7874a00. The static branch commit is 304a36e5048539f4aaa3eb356a8abe8f44e8ea0f. [Pages run 53170558020](https://github.com/sdcorejs/sdcorejs-react/actions/runs/53170558020) deployed it.

- Verify React passed on 2115750, which has the same files as the source commit. The build comes from an empty folder with `npm ci` on Node 26.13.0 and has 172 files, without source maps. Each file of the static branch commit is the same as in the build.
- On the public site all 115 pages opened without a failed request or a page error.
- The Pages tests passed on desktop and mobile, with the local build and on the public site. The 50 tests of `docs.spec.ts` passed on the public site too, in both sizes.

Next action: the owner reviews `SdTable` and `SdTree` (P06-017, P06-018) and decides about the release.
