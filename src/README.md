# Chrona Scheduler source

The source of the Chrona Scheduler controls in release 0.2.0. To use the scheduler, install the managed solution from the [releases](https://github.com/konfigure8/chrona-scheduler/releases); you do not need to build it.

| Folder | What it holds |
| --- | --- |
| `packages/scheduler-ui` | The board the control on a scheduler's form shows: the layouts, drag and drop, the rules on a drop, Auto Schedule and the review, and the board's strings for each language |
| `pcf/ChronaSchedulerSettings` | The host code of Scheduler settings that the board control builds with: the calls to Dataverse, the time zone list and the script that makes the strings. The package ships no control from this folder: Scheduler settings open in the board's own dialog |
| `packages/scheduler-settings` | The surface the board's dialog shows: every setting of a scheduler in sections, with one save, in every language |
| `packages/data-wrangler` | Chrona Data Wrangler, inside Scheduler settings: Connect, the two table steps, the picker, modifiers, filters and Review, in every language |
| `pcf/ChronaTimeZonePicker/TimeZonePicker` | The time zone list Scheduler settings offers: `zones.ts` and `timeZones.json` |
| `pcf/ChronaSchedulerBoard` | The PCF control of the scheduling board on a scheduler's form: it reads the scheduler's resources and work through its setup and shows them on the board of `packages/scheduler-ui` |
| `pcf/ChronaSchedulerControl` | The PCF control that keeps the name of version 0.1's view control: a view that still has it shows a notice that the board moved to the scheduler's record |

## Build

You need Node.js 22 or later and pnpm 10.

```bash
pnpm install
pnpm run build
pnpm run test
```

`pnpm run build` builds each package, then each control into its `out/controls` folder (`pcf/ChronaSchedulerBoard`, `pcf/ChronaSchedulerSettings`, `pcf/ChronaSchedulerControl`). `pnpm run build:production` makes the minified bundles that the release ships. The build of `pcf/ChronaSchedulerSettings` first makes that control's resx files from the words in `packages/data-wrangler` (`scripts/strings.mjs`); they are not kept in this folder. The build of `pcf/ChronaSchedulerBoard` merges its own strings with the board's, which `packages/scheduler-ui/strings` holds (`scripts/prepare.mjs`). `pnpm run test` runs that control's size and strings tests only: its other tests read the server's saved exchanges, which are not in this folder. `pnpm run test` also leaves out `packages/data-wrangler/tests/setup-page.test.mjs`: it reads the server's contract cases and plug-in sources, which this folder does not hold.

## Licence

[PolyForm Shield 1.0.0](https://github.com/konfigure8/chrona-scheduler/blob/main/LICENSE.md): use, change and share this code for any purpose except a product that competes with Chrona.

Required Notice: Copyright Konfigure8 Pty Ltd (https://chrona365.com)

## Questions and changes

This folder is a copy of the source at each release, so pull requests cannot be merged here. Report a problem in [issues](https://github.com/konfigure8/chrona-scheduler/issues/new/choose) and share an idea in [discussions](https://github.com/konfigure8/chrona-scheduler/discussions).
