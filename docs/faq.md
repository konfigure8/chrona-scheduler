# Questions

## Installing

### The import wizard's Environment Variables step says "2 updates needed". What do I type?
Nothing. The two addresses are filled in already; the heading is the wizard's wording for prefilled values. Select **Import**.

### The import banner says translated labels could not be imported.
The banner may name a language ID. Dataverse installs translated labels only for languages enabled in the environment. The warning does not stop the scheduler import. For example, 1031 is German. See the [language IDs](#languages) below.

### How do I know the import has finished?
The solution appears in the Solutions list, under the **Managed** filter, and the banner above the list reports the result.

### Creating a table right after the import fails with "another Import running".
The platform finishes the import in the background for a minute or so after the banner. Wait a minute and select **Save** again.

### Does anyone need a Chrona account?
Not for drag and drop or for setting a scheduler up in Chrona Data Wrangler: they work without one. Auto Schedule needs your organisation's Chrona account, because its five free resources a month are counted for the account. An administrator connects the environment in **Scheduler settings** > **Auto Schedule** > **Connect**, without a sign-up form.

### Connect says my organisation already has a Chrona account
Each organisation has one Chrona account. Its first environment connects at once. Each further environment needs an owner or admin of the account to approve it in the Chrona Portal, under **Needs your attention**. Then select **Connect** again within 24 hours.

### I updated from a 0.1 version. Where did my scheduler on a view go?
From 0.2.0, Chrona Scheduler is no longer put on a view: each scheduler's board is on its record, on the **Board** tab. You don't need to take Chrona Scheduler off your views before the import. A view that still has it shows a notice that says where the board is now. Nothing is converted: set each scheduler up once in **Scheduler settings** > **Data** > **Start setup**, then set its board in **Scheduler settings** > **Board**. A scheduler's resource mapping, its capacity hours, the overlap rule's **Off** and **Warn**, several views on one scheduler and each view's own display settings don't carry over.

## Setting up a scheduler

### The Board tab says the scheduler isn't set up yet.
Select **Scheduler settings** there, or the gear on the board, then **Data** > **Start setup**, and activate a setup. See [Set up on your own tables](https://chrona365.com/docs/scheduler/data-wrangler).

### My work table isn't offered.
Chrona Data Wrangler offers a work table only when it has a lookup to the resource table you picked. Add a lookup column, for example Assigned to, pointing at your resource table. Virtual and external tables can't be used.

### My new columns are not offered.
After adding columns, select **Publish all customizations** under Solutions, then open Chrona Data Wrangler again.

## Using it

### What is saved when I drag a work item?
Its resource lookup and, when you move it in time, its start and end, on your own row, at once. With travel on, the trips the move changes are saved in its **Travel** column too.

### What does Auto Schedule send?
The work items and resources of the run's planning window: their times, their skills and territories as codes, and with travel on their coordinates. Each work item goes by its record id; each resource goes as a keyed one-way hash of its id. No names, labels or notes travel. From Chrona, only coordinates go on to its routing sources. With the map open, the board also sends Chrona the coordinates of the routes it draws and reads Chrona's own map file. Until you connect, nothing leaves your environment. The answer comes back as a proposal on the board; nothing is written until you select **Apply**.

### What does a connected environment cost?
Nothing for the scheduler. Auto Schedule is free forever for up to five resources a month on your Chrona account: each resource in a run counts once a month, across every scheduler, site and environment. Above five, start a free trial or subscribe in [Plan and billing](https://chrona365.com/docs/account/billing#chrona-scheduler). Travel times and the map are included with every Chrona account: you need no map account and no key, and Chrona charges nothing for them. Scenario solutions such as Chrona Workforce Scheduler are licensed separately.

### What happens above five resources?
Auto Schedule says it can't run, with the reason: "This run would bring Auto Schedule to 6 resources this month, and 5 are free." Start a free trial or subscribe in Plan and billing, or plan fewer resources with **Which resources**. Scheduling by hand keeps working.

## Languages

Chrona Scheduler supports English, German, French, Spanish, Portuguese, Brazilian Portuguese, Dutch and Italian. Download the current package from [GitHub releases](https://github.com/konfigure8/chrona-scheduler/releases).

| Language | Language ID in the solution |
| --- | --- |
| English | 1033 |
| German | 1031 |
| French | 1036 |
| Spanish | 3082 |
| Portuguese | 2070 |
| Brazilian Portuguese | 1046 |
| Dutch | 1043 |
| Italian | 1040 |

The user's Power Apps language selects available scheduler text. Dataverse installs translated table and view labels only for languages enabled in the environment.

## Removing the solution

Delete the solution from the Solutions list. The platform refuses to delete a solution that something of yours still depends on, such as an app with the Chrona Scheduler table, and names it: take it out first.

## Help

support@chrona365.com
