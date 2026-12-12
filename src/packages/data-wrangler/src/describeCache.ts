// The pickers' reads, kept for the session (Docs/operations/briefs/picker-warm-cache.md; Matt 2026-11-25: "yes do it
// as the next tuning loop"): one home for what chr_AdapterDescribe answers about tables, columns and the tables around
// them, used by every picker of the family, and the reads the page starts in the background when the Data section
// opens. The cache holds answers and derives nothing: which columns fit, how deep a path goes and what a search finds
// stay the server's (no copy of a server rule in the page). Nothing here touches the screen: tests/describe-cache.test.mjs
// runs this module as it is.

/** Reads kept by their request: each is asked once, and whoever asks while it is on its way shares that one request. */
export interface KeptReads<R> {
    /** The answer for a key: the one already held or on its way, else `read` is started and kept. A failed read is not kept. */
    readonly once: (key: string, read: () => Promise<R>) => Promise<R>;
    /** Drops every read, also one on its way: the next ask reads again. */
    readonly drop: () => void;
    readonly holds: (key: string) => boolean;
    readonly size: () => number;
}

/**
 * A cache of reads by key. `good` says whether an answer is one to keep: a failed read is never kept, so the next ask
 * reads again and the failure shows where it happened (AGENTS.md section 0.1). A read that rejects is not kept either.
 * A read dropped while on its way still answers whoever waits for it, and is not put back.
 */
export function keptReads<R>(good: (answer: R) => boolean): KeptReads<R> {
    let held = new Map<string, Promise<R>>();
    return {
        once: (key, read) => {
            const before = held.get(key);
            if (before) return before;
            const map = held;
            let mine: Promise<R>;
            const forget = (): void => {
                if (map.get(key) === mine) map.delete(key);
            };
            mine = read().then(
                (answer) => {
                    if (!good(answer)) forget();
                    return answer;
                },
                (cause) => {
                    forget();
                    throw cause;
                },
            );
            map.set(key, mine);
            return mine;
        },
        drop: () => {
            held = new Map<string, Promise<R>>();
        },
        holds: (key) => held.has(key),
        size: () => held.size,
    };
}

/** The parts of chr_AdapterDescribe that describe tables and columns: the pickers' reads. The setup itself and a column's records are read each time. */
export const KEPT_PARTS: readonly string[] = ['tables', 'table', 'sources'];

/** Whether a request is one of the pickers' reads, which the session keeps. */
export function isKept(request: unknown): boolean {
    const part = request && typeof request === 'object' ? (request as { part?: unknown }).part : undefined;
    return typeof part === 'string' && KEPT_PARTS.indexOf(part) >= 0;
}

/** A request as a key: the same members give the same key, in whatever order they were written. */
export function requestKey(value: unknown): string {
    if (Array.isArray(value)) return '[' + value.map(requestKey).join(',') + ']';
    if (value && typeof value === 'object') {
        const held = value as Record<string, unknown>;
        return '{' + Object.keys(held).filter((key) => held[key] !== undefined).sort().map((key) => JSON.stringify(key) + ':' + requestKey(held[key])).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
}

// ------------------------------------------------------------ the warm reads

/** The most pages of one list a warm read follows: a list longer than that is read on by the picker that shows it. */
export const WARM_PAGES = 8;
/** The lookups of a picked table whose levels are read ahead: the record's maker and its owner. */
export const WARM_LOOKUPS: readonly string[] = ['createdby', 'ownerid'];
/** The most levels read ahead past the two tables. */
export const WARM_LEVELS = 2;

/** The reads a session warms, as the page itself asks them (so a picker finds the very request): at most six lists and levels. */
export interface WarmTables {
    readonly resource: string;
    readonly work: string;
}

/**
 * The background reads when the Data section opens: Connect's table list; with a resource table its work list and its
 * own first level; with a work table that table's first level; and the levels its maker's and owner's lookups reach
 * (the user's level is the slow one), each with the first page of the tables whose rows belong to it. A fixed number
 * of reads whatever the number of tables: two lists, two tables, and at most two levels with a page of rows each; a
 * list comes in pages, of which at most WARM_PAGES are followed. `read` is the session's kept read, so nothing is read
 * twice and a picker opened meanwhile shares the request. `shown` resolves once the tab is visible: nothing is asked
 * while it is hidden. A read that fails stops its own chain and is not kept; the picker that needs it reads it again
 * and shows the failure. It answers the number of calls it made or shared.
 */
export async function warmReads(read: (request: Record<string, unknown>) => Promise<Record<string, unknown> | null>, tables: WarmTables, shown: () => Promise<void>): Promise<number> {
    let calls = 0;
    const one = async (request: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
        await shown();
        calls++;
        return read(request);
    };
    /** A list or a table in its pages; it answers the first page. */
    const pages = async (request: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
        const first = await one(request);
        let page = first;
        let before = '';
        for (let count = 1; page && count < WARM_PAGES; count++) {
            const next = page.continuation;
            if (typeof next !== 'string' || !next || next === before) break;
            before = next;
            page = await one(Object.assign({}, request, { continuation: next }));
        }
        return first;
    };
    const levels: string[] = [];
    const table = async (name: string): Promise<void> => {
        const first = await pages({ part: 'table', table: name });
        const described = first ? (first.table as { relationships?: unknown } | undefined) : undefined;
        const relationships = described && Array.isArray(described.relationships) ? (described.relationships as { kind?: unknown; lookup?: unknown; table?: unknown }[]) : [];
        const ahead: string[] = [];
        relationships.forEach((relation) => {
            if (!relation || relation.kind !== 'lookup' || typeof relation.lookup !== 'string' || typeof relation.table !== 'string' || !relation.table) return;
            if (WARM_LOOKUPS.indexOf(relation.lookup) < 0 || relation.table === tables.resource || relation.table === tables.work) return;
            // Claimed before anything is awaited: the two tables' reads run side by side and share the levels' bound.
            if (levels.indexOf(relation.table) >= 0 || levels.length >= WARM_LEVELS) return;
            levels.push(relation.table);
            ahead.push(relation.table);
        });
        await Promise.all(ahead.map((level) => Promise.all([pages({ part: 'table', table: level, rows: false }), one({ part: 'table', table: level, rows: true })])));
    };
    const work: Promise<unknown>[] = [pages({ part: 'tables' })];
    if (tables.resource) work.push(pages({ part: 'tables', resourceTable: tables.resource }), table(tables.resource));
    if (tables.work && tables.work !== tables.resource) work.push(table(tables.work));
    await Promise.all(work);
    return calls;
}
