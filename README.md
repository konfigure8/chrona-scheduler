# Chrona Scheduler

**Scheduling shouldn't need code or a data copy, so Chrona Scheduler plans your own tables in your app.**

A scheduling board and Auto Schedule with road-travel planning, for Power Apps model-driven apps. Built for Power Platform builders, solution architects and professional services teams. Drag and drop with the board rules is free forever. Auto Schedule is free forever for up to five resources a month, with full functionality. [See pricing](https://chrona365.com/scheduler/pricing).

[**Download the latest release**](https://github.com/konfigure8/chrona-scheduler/releases) · also on [Microsoft Marketplace](https://marketplace.microsoft.com/en-us/product/konfigure8ptyltd1710224923773.scheduler) · [See how Chrona Data Wrangler links your tables](https://chrona365.com/docs/scheduler/data-wrangler)

![Each resource's day on the map: the board beside the map, with routes on real roads, stops numbered in visit order, and the work still to schedule](docs/images/020-board-top-down-map.png)

## Scheduling usually means code or a copy of your data

Your resources and work already sit in Dataverse, shaped your way. Adding scheduling usually means custom code or a second copy of that data. Then you own the bridge, and you wonder if it will hold. Why reshape the tables a team already keeps? A scheduler should read them where they are. Without rules at the drop, planners find a missing skill or an impossible drive after the work is placed.

## Chrona Data Wrangler links your tables with no code

You know your tables best, so Chrona reads them where they are and copies nothing. Chrona Data Wrangler brings:

- Filters and conditions on what is planned
- A picker for any table in your environment
- A relationship walker that follows lookups
- Modifiers for a column in the wrong shape
- A live preview of the value read for a sample record

Auto Schedule runs on Timefold's constraint solver and plans road travel, with every route on a map.

| ![Filter conditions](docs/images/020-data-wrangler-filter-conditions.png) | ![Table picker](docs/images/020-data-wrangler-table-picker.png) |
| --- | --- |
| A filter on an availability source: only Roster shifts rows whose Status equals "2 Published" count, with conditions and groups. | The table picker lists every table in the environment and shows the ones that fit the assignment: those with a lookup to the resource table. |
| ![Relationship walker](docs/images/020-data-wrangler-relationship-walker.png) | ![Modifier](docs/images/020-data-wrangler-modifier.png) |
| The relationship walker two lookups deep, with search: Work order › Customer › Account, ending on the Key technician lookup. | A modifier on a field: Estimated minutes read as a length of time, so 90 becomes 1 h 30 min, checked against all 127 work orders. |
| ![Live values](docs/images/020-data-wrangler-work-fields-live-values.png) | |
| Work fields: each thing Chrona needs, your column for it, and the value read live for the sample work order. | |

**One example run, on sample data.** A plan made without travel planning took 11 h 5 min and 438 km. Auto Schedule's plan for the same 25 stops took 6 h 40 min and 236 km. That is 4 h 25 min and 202 km less travel.

![Auto Schedule's review on the Timeline: proposed changes outlined on each row, the map beside it, and the whole day's travel before and proposed](docs/images/020-auto-schedule-review-timeline.png)

## Install, link your tables, then plan

1. Install the solution and add the **Chrona Scheduler** table to your app.
2. Link your two tables in Chrona Data Wrangler, adding availability, skills with dates, territories and preferences.
3. Drag work onto resources, with each drop checked: **Missing skill**, **Outside working hours**, **Not available**, **Travel doesn't fit**.
4. Run Auto Schedule, review each route on the map, then **Apply** what you keep.

Your data stays put because nothing is copied and nothing leaves your environment until you connect Chrona for Auto Schedule.

| ![Availability](docs/images/020-data-wrangler-availability.png) | ![Skills with dates](docs/images/020-data-wrangler-skills-with-dates.png) |
| --- | --- |
| Availability: usual working hours and flexible breaks. | Skills from a related table, with valid-from and valid-to columns and the sample technician's values read live. |
| ![Preferences](docs/images/020-data-wrangler-preferences.png) | ![Territories](docs/images/020-data-wrangler-territories.png) |
| Preferred and excluded technicians read from your data: the equipment's usual technician, the customer account's key technician and the customer's blocked technicians. | Territories: where each technician works, read through a related table. |

| ![Missing skill](docs/images/020-drag-rule-missing-skill.png) | ![Rules](docs/images/020-rules-choices.png) |
| --- | --- |
| Dragging a work order onto a technician who lacks the skill: the board says why before you drop. | Rules: missing skill, outside working hours, not available and travel that doesn't fit. Each is Off, Warn or Don't allow. |
| ![Resource card](docs/images/020-board-resource-card.png) | |
| A resource's card: skills with their dates, territory, and each day's availability, read from your own tables. | |

![The map made large: five technicians' routes for the day on real roads, numbered in visit order](docs/images/020-map-routes-large.png)

## Download Chrona Scheduler and link your first tables

Download `ChronaScheduler-<version>.zip` from the [latest release](https://github.com/konfigure8/chrona-scheduler/releases). Import `01-ChronaScheduler_<version>_managed.zip` under **Solutions**, **Import solution**. Give your users the **Chrona Scheduler User** role. The [install guide](docs/install.md) walks every step with the platform's own wording.

[**Download the latest release**](https://github.com/konfigure8/chrona-scheduler/releases) · [See how Chrona Data Wrangler links your tables](https://chrona365.com/docs/scheduler/data-wrangler)

## Without Chrona, you build and keep the scheduler yourself

You write the bridge, copy the data and keep both in step. Planners place work by eye and learn of a broken rule afterwards. Nobody plans the road travel, so the day's drives are whatever the order of work makes them. When your tables change, the bridge is yours to fix.

## With Chrona, your app plans the work

Your app schedules on the tables it already has. Planners see the reason before they drop. Auto Schedule proposes a plan with each route on a map, and you keep, drop and apply. You shipped scheduling without a scheduling engine of your own, and your data stayed where it was.

[**Download the latest release**](https://github.com/konfigure8/chrona-scheduler/releases) · [See how Chrona Data Wrangler links your tables](https://chrona365.com/docs/scheduler/data-wrangler)

## Questions

### Is there a free scheduling board for Power Apps model-driven apps?

Yes. Chrona Scheduler is a managed solution that puts a scheduling board on each scheduler's record in your model-driven app. Drag and drop with the board rules is free forever. Auto Schedule is free forever for up to five resources a month, with full functionality. [See pricing](https://chrona365.com/scheduler/pricing).

### How do I schedule my own Dataverse tables without code?

Use Chrona Data Wrangler. Open it from the board's gear: **Data** > **Start setup**. Pick one table of resources and one table of work with a lookup to it. Map each field to a column, a linked record or a fixed value, check the live preview, then **Review** and **Activate**.

### Does Chrona Scheduler copy my data?

No. The board reads your rows and saves every drag to them. Chrona Data Wrangler links your tables and copies nothing.

### Which record types does Chrona Data Wrangler read?

Resources and work, plus availability from your own tables, skills with their dates, territories, and preferred or excluded resources. Filters and conditions choose which resources and work are planned. Modifiers reshape a column in the wrong shape.

### What rules does the board check when I drag work?

**Missing skill**, **Outside working hours**, **Not available** and, with travel on, **Travel doesn't fit**. Each is **Off**, **Warn** or **Don't allow** in **Scheduler settings** > **Rules**. The board says why before you drop.

### Does it plan routes and show them on a map?

Yes. With **Plan travel between locations** on, Auto Schedule plans road travel between work items in the USA, Canada, Europe, Australia and New Zealand. **Map** shows each resource's route for a day, and in review it shows the routes before the run and proposed, with the travel the plan saves. Travel times and the map are included: you need no map account and no key. See [Travel times](https://chrona365.com/docs/scheduler/travel-times) and [The map](https://chrona365.com/docs/scheduler/map).

### Do I need a Chrona account?

Not for drag and drop or for Chrona Data Wrangler. Auto Schedule needs your organisation's Chrona account. An administrator connects the environment in **Scheduler settings** > **Auto Schedule** > **Connect**, with no sign-up form.

### What does Auto Schedule send to Chrona?

Until you connect, nothing leaves your environment. A run then sends the work items and resources of its planning window: their times, their skills and territories as codes, and with travel on their coordinates. A resource goes as a keyed one-way hash of its id. No names, labels or notes travel. Nothing is written to your rows until you select **Apply**.

### Does Chrona Scheduler need a licence of its own?

No. It's a code component in your model-driven app and runs under the Power Apps licences the app already has. It's a managed solution: it installs, updates and uninstalls the way every managed solution does.

### Which layouts and languages does it have?

**Timeline**, **Roster grid** and **Top-down**, with the map beside each. English, German, French, Spanish, Portuguese, Brazilian Portuguese, Dutch and Italian, in your app's Fluent theme, light or dark. There's no phone layout yet.

### Is the source code available?

Yes. The source of the board and Chrona Data Wrangler for each release is in [src](src/), under [PolyForm Shield 1.0.0](LICENSE.md): use it, change it and share it for anything except a product that competes with Chrona.

## Documentation and support

[Install guide](docs/install.md) · [Set up on your own tables](https://chrona365.com/docs/scheduler/data-wrangler) · [The board](https://chrona365.com/docs/scheduler/board) · [Auto Schedule](https://chrona365.com/docs/scheduler/auto-schedule) · [Scheduler settings](https://chrona365.com/docs/scheduler/settings) · [Where things are set up](docs/configure.md) · [Questions](docs/faq.md) · [All pages](docs/README.md) · [llms.txt](llms.txt) for agents

- Something broke: open an [issue](https://github.com/konfigure8/chrona-scheduler/issues/new/choose).
- A question or an idea: start a [discussion](https://github.com/konfigure8/chrona-scheduler/discussions).
- Anything private: support@chrona365.com.
- Rostering staff rather than scheduling work? See [Chrona Workforce Scheduler](https://chrona365.com/workforce).

Built by Chrona, [chrona365.com](https://chrona365.com).
