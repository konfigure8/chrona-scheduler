# Chrona Scheduler

Chrona Scheduler's Auto Schedule plans field service work and road travel on your Dataverse tables, in Power Apps model-driven apps.

**Planners place work by hand, so Chrona Scheduler plans it on your Power Apps tables and planners check the plan.**

It adds planning inside your Power Apps or Dynamics 365 app. Chrona Data Wrangler links your tables with no code. Auto Schedule plans the work and the routes in one run. The map shows every route.

[**Download the latest release**](https://github.com/konfigure8/chrona-scheduler/releases) · also on [Microsoft Marketplace](https://marketplace.microsoft.com/en-us/product/konfigure8ptyltd1710224923773.scheduler) · [See how Chrona Data Wrangler links your tables](https://chrona365.com/docs/scheduler/data-wrangler)

![Each resource's day on the map, with the board beside it, routes on real roads, stops numbered in visit order, and the work still to schedule](docs/images/020-board-top-down-map.png)

## You're building the app that plans field service work

The app is for field service work, such as installations, repairs, quote visits, pool cleaning, HVAC installs, maintenance and inspections. Whether you're a maker, builder or partner, the jobs, technicians and crews already sit in Dataverse tables. Your Power Apps or Dynamics 365 app may already run the rest. You want planners to open a board in it. They should check a good plan for the day, built on those tables.

## Planners place work by hand when nothing in your app plans it

Calendar controls and free boards show your jobs. At best, they let you drag them. None plans them. So what do you do? You write custom code, sync your data to a separate scheduling tool, or keep the schedule in a spreadsheet. None is something you want to own. Meanwhile planners place each job by hand. Software should place the work, and a planner should check the plan.

## Chrona Scheduler plans the work and optimizes routes on your own tables

Nobody wants to maintain planning code, a sync or a spreadsheet. Chrona adds the planning inside your app, on tables that already hold what a plan needs.

- **Chrona Data Wrangler** links your resource table and any work table with a lookup to it, with no code. Each field shows its live value.
- **Auto Schedule** assigns open jobs (work items) to resources with the right skills, hours and territory. Timefold solver, not generative AI.
- **Routes and map** plan the road travel between jobs and draw each route, with stops in visit order.
- **Skills, rules, territory and preferences** come from your own tables. Auto Schedule follows them and the board rules.

**One example run, on sample data.** The real solver planned the same 25 stops twice, once with travel planning off and once on. The first plan took 11 h 5 min and 438 km. The second took 6 h 40 min and 236 km. That is 4 h 25 min and 202 km less travel.

![Auto Schedule's review on the Timeline, with proposed changes outlined on each row, the map beside it, and the whole day's travel before and proposed](docs/images/020-auto-schedule-review-timeline.png)

![The map made large, with five technicians' routes for the day on real roads, numbered in visit order](docs/images/020-map-routes-large.png)

Drag and drop with the board rules is free forever. Auto Schedule is free forever for up to five resources a month, with full functionality. [See pricing](https://chrona365.com/scheduler/pricing).

## Four steps from tables to plan

1. **Install.** An administrator imports the Chrona Scheduler solution, and you add its table to your app.
2. **Link.** Pick a resource table and a work table with a lookup to it, with no code.
3. **Plan.** Run Auto Schedule, then see the plan.
4. **Review.** Keep or drop each change, then **Apply**.

**Worried about your data?** Tables aren't copied, and a run sends no names and changes nothing before you apply.

## Download Chrona Scheduler and link your first tables

Download `ChronaScheduler-<version>.zip` from the [latest release](https://github.com/konfigure8/chrona-scheduler/releases). Import `01-ChronaScheduler_<version>_managed.zip` under **Solutions**, **Import solution**. Give your users the **Chrona Scheduler User** role. The [install guide](docs/install.md) has every step.

Auto Schedule needs your organization's Chrona account. An administrator connects it once in **Scheduler settings**, with no sign-up form.

You need Dataverse tables and a model-driven app. For routes, each job needs a latitude and longitude. Chrona doesn't turn addresses into map points.

[**Download the latest release**](https://github.com/konfigure8/chrona-scheduler/releases) · [See how Chrona Data Wrangler links your tables](https://chrona365.com/docs/scheduler/data-wrangler) · [See pricing](https://chrona365.com/scheduler/pricing)

## Without Chrona, you build the planning yourself

Your time goes to code, a sync or a spreadsheet, not the app you meant to ship. Planners keep placing jobs by hand, one at a time. The team pays for it in planner time, every day.

## With Chrona, planners check the plan instead of building it

Auto Schedule proposes a plan and draws each route on the map. Planners keep, drop or move what they choose. Apply saves the plan to your own rows, so the rest of your app can use it. You own no planning code, no sync and no spreadsheet. You're the one whose app gives planners a plan to check, on tables the organization already keeps.

[**Download the latest release**](https://github.com/konfigure8/chrona-scheduler/releases) · [See how Chrona Data Wrangler links your tables](https://chrona365.com/docs/scheduler/data-wrangler)

## Questions

### What is Chrona Scheduler?

Chrona Scheduler is field service scheduling software for Power Apps model-driven apps on Microsoft Dataverse. It adds planning inside your app, alongside what you already built. Chrona Data Wrangler links your tables with no code. Auto Schedule plans the work and the road travel between visits, with every route on a map. It follows your skills, rules, territories and preferences. Planners then adjust the plan on the board. The board is a Power Apps component framework (PCF) code component, packaged as a managed solution. It plans the jobs your tables hold, so it isn't tied to one trade.

### How do I schedule my own Dataverse tables without code?

Use Chrona Data Wrangler, which lets makers link tables with no code, inside your app. Open it from the board's gear, under **Data** > **Start setup**. Pick a resource table and any work table with a lookup to it, such as technicians and work orders. Map each field to a column, a linked record or a fixed value, and check the live preview. Then **Review** and **Activate**. Virtual and external tables can't be used. An AI agent connected to the Chrona MCP server can set it up with you. Start with one small, representative planning problem. See [Set it up with an agent](https://chrona365.com/docs/scheduler/data-wrangler#set-it-up-with-an-agent).

### How does Auto Schedule plan the work?

Auto Schedule is a planning engine built on the Timefold constraint solver, not generative AI. In one run it assigns open jobs (work items) to resources with the right skills, hours and territory. It scores each whole plan against your rules. Rules that must hold come first. Planning goals then choose between the plans that keep them. In **Fixed date** it picks who does each work item. In **Date range** it also picks the day and the time, inside each work item's time window. You review the proposal on the board, **Keep** or **Drop** each change, then **Apply** what you kept. See [Auto Schedule](https://chrona365.com/docs/scheduler/auto-schedule).

### How do I optimize technician routes in Power Apps?

Chrona Scheduler's Auto Schedule optimizes technician routes in Power Apps by planning the road travel between jobs. It plans along roads, not straight lines. **Map** shows each resource's route for a day. It shows each route before the run and as proposed, with the travel time and distance the plan saves. Travel and the map cover the USA, Canada, Europe, Australia and New Zealand, with no map account or key. For routes, each job and each resource's start needs a latitude and a longitude. Chrona doesn't turn addresses into map points, but an address control from the PCF Gallery can fill the columns. See [Travel times](https://chrona365.com/docs/scheduler/travel-times) and [The map](https://chrona365.com/docs/scheduler/map).

### How do skills, rules, territory and preferences work?

Auto Schedule uses the skills, rules, territories and preferences in your own tables. Work goes only to a resource that has every skill it needs, with the skill's valid dates. Territories say where each resource works and where each work item is. Preferred resources guide the plan, and excluded resources never get that work item. Availability covers usual hours, shifts, time off and fixed or flexible breaks. Four rules check each drop. They are **Missing skill**, **Outside working hours**, **Not available** and, with travel, **Travel doesn't fit**. Each is **Off**, **Warn** or **Don't allow** in **Scheduler settings** > **Rules**. **Assign anyway** saves a blocked drop and marks it. Auto Schedule follows the same rules.

### Does Chrona Scheduler copy my data?

No, your tables aren't copied. Chrona Data Wrangler reads them where they are, and the board saves each drag to your own work rows. Until you connect Chrona, nothing leaves your environment. A run then sends what it needs to plan. That is times, skills and territories as codes, and coordinates for travel. It sends no names, labels or notes, and each resource goes under a scrambled code. Chrona keeps the travel times it works out, so later runs reuse them. An Auto Schedule run changes nothing in your rows until you select **Apply**. Each scheduler's settings are saved in a row of the Chrona Scheduler table.

### How is Chrona Scheduler different from the Power Apps calendar control?

Chrona Scheduler adds lanes for each resource, drag and drop, rule checks and Auto Schedule. The calendar control shows one table by day, week or month. [See the calendar control comparison](https://chrona365.com/scheduler/compare/calendar-control).

### What do I need before I install Chrona Scheduler, and who sets it up?

You need Dataverse tables and a model-driven app. For routes, each job and each resource's start needs a latitude and longitude. Chrona doesn't turn addresses into map points, but an address control from the PCF Gallery can fill the columns. Travel works in the USA, Canada, Europe, Australia and New Zealand, and one run plans inside one region. An administrator imports the solution and connects Auto Schedule once. A maker then sets up the board with no code. It runs under your app's Power Apps licenses, and only Auto Schedule uses a Chrona account. Microsoft's license rules apply to its own tables. Creating, changing or deleting rows in the work order, bookable resource and booking tables needs a Dynamics 365 license.

### Can I deliver Chrona Scheduler to my clients as a Power Platform partner?

Yes, you can deliver it to your clients. Install it in each client's environment and link their tables with Chrona Data Wrangler, with no code per client. An agent connected to the Chrona MCP server can set it up with you. To talk about delivering it to clients, [contact Chrona](https://chrona365.com/contact).

### Which layouts and languages does it have?

Chrona Scheduler has three layouts and eight languages. The layouts are **Timeline**, **Roster grid** and **Top-down**, with the map beside each. The languages are English, German, French, Spanish, Portuguese, Brazilian Portuguese, Dutch and Italian. They follow your app's Fluent theme, light or dark. The board is built for web and tablet.

### Is the source code available?

Yes, the code is public in [src](src/), under [PolyForm Shield 1.0.0](LICENSE.md). It holds the board and Chrona Data Wrangler for each release. Use it, change it and share it for anything except a product that competes with Chrona.

### Is Chrona Scheduler free?

Yes. Drag and drop with the board rules is free forever. Auto Schedule is free forever for up to five resources a month, with full functionality. Auto Schedule needs your organization's Chrona account. An administrator selects **Connect** in **Scheduler settings**. Chrona then creates the account, with no sign-up form. [See pricing](https://chrona365.com/scheduler/pricing).

## Screenshots

| ![Table picker](docs/images/020-data-wrangler-table-picker.png) | ![Filter conditions](docs/images/020-data-wrangler-filter-conditions.png) |
| --- | --- |
| The table picker lists every table in the environment. It shows the ones that fit, those with a lookup to the resource table. | A filter on an availability source counts only Roster shifts rows whose Status equals "2 Published", with conditions and groups. |
| ![Relationship walker](docs/images/020-data-wrangler-relationship-walker.png) | ![Modifier](docs/images/020-data-wrangler-modifier.png) |
| The relationship walker follows two lookups, from Work order to Customer to Account, ending on Key technician. | A modifier reads Estimated minutes as a length of time, so 90 becomes 1 h 30 min. It is checked against all 127 work orders. |
| ![Live values](docs/images/020-data-wrangler-work-fields-live-values.png) | ![Availability](docs/images/020-data-wrangler-availability.png) |
| Work fields show each thing Chrona needs, your column for it, and the value read live. | Availability covers usual working hours and flexible breaks. |
| ![Skills with dates](docs/images/020-data-wrangler-skills-with-dates.png) | ![Preferences](docs/images/020-data-wrangler-preferences.png) |
| Skills come from a related table, with valid-from and valid-to columns and the sample technician's values read live. | Preferred and excluded technicians are read from your data in three ways. |
| ![Territories](docs/images/020-data-wrangler-territories.png) | ![Missing skill](docs/images/020-drag-rule-missing-skill.png) |
| Territories show where each technician works, read through a related table. | Dragging a work order onto a technician who lacks the skill shows why, before you drop. |
| ![Rules](docs/images/020-rules-choices.png) | ![Resource card](docs/images/020-board-resource-card.png) |
| The rules cover missing skill, outside working hours, not available and travel that doesn't fit. Each is Off, Warn or Don't allow. | A resource's card shows skills with their dates, territory and each day's availability, read from your own tables. |

## Documentation and support

[Install guide](docs/install.md) · [Set up on your own tables](https://chrona365.com/docs/scheduler/data-wrangler) · [The board](https://chrona365.com/docs/scheduler/board) · [Auto Schedule](https://chrona365.com/docs/scheduler/auto-schedule) · [Scheduler settings](https://chrona365.com/docs/scheduler/settings) · [Where things are set up](docs/configure.md) · [Questions](docs/faq.md) · [All pages](docs/README.md) · [llms.txt](llms.txt) for agents

- If something broke, open an [issue](https://github.com/konfigure8/chrona-scheduler/issues/new/choose).
- For a question or an idea, start a [discussion](https://github.com/konfigure8/chrona-scheduler/discussions).
- For anything private, write to support@chrona365.com.
- To roster staff rather than schedule work, see [Chrona Workforce Scheduler](https://chrona365.com/workforce).

Built by Chrona, [chrona365.com](https://chrona365.com).
