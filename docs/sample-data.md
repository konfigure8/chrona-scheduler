# Try Chrona Scheduler with sample data

Chrona Scheduler sample adds a made-up field service business to your environment: technicians, work orders, customers and the tables around them, in their own sample tables. Its app, **Sample field service**, opens on the **Sample data** page. There you load a sample week and follow a checklist that sets Chrona Scheduler up on it. Your own data isn't touched.

## What you need

- A Power Platform environment with Dataverse, where you are a System Administrator or System Customizer. A trial or developer environment is the best place.
- The two files in this download, with the release in their names: `01-ChronaScheduler_<version>_managed.zip` and `04-ChronaSchedulerSample_<version>_managed.zip`.

## 1. Import both solutions

1. Open https://make.powerapps.com and pick your environment at the top right.
2. Select **Solutions**, then **Import solution**.
3. Select **Browse**, choose `01-ChronaScheduler_<version>_managed.zip`, then **Next**, then **Import**. If Chrona Scheduler is already installed at this version, skip it.
4. When the import has finished, import `04-ChronaSchedulerSample_<version>_managed.zip` the same way.

## 2. Load the sample week

1. Select **Apps** and play **Sample field service**. It opens on **Sample data**.
2. Select **Load sample week**. A progress bar runs; the page then lists what it wrote, table by table. The week starts on the first Monday from today.
3. Follow the **Setup checklist** on the same page. Each step ticks itself when it's done.

## Who can use it

- People who load and plan the sample need the security role **Sample tables user**, plus **Chrona Scheduler User**.
- Setting a scheduler up needs **Chrona Scheduler Admin**.
- System Administrators need nothing more.

## Remove it

Delete **Chrona Scheduler sample** from the Solutions list. That removes the sample tables, every sample row and the app in one step. Chrona Scheduler and your schedulers stay.
