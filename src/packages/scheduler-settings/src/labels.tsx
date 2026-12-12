import * as React from 'react';
import { InfoLabel, tokens } from '@fluentui/react-components';
import type { LabelProps } from '@fluentui/react-components';
import { focusQuietly } from '@chrona/data-wrangler';

/*
 * The label of a setting with its info button, as Scheduler settings and the create state of a new scheduler draw it.
 */

/**
 * An info text takes the focus as it opens without scrolling the form (data-wrangler setupShell.tsx, focusQuietly): the
 * popover's own focus, which scrolls, is off.
 */
export const QUIET = { unstable_disableAutoFocus: true };

/**
 * A setting's label with its info button: what the setting does and what changes. After a required label's asterisk
 * the button keeps a small gap, so its focus ring does not cover the asterisk.
 */
export function labelOf(text: string, info: string, words: { readonly moreInfo: string }, marker: string): { children: (component: unknown, props: LabelProps) => JSX.Element } {
    return {
        children: (_component: unknown, props: LabelProps) => (
            <InfoLabel {...props} info={{ children: <span data-setting-info={marker} style={{ whiteSpace: 'pre-line' }}>{info}</span>, ref: focusQuietly }} infoButton={{ 'aria-label': words.moreInfo, popover: QUIET, style: props.required ? { marginLeft: tokens.spacingHorizontalXS } : undefined } as never}>
                {text}
            </InfoLabel>
        ),
    };
}

