import * as React from 'react';
import { useMemo, useState } from 'react';
import { Option } from '@fluentui/react-components';
import { SearchCombobox } from '@chrona/data-wrangler';
import type { ZoneChoice, ZoneList } from './host';

/*
 * The time zone: a search over the list, as Scheduler settings' General section and the create state both draw it.
 * Typing only filters; a zone is set only by picking one, so no typed name reaches the column.
 */

const fold = (text: string): string => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/_/g, ' ').toLowerCase();

export function ZonePicker(props: { value: string; list: ZoneList; onPick: (zone: string) => void; onBlur?: () => void; disabled?: boolean; words: { readonly timeZoneSearch: string; readonly timeZoneNoMatch: string }; clearLabel: string; className: string }): JSX.Element {
    const [query, setQuery] = useState<string | null>(null);
    const picked = props.list.choices.filter((one) => one.id === props.value)[0];
    const shown = useMemo<readonly ZoneChoice[]>(() => {
        if (query === null) return props.list.choices;
        const asked = fold(query).split(/[\s/,]+/).filter(Boolean);
        return props.list.choices.filter((one) => asked.every((word) => one.search.indexOf(word) >= 0));
    }, [props.list, query]);
    return (
        <SearchCombobox
            // The typed search can be cleared: the whole list shows again and the picked zone stays picked.
            query={query}
            onClear={() => setQuery('')}
            clearLabel={props.clearLabel}
            className={props.className}
            data-setting="timeZone"
            disabled={props.disabled}
            placeholder={props.words.timeZoneSearch}
            value={query !== null ? query : picked ? picked.label : props.value}
            selectedOptions={picked ? [picked.id] : []}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
            onBlur={props.onBlur}
            onOptionSelect={(_event, data) => {
                // Fluent clears the selection while the user types; that is no pick.
                if (!data.optionValue) return;
                if (data.optionValue !== props.value) props.onPick(data.optionValue);
                setQuery(null);
            }}
            onOpenChange={(_event, data) => {
                if (!data.open) setQuery(null);
            }}
        >
            {shown.length > 0 ? shown.map((one) => <Option key={one.id} value={one.id} text={one.label}>{one.label}</Option>) : <Option key="no-match" value="" text={props.words.timeZoneNoMatch} disabled>{props.words.timeZoneNoMatch}</Option>}
        </SearchCombobox>
    );
}
