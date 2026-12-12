# Install Chrona Scheduler

Chrona Scheduler is a drag-and-drop scheduler on your own Dataverse tables: one table of resources, such as technicians, and one table of work, such as jobs or visits. It runs inside your model-driven apps. Drag and drop needs no Chrona account. Auto Schedule needs your organisation's Chrona account and is free for five resources a month; an administrator connects your environment in one step, with no sign-up form.

**Set up with an AI agent:** connect the **Chrona MCP** server at `https://mcp.chrona365.com/mcp` (Streamable HTTP, authentication **None**) for the install guide and ordered configuration requests. [Set up your agent](https://chrona365.com/install-with-an-agent), or follow the manual steps below. Chrona MCP supplies guidance; changes need your agent's separately authenticated Dataverse tools. See [Install with an agent](#install-with-an-agent) for the connector and permissions.

## What you need

- A Power Platform environment with Dataverse, where you are a System Administrator or System Customizer.
- `01-ChronaScheduler_<version>_managed.zip`, the file in this download, with the release in its name, for example `01-ChronaScheduler_0_1_24_managed.zip`. New downloads: take `ChronaScheduler-<version>.zip` from https://github.com/konfigure8/chrona-scheduler/releases, not the Source code archives; it holds the package and this guide.
- A table of resources, and a table of work with a lookup to it. Virtual and external tables can't be used.

## 1. Import the solution

1. Open https://make.powerapps.com and pick your environment at the top right.
2. Select **Solutions**, then **Import solution**.
3. Select **Browse**, choose `01-ChronaScheduler_<version>_managed.zip`, then select **Next**.
4. The wizard shows an **Environment Variables** step with two addresses already filled in. Its heading may say **2 updates needed**; that is the wizard's wording for the prefilled values. Leave them as they are and select **Import**.
5. The solution appears in the list when the import has finished, and the banner reports that Chrona Scheduler was imported. The banner may also say that translated labels for a language could not be imported. Dataverse installs labels only for languages enabled in the environment; this warning does not stop the scheduler import.

The solution is managed. You do not edit it; you update it by importing a newer version. The **Managed** filter on the Solutions page lists it. To remove it later, delete the solution from the Solutions list. The platform refuses to delete a solution that something of yours still depends on, such as an app with the Chrona Scheduler table, and names it: take it out first.

**Updating from a 0.1 version:** version 0.2.0 no longer puts Chrona Scheduler on a view. Import it over your current version; you don't need to take Chrona Scheduler off your views first. A view that still has it then shows a notice in place of the board and of the view's rows. The rows are unchanged: select **Read Only Grid** on the command bar to see them, and take Chrona Scheduler off that view when it suits you. Nothing is converted: after the import, set each scheduler up once (section 4). A scheduler's resource mapping, its capacity hours, the overlap rule's **Off** and **Warn**, several views on one scheduler and each view's own display settings don't carry over.

## 2. Give people access

- People who use the scheduler need the security role **Chrona Scheduler User**.
- People who configure it need **Chrona Scheduler Admin**.
- System Administrators need nothing more.

Assign roles in the Power Platform admin center: **Environments**, your environment, **Settings**, **Users + permissions**, **Users**, select the user, **Manage security roles**.

### If your environment enforces a strict content security policy

The board calls Chrona from the browser, so allow its two addresses for connections. In the Power Platform admin center select **Environments**, your environment, **Settings**, **Privacy + Security**, then **Content security policy**. On **App (model-driven)**, turn **Use default connect-src** off and add `https://api.chrona365.com` and `https://maps.chrona365.com`, then select **Save**. Without them, Auto Schedule and the map can't reach Chrona.

## 3. Add Chrona Scheduler to your app

Planners open each scheduler from its record, and its board is on the record's **Board** tab. Add the **Chrona Scheduler** table to a model-driven app:

1. In https://make.powerapps.com, select **Apps** and open your app with **Edit**.
2. Select **Add page**, **Dataverse table**, pick **Chrona Scheduler** and select **Add**.
3. Select **Save**, then **Publish**.

## 4. Create a scheduler and set it up

1. Play the app and open **Chrona Scheduler**. Select **New**: the **Board** tab shows **New scheduler**. Enter the **Name**, pick the **Time zone** the scheduler runs on, and select **Create scheduler**. Every other setting starts as the page lists it; you change any of them later in **Scheduler settings**.
2. The scheduler opens on its **Board** tab, which says it isn't set up yet. Select **Start setup** there: **Scheduler settings** open on **Data**. Select **Start setup** in **Data** to open Chrona Data Wrangler.
3. **Connect**: pick the **Resource table**, the **Work table** and the **Planning mode** (**Manual**, **Fixed date** or **Date range**).
4. **Resources** and **Work**: pick the column for each field, and which records the scheduler plans.
5. **Review**: fix what it lists, then select **Activate**.

The **Board** tab then shows your resources, with the work that has no resource in the list beside them. See [Set up on your own tables](https://chrona365.com/docs/scheduler/data-wrangler) and [The board](https://chrona365.com/docs/scheduler/board).

## Install with an agent

Connect your agent to Chrona MCP for this guide and the requests in order. Chrona MCP needs no sign-in and cannot access your environment. Your agent also needs separately authenticated Dataverse tools: Dataverse MCP handles reads and the scheduler row; importing the solution needs the Dataverse CLI or another authenticated Web API client; the setup's actions need that client or the Dataverse MCP tool that runs a Custom API. Adding the table to your app is yours. [Set up your agent](https://chrona365.com/install-with-an-agent).

Give the agent your environment's address and https://github.com/konfigure8/chrona-scheduler, then answer its questions: the scheduler's name and its time zone.

The agent can also set the scheduler up in Chrona Data Wrangler for you, with the same checks as the page. Saving and activating a setup needs **Chrona Scheduler Admin**. See [Set it up with an agent](https://chrona365.com/docs/scheduler/data-wrangler#set-it-up-with-an-agent). Or set the scheduler up yourself (section 4).

- Agents that take a URL, such as Claude Code or VS Code: add `https://mcp.chrona365.com/mcp` as an MCP server named Chrona Scheduler.
- Copilot Studio: after the import, the connector **Chrona Scheduler** is in your environment. In the agent's **Tools** page select **Add a tool**, search for **Chrona Scheduler**, select it, then **Add to agent**. Without the import, add it by address: **Add a tool**, **New tool**, **Model Context Protocol**, the address above, authentication **None**.
- If a data policy blocks custom connectors in your environment, an admin adds Chrona Scheduler to the policy's business data group; the server keeps none of your data, only a count of tool calls per day.

When a tool asks for a description, use: Chrona Scheduler, the install guide, the install as ordered Dataverse Web API requests, and for Chrona Workforce Scheduler agreement setup, roster import mapping and a link to the board.

## What works before you connect

Drag work onto a resource or to another time, pin and unpin it, and unschedule it. Every change is saved to your own rows. Right-click a work item for **Show details**, or open it on its own form.

## Settings

The gear on the board opens **Scheduler settings**: the scheduler's name and time zone, Chrona Data Wrangler, the board, the planning window of a run and the rules for a drop by hand. See [Scheduler settings](https://chrona365.com/docs/scheduler/settings).

## Auto Schedule

On a scheduler set up in **Fixed date** or **Date range**, Auto Schedule asks the Chrona service to plan the work: who does each work item and, in Date range, when. An administrator first connects the environment in **Scheduler settings** > **Auto Schedule** > **Connect**; connecting does not ask you to sign up. If your organisation's Chrona account has already connected an environment, an owner or admin of that account approves each further environment in the Chrona Portal first. Auto Schedule is free for up to five resources a month on your organisation's Chrona account, counted once across every scheduler, site and environment. Above five resources in a month, Auto Schedule says it can't run and why: start a free trial or subscribe in [Plan and billing](https://chrona365.com/docs/account/billing#chrona-scheduler). An answer arrives as a proposal on the board: review it, **Keep** or **Drop** each change, and select **Apply**. Nothing is written before that. See [Auto Schedule](https://chrona365.com/docs/scheduler/auto-schedule).

To plan road travel between work items, turn **Plan travel between locations** on in Chrona Data Wrangler and set **Travel time adjustment**. Travel times are included: you need no map account and no key. Travel is worked out for places in the USA, Canada, Europe, Australia and New Zealand. See [Travel times](https://chrona365.com/docs/scheduler/travel-times).

Until you connect Chrona for Auto Schedule, nothing leaves your environment. Once connected, a run sends Chrona the work items and resources of its planning window with no names. With travel on, it sends their coordinates too, and from Chrona only coordinates go on to its routing sources.

## Help

support@chrona365.com
