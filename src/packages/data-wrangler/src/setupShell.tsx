import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Combobox, InfoLabel, Input, Link, Popover, PopoverSurface, Portal, PopoverTrigger, Spinner, createFocusOutlineStyle, makeStyles, mergeClasses, shorthands, tokens, typographyStyles } from '@fluentui/react-components';
import type { ComboboxProps, InputProps, LabelProps } from '@fluentui/react-components';
import { CheckmarkCircle20Filled, Dismiss12Regular, Search16Regular, ErrorCircle12Filled, ErrorCircle16Filled, ErrorCircle20Filled, Info16Filled, Info16Regular, Warning12Filled, Warning20Filled, bundleIcon, iconFilledClassName, iconRegularClassName } from '@fluentui/react-icons';
import { L, fill } from './setupWords';
import { namesLine } from './setupLogic';
import type { ActionResult, Failure, RecordRef, StateKind } from './setupLogic';
import { isKept, keptReads, requestKey, warmReads } from './describeCache';
import type { KeptReads, WarmTables } from './describeCache';

// The frame every step sits in: styles from the host's Fluent tokens only, the calls to the four setup actions, and
// the pieces the steps share (a read that waits, a read that failed, the state marks, the empty state before Connect).
// Look, layout and wording follow Docs/shared/chrona-data-wrangler/prototype/index.html.
export const useStyles = makeStyles({
    panel: { boxSizing: 'border-box', width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1, borderRadius: tokens.borderRadiusMedium, boxShadow: tokens.shadow2, fontFamily: tokens.fontFamilyBase, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
    heading: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalXL, rowGap: tokens.spacingVerticalS, padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalM}` },
    titleRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS },
    titleIcon: { display: 'inline-flex', flexShrink: 0, color: tokens.colorBrandForeground1 },
    title: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere' },
    meta: { display: 'block', marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    headTools: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXS, marginLeft: 'auto' },
    badges: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, paddingTop: tokens.spacingVerticalXS },
    tabs: { padding: `0 ${tokens.spacingHorizontalM}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, overflowX: 'auto' },
    ring: { boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: tokens.borderRadiusCircular, border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontWeight: tokens.fontWeightRegular },
    good: { display: 'inline-flex', color: tokens.colorStatusSuccessForeground1 },
    bad: { display: 'inline-flex', color: tokens.colorStatusDangerForeground1 },
    warn: { display: 'inline-flex', color: tokens.colorStatusWarningForeground1 },
    hidden: { position: 'absolute', width: '1px', height: '1px', margin: '-1px', padding: 0, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap' },
    bar: { margin: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalXXL} 0` },
    // The draft's notice sits over the step tabs: it keeps its distance from them (the UI review, 2026-11-25).
    barOverTabs: { marginBottom: tokens.spacingVerticalS },
    block: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalXXL}`, minWidth: 0 },
    blockTitle: { margin: 0, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300, fontWeight: tokens.fontWeightSemibold },
    empty: { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', rowGap: tokens.spacingVerticalM, maxWidth: '480px', margin: '0 auto', padding: `calc(${tokens.spacingVerticalXXL} * 2) ${tokens.spacingHorizontalL}` },
    emptyTitle: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold },
    soft: { color: tokens.colorNeutralForeground2 },
    wait: { display: 'flex', alignItems: 'center', padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalS}`, color: tokens.colorNeutralForeground2 },
    fail: { display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr)', columnGap: tokens.spacingHorizontalS, alignItems: 'start', padding: tokens.spacingVerticalS },
    failIcon: { display: 'inline-flex', paddingTop: tokens.spacingVerticalXXS, color: tokens.colorStatusDangerForeground1 },
    failAgain: { marginLeft: tokens.spacingHorizontalSNudge, verticalAlign: 'middle' },
    footer: { position: 'sticky', bottom: 0, zIndex: 8, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalXXL}`, borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, backgroundColor: tokens.colorNeutralBackground1, borderRadius: `0 0 ${tokens.borderRadiusMedium} ${tokens.borderRadiusMedium}` },
    footerDirty: { boxShadow: tokens.shadow8 },
    // While content is under the bar (useBarInView): the bar's own edge, from the elevation ladder.
    footerOver: { boxShadow: tokens.shadow8 },
    // The control 640 pixels wide or less: the bar is tighter, so it stays within about a third of what is visible.
    footerTight: { rowGap: tokens.spacingVerticalXS, padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}` },
    // The status keeps to two lines; its title holds the whole.
    statusText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minWidth: 0 },
    footerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalM },
    status: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, minWidth: 0, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    statusLink: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    actions: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS, marginLeft: 'auto' },
    toastActs: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS },
    // Connect
    blockLine: { borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    blockIntro: { margin: `calc(${tokens.spacingVerticalS} * -1) 0 0`, maxWidth: '720px', color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', columnGap: tokens.spacingHorizontalXXL, rowGap: tokens.spacingVerticalXXL, maxWidth: '1100px', alignItems: 'start' },
    cell: { display: 'flex', flexDirection: 'column', minWidth: 0, borderRadius: tokens.borderRadiusMedium },
    flash: { boxShadow: `0 0 0 ${tokens.strokeWidthThick} ${tokens.colorBrandStroke1}` },
    picker: { width: '100%', minWidth: 0 },
    option: { display: 'flex', flexDirection: 'column', minWidth: 0 },
    // A line in a list that is no option: nothing matches, nothing to pick. Level with the options' text.
    listNote: { padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalSNudge} ${tokens.spacingHorizontalXXXL}`, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    // Under a table's box while its list is read or after its read failed, where the hint and the error sentence go.
    under: { marginTop: tokens.spacingVerticalXXS },
    notRead: { padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalS}`, color: tokens.colorNeutralForeground2 },
    // A mode's own label keeps the page's text colour in every state; Fluent's unpicked label is weaker than the description under it.
    radioLabel: { color: tokens.colorNeutralForeground1 },
    // No mode picked yet: each radio's mark has the red border, as a required control not set has (setup-pages.md 5.3).
    // The selectors repeat Fluent's own for the mark, one element more specific, so they hold at rest and under the pointer.
    modeUnset: {
        '& input:enabled:not(:checked) ~ .fui-Radio__indicator': { borderTopColor: tokens.colorPaletteRedBorder2, borderRightColor: tokens.colorPaletteRedBorder2, borderBottomColor: tokens.colorPaletteRedBorder2, borderLeftColor: tokens.colorPaletteRedBorder2 },
        '& input:enabled:not(:checked):hover ~ .fui-Radio__indicator': { borderTopColor: tokens.colorPaletteRedBorder2, borderRightColor: tokens.colorPaletteRedBorder2, borderBottomColor: tokens.colorPaletteRedBorder2, borderLeftColor: tokens.colorPaletteRedBorder2 },
    },
    // The switch's label ends with the switch's own padding: the info button is pulled back to sit just after the label,
    // and the line under the switch up to sit under the label as a mode's description does.
    switchInfo: { display: 'inline-flex', marginLeft: `calc(${tokens.spacingHorizontalMNudge} * -1)` },
    // Plan travel's info button: the gap a field label's info button has (Travel time adjustment), spacingHorizontalXS past the label.
    switchInfoGap: { marginLeft: `calc(${tokens.spacingHorizontalXS} - ${tokens.spacingHorizontalS})` },
    switchNote: { marginTop: `calc(${tokens.spacingVerticalM} * -1)` },
    // The quiet line under a row of time pickers whose list leaves times out: why it is short. A line of the row's own,
    // so it widens no column and moves no box.
    avTimeNote: { display: 'block', flexBasis: '100%', marginTop: `calc(${tokens.spacingVerticalXS} * -1)`, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    optionNote: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, overflowWrap: 'anywhere' },
    records: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, marginTop: tokens.spacingVerticalS, minWidth: 0 },
    caption: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    tableWrap: { border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium, overflowX: 'auto', maxWidth: '100%' },
    nameCell: { overflowWrap: 'anywhere' },
    openCell: { textAlign: 'end', whiteSpace: 'nowrap' },
    openLink: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    // One run of text with its info button after the last word, so the button never wraps alone to the line's start.
    zone: { display: 'block', marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2 },
    zoneInfo: { display: 'inline-block', verticalAlign: 'middle', marginLeft: tokens.spacingHorizontalXXS },
    blockTop: { borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    modeField: { maxWidth: '640px', borderRadius: tokens.borderRadiusMedium },
    // Under a picked mode, level with the radio's label (the radio's mark and its two gaps are 32 pixels).
    after: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, padding: `0 ${tokens.spacingHorizontalXS} ${tokens.spacingVerticalSNudge} ${tokens.spacingHorizontalXXXL}` },
    switchRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', marginLeft: `calc(${tokens.spacingHorizontalS} * -1)` },
    // Travel time adjustment and Longest trip under Plan travel: one column of a fixed width, so a field keeps its width whatever its message says.
    travelSet: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, marginTop: tokens.spacingVerticalS, width: '360px', maxWidth: '100%' },
    travelField: { borderRadius: tokens.borderRadiusMedium },
    len: { display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS },
    // Wide enough for the longest language's "No limit" placeholder (German "Unbegrenzt").
    tripInput: { width: '120px', minWidth: 0 },
    tripUnit: { width: '112px', minWidth: 'unset' },
    // The two table steps: a rail of sections and one pane (setup-pages.md section 3)
    split: { display: 'grid', gridTemplateColumns: '272px minmax(0, 1fr)', alignItems: 'stretch', minHeight: '480px' },
    // The control 800 pixels wide or less (its own width, stylesAt): the rail goes above the pane.
    splitStacked: { gridTemplateColumns: 'minmax(0, 1fr)', minHeight: 0 },
    rail: { alignItems: 'stretch', rowGap: tokens.spacingVerticalXXS, padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalL} ${tokens.spacingHorizontalM}`, minWidth: 0 },
    railItem: { gridTemplateColumns: 'auto minmax(0, 1fr)', justifyContent: 'stretch', justifyItems: 'stretch', textAlign: 'start', paddingTop: tokens.spacingVerticalS, paddingBottom: tokens.spacingVerticalS, borderRadius: tokens.borderRadiusMedium },
    railPicked: { backgroundColor: tokens.colorBrandBackground2 },
    railIcon: { display: 'inline-flex', color: tokens.colorNeutralForeground2 },
    railContent: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS, minWidth: 0, padding: 0 },
    // The text takes the room the mark or count leaves; the count never shrinks under it, so a long summary wraps beside it.
    railText: { display: 'flex', flexDirection: 'column', flex: '1 1 0', minWidth: 0 },
    railTitle: { color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere' },
    explainRoot: { display: 'inline-flex', alignItems: 'flex-start', maxWidth: '100%', '& > label': { minWidth: 0 } },
    railSum: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontWeight: tokens.fontWeightRegular, whiteSpace: 'normal', overflowWrap: 'anywhere' },
    railAttention: { color: tokens.colorStatusWarningForeground1 },
    railMark: { display: 'inline-flex', flexShrink: 0, alignItems: 'center' },
    railCount: { display: 'inline-flex', flexShrink: 0, alignSelf: 'center', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontWeight: tokens.fontWeightRegular, whiteSpace: 'nowrap' },
    railFix: { color: tokens.colorStatusDangerForeground1 },
    railOptional: { color: tokens.colorNeutralForeground3 },
    pane: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL, padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalXXL}`, minWidth: 0, borderLeft: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    paneStacked: { borderLeft: 'none', borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalL} ${tokens.spacingVerticalXL}` },
    paneTitle: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold },
    paneBody: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, minWidth: 0 },
    note: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, maxWidth: '960px', color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    sampleRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalS },
    sampleField: { gridTemplateColumns: 'auto minmax(0, 240px)', columnGap: tokens.spacingHorizontalS, alignItems: 'center', maxWidth: '100%' },
    samplePicker: { minWidth: 0, width: '100%' },
    // The Fields table (sections 7.2 and 8.2)
    fieldsTable: { minWidth: '860px', tableLayout: 'fixed' },
    colNeed: { width: '23%' },
    colColumn: { width: '31%' },
    colMods: { width: '136px' },
    colState: { width: '40px' },
    groupRow: { backgroundColor: tokens.colorNeutralBackground2 },
    groupCell: { height: 'auto', paddingTop: tokens.spacingVerticalXS, paddingBottom: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontWeight: tokens.fontWeightSemibold },
    cellTop: { height: 'auto', verticalAlign: 'top', paddingTop: tokens.spacingVerticalS, paddingBottom: tokens.spacingVerticalS },
    valueCell: { overflowWrap: 'break-word', paddingTop: tokens.spacingVerticalM },
    noWrap: { whiteSpace: 'nowrap' },
    stateCell: { textAlign: 'center', paddingTop: tokens.spacingVerticalM },
    valueUnit: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, minWidth: 0 },
    underLine: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, '& svg': { marginTop: tokens.spacingVerticalXXS } },
    underBad: { color: tokens.colorPaletteRedForeground1 },
    underSoft: { color: tokens.colorNeutralForeground3 },
    endQuestion: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: tokens.spacingHorizontalM, marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    endLabel: { display: 'inline-flex', alignItems: 'center' },
    valueProblem: { display: 'inline-flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, '& svg': { marginTop: tokens.spacingVerticalXS } },
    defaultTag: { marginLeft: tokens.spacingHorizontalXS },
    // The filter editor (section 10): the two choices, then a box of lines. A line is a grid of column, operator, value
    // and Remove; under 820 pixels of its own width the value goes to a second row, under 520 every part has its own row.
    filterEditor: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, maxWidth: '960px', minWidth: 0, borderRadius: tokens.borderRadiusMedium, outlineStyle: 'none' },
    filterBox: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, boxSizing: 'border-box', minWidth: 0, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground2 },
    filterRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS },
    filterLabel: { fontWeight: tokens.fontWeightSemibold },
    // The line that counts sits at the box's leading edge, where the count will read.
    filterCounting: { alignSelf: 'flex-start' },
    // A failed read inside the box lines up with the lines above it: no padding at its sides.
    filterFail: { '& > div': { paddingLeft: 0, paddingRight: 0, paddingTop: tokens.spacingVerticalXS, paddingBottom: tokens.spacingVerticalXS } },
    // Wide enough for the longest join word of the eight languages on one line.
    filterJoin: { width: '216px', minWidth: 'unset', maxWidth: '100%' },
    condLine: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
    cond: { display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1.2fr) 32px', gridTemplateAreas: '"f o v x"', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, alignItems: 'start' },
    condTwo: { gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 32px', gridTemplateAreas: '"f o x" "v v x"' },
    condStack: { gridTemplateColumns: 'minmax(0, 1fr) 32px', gridTemplateAreas: '"f x" "o x" "v x"' },
    condF: { gridArea: 'f', display: 'flex', minWidth: 0 },
    condO: { gridArea: 'o', minWidth: 0 },
    condV: { gridArea: 'v', minWidth: 0 },
    condX: { gridArea: 'x' },
    condControl: { width: '100%', minWidth: 0 },
    // A group in its own box: a stroke on its leading edge, on the page's own background.
    fgroup: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0, padding: tokens.spacingHorizontalM, borderLeft: `${tokens.strokeWidthThick} solid ${tokens.colorNeutralStroke1}`, backgroundColor: tokens.colorNeutralBackground1, borderRadius: `0 ${tokens.borderRadiusMedium} ${tokens.borderRadiusMedium} 0` },
    fgroupHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
    checks: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: tokens.spacingHorizontalM, minWidth: 0 },
    checksNote: { flexBasis: '100%' },
    blockedBar: { maxWidth: '960px' },
    recLine: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalXXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    recLink: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    pickDrop: { width: '100%', minWidth: 0 },
    dropInvalid: {},
    // The picker (section 5.1) and a fixed value (section 5.2)
    pickWrap: { display: 'flex', flexDirection: 'column', flexGrow: 1, flexBasis: '140px', minWidth: 0 },
    pickBox: { width: '100%', minWidth: 0, maxWidth: '100%', justifyContent: 'space-between', fontWeight: tokens.fontWeightRegular, paddingLeft: tokens.spacingHorizontalMNudge, paddingRight: tokens.spacingHorizontalS },
    pickInvalid: { borderTopColor: tokens.colorPaletteRedBorder2, borderRightColor: tokens.colorPaletteRedBorder2, borderBottomColor: tokens.colorPaletteRedBorder2, borderLeftColor: tokens.colorPaletteRedBorder2, ':hover': { borderTopColor: tokens.colorPaletteRedBorder2, borderRightColor: tokens.colorPaletteRedBorder2, borderBottomColor: tokens.colorPaletteRedBorder2, borderLeftColor: tokens.colorPaletteRedBorder2 } },
    pickShown: { flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'start' },
    holder: { color: tokens.colorNeutralForeground4 },
    // A picked path on one line: when it is too long the steps on the way are cut, and the column's own name stays whole.
    pathText: { display: 'flex', minWidth: 0, color: tokens.colorNeutralForeground1 },
    pathVia: { flexShrink: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: tokens.colorNeutralForeground3 },
    pathSep: { flexShrink: 0, whiteSpace: 'pre', color: tokens.colorNeutralForeground3 },
    pathColumn: { flexShrink: 0, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: tokens.colorNeutralForeground1 },
    pickSurface: { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, width: '420px', maxWidth: 'calc(100vw - 32px)', padding: tokens.spacingHorizontalS },
    pickSearch: { width: '100%' },
    crumbs: { paddingBottom: tokens.spacingVerticalXS, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    pickList: { minHeight: '48px', maxHeight: '320px', overflowY: 'auto' },
    pickHeading: { height: 'auto', paddingTop: tokens.spacingVerticalXS, paddingBottom: tokens.spacingVerticalXS },
    pickSoft: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
    fixedField: { flexShrink: 0, minWidth: 0, maxWidth: '100%' },
    // A length sits on the line under its picker; a number, a text and a date sit beside it while there is room.
    fixedLine: { flexBasis: '100%' },
    // A spinner at the start of its cell, where the value will be.
    spinStart: { display: 'inline-flex' },
    // A picker's item uses the popup's whole width; Fluent's menu item stops at 290 pixels.
    pickItem: { maxWidth: 'none' },
    // Before an item's icon: the slot of the selected check, kept empty on the other items so their labels align.
    // Fluent's icon slot is 20 pixels wide; here it holds the check's slot and the type's icon, 16 pixels each.
    pickLead: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, width: 'auto', height: '20px' },
    pickCheck: { display: 'inline-flex', flexShrink: 0, width: '16px', height: '16px', color: tokens.colorBrandForeground1 },
    pickType: { display: 'inline-flex', flexShrink: 0, width: '16px', height: '16px' },
    pickSoftOff: { color: tokens.colorNeutralForegroundDisabled },
    // The last answer while a new one is waited for: still there, and plainly not current.
    stale: { color: tokens.colorNeutralForeground4, '& *': { color: tokens.colorNeutralForeground4 } },
    none: { display: 'none' },
    // The Fields table in a pane under 720 pixels: each row is stacked, so nothing leaves the screen. Line 1 the field
    // and its state, line 2 the picker with the Modifiers button after it, line 3 the value and its records.
    stackTable: { display: 'block', width: '100%', minWidth: 0 },
    stackBody: { display: 'block' },
    stackRow: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, alignItems: 'start', padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalM}` },
    stackCell: { display: 'block', height: 'auto', minWidth: 0, paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 },
    stackLabel: { gridColumnStart: 1, gridRowStart: 1 },
    stackState: { gridColumnStart: 2, gridRowStart: 1, textAlign: 'end' },
    stackPick: { gridColumnStart: 1, gridRowStart: 2 },
    stackMods: { gridColumnStart: 2, gridRowStart: 2 },
    // A picker with no Modifiers button beside it takes the row's whole width, so every such picker ends at one edge.
    stackPickWide: { gridColumnStart: 1, gridColumnEnd: 3, gridRowStart: 2 },
    // The head is hidden in a stacked row: the value's line says whose value it is.
    stackCaption: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    stackValueLine: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalXS },
    // A footer note that waits starts where the text notes start; Fluent's Spinner centres itself.
    spinLeft: { justifyContent: 'flex-start' },
    stackValue: { gridColumnStart: 1, gridColumnEnd: 3, gridRowStart: 3 },
    stackGroup: { display: 'block' },
    stackGroupCell: { display: 'block', paddingLeft: tokens.spacingHorizontalM, paddingRight: tokens.spacingHorizontalM },
    inputInvalid: {},
    fixedDate: { width: '220px', maxWidth: '100%' },
    fixedText: { width: '160px', minWidth: 0 },
    // The modifiers dialog (section 9), in the Dialog pattern: 720 pixels with two panes, a body of fixed height, a footer.
    dlg: { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', rowGap: 0, width: '720px', maxWidth: 'calc(100vw - 32px)', padding: 0 },
    dlgHead: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalS, padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalM}` },
    dlgTitleRow: { display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS },
    dlgTitle: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere' },
    dlgCtx: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, overflowWrap: 'anywhere' },
    dlgBody: { display: 'grid', gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 6fr)', height: 'min(440px, max(240px, calc(100vh - 160px)))', overflow: 'hidden', borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)', overflowY: 'auto' } },
    dlgLeft: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0, overflowY: 'auto', padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalM} ${tokens.spacingVerticalM} ${tokens.spacingHorizontalXXL}`, borderRight: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, '@media (max-width: 640px)': { overflowY: 'visible', borderRightStyle: 'none', borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, paddingRight: tokens.spacingHorizontalXXL } },
    dlgRight: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, minWidth: 0, overflowY: 'auto', padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`, '@media (max-width: 640px)': { overflowY: 'visible', paddingLeft: tokens.spacingHorizontalXXL } },
    dlgFoot: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS, padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalXXL}` },
    dlgNote: { flexGrow: 1, flexBasis: '200px', minWidth: 0, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    stepList: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS },
    stepRow: { boxSizing: 'border-box', display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: tokens.spacingHorizontalSNudge, rowGap: tokens.spacingVerticalXXS, alignItems: 'start', width: '100%', minWidth: 0, padding: `${tokens.spacingVerticalSNudge} ${tokens.spacingHorizontalS}`, textAlign: 'start' },
    // A step is a button: Fluent's own, laid out as the source and final rows are.
    stepPick: { maxWidth: 'none', justifyContent: 'stretch', fontWeight: tokens.fontWeightRegular, borderRadius: tokens.borderRadiusMedium, border: `${tokens.strokeWidthThin} solid ${tokens.colorTransparentStroke}` },
    stepPicked: { backgroundColor: tokens.colorBrandBackground2, borderTopColor: tokens.colorBrandStroke1, borderRightColor: tokens.colorBrandStroke1, borderBottomColor: tokens.colorBrandStroke1, borderLeftColor: tokens.colorBrandStroke1, ':hover': { backgroundColor: tokens.colorBrandBackground2Hover, borderTopColor: tokens.colorBrandStroke1, borderRightColor: tokens.colorBrandStroke1, borderBottomColor: tokens.colorBrandStroke1, borderLeftColor: tokens.colorBrandStroke1 } },
    stepSource: { borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    stepFinal: { borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    stepFinalName: { fontWeight: tokens.fontWeightSemibold },
    stepNumber: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase300, textAlign: 'center' },
    stepName: { minWidth: 0, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
    stepShown: { gridColumnStart: 2, minWidth: 0, color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, overflowWrap: 'anywhere' },
    stepMono: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase200, whiteSpace: 'pre-wrap' },
    stepDot: { color: tokens.colorNeutralForeground3 },
    stepDash: { marginLeft: tokens.spacingHorizontalXS },
    stepWrong: { display: 'inline-flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, color: tokens.colorPaletteRedForeground1, '& svg': { marginTop: tokens.spacingVerticalXXS } },
    stepNote: { paddingLeft: `calc(20px + ${tokens.spacingHorizontalS} + ${tokens.spacingHorizontalSNudge})` },
    stepReads: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS },
    readsLine: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalSNudge, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    readsGroup: { marginTop: 0, flexWrap: 'nowrap', '& > span:nth-child(2)': { minWidth: 0 } },
    readsWarn: { display: 'inline-flex', flexShrink: 0, alignSelf: 'flex-start', paddingTop: tokens.spacingVerticalXXS, color: tokens.colorStatusWarningForeground1 },
    menuWhere: { padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalS}`, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontWeight: tokens.fontWeightSemibold },
    menuReason: { padding: `0 ${tokens.spacingHorizontalS} ${tokens.spacingVerticalXS}`, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    setPane: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0 },
    setHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS },
    setTitle: { fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere' },
    setActs: { display: 'inline-flex', flexShrink: 0, columnGap: tokens.spacingHorizontalXXS },
    setField: { display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0 },
    setLabel: { paddingBottom: tokens.spacingVerticalXXS },
    // The picker's box takes the row's width here; in a column its basis would be a height.
    setPick: { display: 'flex', minWidth: 0 },
    setUnit: { width: '128px', flexShrink: 0 },
    setInput: { width: '100%', minWidth: 0 },
    setDrop: { width: '100%', minWidth: 0 },
    setRow: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, minWidth: 0 },
    matchList: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0 },
    matchRow: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 32px', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, alignItems: 'start' },
    matchMeans: { gridColumnStart: 1, display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: tokens.spacingHorizontalS, alignItems: 'baseline' },
    matchOther: { display: 'flex', alignItems: 'center', minHeight: '32px' },
    matchActs: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS },
    explainer: { display: 'block', maxWidth: '320px', whiteSpace: 'normal', overflowWrap: 'break-word' },
    // Review (section 11): the status line, the tiles, what changes, the lists, All records and the record dialog.
    reviewStatus: { fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold, minWidth: 0 },
    reviewLink: { fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold },
    tiles: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 200px))', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalM },
    tile: { boxSizing: 'border-box', display: 'flex', minWidth: 0, padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`, border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground1 },
    tileButton: { height: 'auto', justifyContent: 'flex-start', textAlign: 'start', fontWeight: tokens.fontWeightRegular },
    tileInner: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
    tileLabel: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, overflowWrap: 'anywhere' },
    tileValue: { color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500 },
    tileOf: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
    changes: { display: 'flex', flexDirection: 'column', maxWidth: '960px' },
    change: { display: 'grid', gridTemplateColumns: 'minmax(140px, 220px) minmax(0, 1fr)', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalXXS, padding: `${tokens.spacingVerticalSNudge} 0`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, ':last-child': { borderBottomStyle: 'none' } },
    // The control 640 pixels wide or less: a change's label goes above its two sides, and a cause's records move left.
    changeStacked: { gridTemplateColumns: 'minmax(0, 1fr)' },
    changeSides: { display: 'flex', flexDirection: 'column', minWidth: 0, overflowWrap: 'anywhere' },
    naHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXS, maxWidth: '960px' },
    naList: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', maxWidth: '960px', border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium },
    naItem: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalXS, padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, ':last-child': { borderBottomStyle: 'none' } },
    naLine: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, minWidth: 0, '& > span:first-child': { display: 'inline-flex', flexShrink: 0, paddingTop: tokens.spacingVerticalXXS } },
    naToggle: { justifyContent: 'flex-start', minWidth: 0, maxWidth: '100%', padding: 0, fontWeight: tokens.fontWeightRegular, textAlign: 'start' },
    naToggleText: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, color: tokens.colorNeutralForeground1 },
    causeList: { listStyleType: 'none', alignSelf: 'stretch', margin: `${tokens.spacingVerticalXS} 0`, padding: `0 0 0 calc(${tokens.spacingHorizontalXXXL} + ${tokens.spacingHorizontalL})`, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM },
    causeListTight: { padding: `0 0 0 ${tokens.spacingHorizontalXXL}` },
    causeRecs: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalXS, marginTop: tokens.spacingVerticalXXS },
    strong: { fontWeight: tokens.fontWeightSemibold },
    subtitle: { margin: 0, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300, fontWeight: tokens.fontWeightSemibold },
    subtitleNote: { fontWeight: tokens.fontWeightRegular },
    allBar: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalXL, rowGap: tokens.spacingVerticalS },
    searchBox: { width: '260px', maxWidth: '100%' },
    statusPick: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
    statusDrop: { width: '180px', minWidth: 'unset' },
    // The cause a list was opened on: a small button whose mark removes it; its text is cut when it is long, and its title holds the whole.
    chip: { maxWidth: '100%', minWidth: 0, fontWeight: tokens.fontWeightRegular, backgroundColor: tokens.colorNeutralBackground3 },
    chipText: { display: 'inline-block', maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' },
    listWrap: { position: 'relative', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, maxWidth: '960px', minWidth: 0 },
    // In a mode that plans the lists carry the fields' columns, so they take the page's width, as the prototype's tables do.
    listWide: { maxWidth: '100%' },
    recStatus: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalXXS },
    // All records (setup-pages.md section 11): every column is kept at every width. The table is as wide as its columns
    // need, so its wrapper scrolls sideways and no cell is cut; the name column stays in view.
    allTable: { tableLayout: 'auto' },
    allHead: { whiteSpace: 'nowrap' },
    allName: { position: 'sticky', left: 0, zIndex: 1, minWidth: '128px', maxWidth: '240px', backgroundColor: tokens.colorNeutralBackground1, overflowWrap: 'anywhere' },
    allStatus: { minWidth: '152px' },
    // A status badge keeps one line. At narrow widths it sits under the name.
    allBadge: { flexShrink: 0, whiteSpace: 'nowrap' },
    allNameStatus: { display: 'flex', marginTop: tokens.spacingVerticalXXS },
    // Counts by meaning: each one unbroken, all on one line. The table scrolls sideways before a count wraps: a column
    // that may wrap is squeezed to its narrowest by the table's layout, also where the counts would fit.
    allCounts: { display: 'flex', flexWrap: 'nowrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalM },
    // A start and an end: each moment keeps one line, and the cell breaks between them when it must.
    allWhen: { display: 'inline-block', minWidth: '136px' },
    allProblem: { minWidth: '120px' },
    moreRow: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
    // What waits is veiled, with a spinner that says what runs; the frame under it stays put.
    veil: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 5, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.colorNeutralBackgroundAlpha2, borderRadius: tokens.borderRadiusMedium },
    bodyWrap: { position: 'relative', minWidth: 0 },
    bodyVeil: { alignItems: 'flex-start', paddingTop: `calc(${tokens.spacingVerticalXXL} * 3)`, borderRadius: 0 },
    // The record dialog, in the Dialog pattern: one column of 560 pixels, a body of fixed height.
    // The body scrolls as a whole: no part of it is squeezed to make room for another (a table would lose its rows).
    recDlg: { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', rowGap: 0, width: '560px', maxWidth: 'calc(100vw - 32px)', padding: 0 },
    recBody: { position: 'relative', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, height: 'min(440px, max(240px, calc(100vh - 160px)))', overflowY: 'auto', '& > *': { flexShrink: 0 }, padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalXXL}`, borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    explainerSurface: { border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}` },
    // Availability (section 7.3): usual hours in a box, source cards (one open at a time), and the preview's five days.
    avSection: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXL, maxWidth: '960px', minWidth: 0 },
    avBlock: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0 },
    avTitleRow: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXXS },
    avBox: { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, minWidth: 0, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground2 },
    // The days start beside their label (the prototype's .days-row) and wrap inside their own group.
    avDaysRow: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalM },
    avDaysLabel: { flexShrink: 0, paddingTop: tokens.spacingVerticalSNudge },
    // Seven days in one line at 520 pixels: the boxes sit 4 pixels apart, with no padding of their own on the outer sides.
    avDays: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, minWidth: 0, '& .fui-Checkbox__indicator': { marginLeft: 0, marginRight: tokens.spacingHorizontalXS }, '& .fui-Checkbox__label': { paddingLeft: 0, paddingRight: 0 } },
    // No day picked: each box's mark has the red border, as a required control not set has.
    avDaysWrong: { '& .fui-Checkbox__indicator': { borderTopColor: tokens.colorPaletteRedBorder2, borderRightColor: tokens.colorPaletteRedBorder2, borderBottomColor: tokens.colorPaletteRedBorder2, borderLeftColor: tokens.colorPaletteRedBorder2 } },
    avHours: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalM },
    avTime: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS },
    avTimeBox: { width: '112px', minWidth: 'unset' },
    avTimeInput: { width: '100%', minWidth: 0 },
    avBreakSwitch: { marginLeft: 0 },
    // The fields of the choice side by side, each its label over its box; Flexible's four wrap onto a second line where
    // the section is narrow. At 520 pixels or less the switch of the break takes its own line above them, at the left edge as the other switch is.
    avBreakPair: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalS },
    avBreakOwnLine: { flexBasis: '100%' },
    // The break's own settings under its switch: the choice Fixed or Flexible, the fields of the choice, then what is wrong or what the choice means for the plan.
    avBreakSet: { flexBasis: '100%', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0 },
    avBreakKind: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
    // The two radio buttons start where the fields under them do: no padding of their own on the outer side.
    avBreakRadios: { marginLeft: `calc(${tokens.spacingHorizontalS} * -1)` },
    avBreakUnit: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    // A fixed break's worked-out end beside its start and length: on the boxes' line, as quiet text, never a control.
    avBreakEnds: { display: 'flex', alignItems: 'center', minHeight: '32px', whiteSpace: 'nowrap', color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
    avBreakSays: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
    // A day's floating break in the preview: a line of its own under the day's result.
    avDayBreak: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, '& svg': { marginTop: tokens.spacingVerticalXXS } },
    // An open source sits on the page's own background inside a stroke, so the filter's box inside it still reads as a box.
    avOpen: { rowGap: tokens.spacingVerticalL, padding: tokens.spacingHorizontalL, backgroundColor: tokens.colorNeutralBackground1, border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, outlineStyle: 'none' },
    avOpenHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS },
    avCard: { boxSizing: 'border-box', display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) auto', columnGap: tokens.spacingHorizontalS, alignItems: 'center', padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground2 },
    avCardMark: { display: 'inline-flex' },
    // A card with no state to show says Not checked in words where its mark would be: the first column takes the words.
    avCardUnchecked: { gridTemplateColumns: 'auto minmax(0, 1fr) auto' },
    avCardWords: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, whiteSpace: 'nowrap' },
    avCardLine: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
    avCardActs: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, flexShrink: 0 },
    avField: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
    avTablePick: { display: 'flex', maxWidth: '420px' },
    // Starts and Ends side by side while each has 300 pixels, else one under the other: by the card's own width.
    avTwo: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', columnGap: tokens.spacingHorizontalXXL, rowGap: tokens.spacingVerticalL, alignItems: 'start' },
    avMods: { flexShrink: 0, minWidth: 'unset', fontWeight: tokens.fontWeightRegular },
    avMatches: { maxWidth: '560px', marginTop: tokens.spacingVerticalXS },
    avMatchRow: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr) 32px', columnGap: tokens.spacingHorizontalS, alignItems: 'start' },
    avMeansWord: { paddingTop: tokens.spacingVerticalSNudge },
    // What a value reads for the sample: the name, then the value or its problem, on one line while there is room.
    avSeen: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: tokens.spacingHorizontalXS },
    avResult: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalSNudge, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, '& svg': { marginTop: tokens.spacingVerticalXXS } },
    // The list is as wide as the pane, so the veil over it has no edge inside the pane.
    avStripWrap: { position: 'relative', width: '100%', minWidth: 0 },
    // The days with their notes under one veil (Availability's preview): the notes keep the block's gap.
    avVeiled: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS },
    // Over the preview the veil paints nothing: the list under it is dimmed, alike in light and dark.
    avVeil: { backgroundColor: 'transparent' },
    // The spinner and its label on their own surface, so they read over the veiled list.
    veilNote: { padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground1, boxShadow: tokens.shadow4 },
    // A note under the preview with its warning mark.
    avNote: { display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, '& svg': { marginTop: tokens.spacingVerticalXXS } },
    // The rail's Availability summary: the hours and the table count as parts of a line that wraps between them, never on a separator.
    railParts: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, minWidth: 0, '& > *': { minWidth: 0, overflowWrap: 'anywhere' } },
    avStrip: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS },
    avDay: { display: 'grid', gridTemplateColumns: '104px minmax(0, 1fr)', columnGap: tokens.spacingHorizontalM, alignItems: 'baseline' },
    avDayDate: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    avWhy: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    // Skills (sections 7.4 and 8.4): the parts of a skill as rows of one grid (the prototype's .sgrid.sk): the part's
    // number, its picker, Modifiers, the value read for the sample, and the row's actions.
    skParts: { rowGap: tokens.spacingVerticalS },
    skRow: { display: 'grid', gridTemplateColumns: '28px minmax(0, 5fr) minmax(96px, auto) minmax(0, 4fr) 96px', columnGap: tokens.spacingHorizontalM, alignItems: 'start' },
    skHead: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    skNum: { paddingTop: tokens.spacingVerticalSNudge, color: tokens.colorNeutralForeground2 },
    skPick: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
    skValue: { paddingTop: tokens.spacingVerticalSNudge, minWidth: 0, overflowWrap: 'anywhere' },
    skSeen: { display: 'inline-flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalS },
    skActs: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', columnGap: tokens.spacingHorizontalXXS },
    // A part in a narrow section: its name with the actions, then the picker with Modifiers beside it, then the value.
    skStack: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, minWidth: 0, paddingBottom: tokens.spacingVerticalS, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    skStackHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS, minHeight: '24px', '& > span:first-child': { paddingTop: 0 } },
    skStackPick: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, minWidth: 0, '& > div:first-child': { flexGrow: 1, minWidth: 0 } },
    skStackValue: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalXS, minWidth: 0, overflowWrap: 'anywhere' },
    // The preview: the sample's skills as a small table, under the sample picker.
    skPreview: { maxWidth: '720px' },
    skPreviewBody: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0 },
    skTable: { tableLayout: 'auto' },
    // Preferences (section 8.3): the lookup's picker is at most 560 px wide (the prototype's); the preview is a list of one
    // line for each meaning (the prototype's .pv-list): the meaning's word, then the names, which wrap between their groups.
    prPick: { display: 'flex', maxWidth: '560px' },
    // A territory value: its picker, and the Modifiers button beside it when the column gives text; the button goes under the picker where they do not fit.
    trPick: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, maxWidth: '680px', minWidth: 0 },
    trPickBox: { display: 'flex', flexGrow: 1, flexBasis: '240px', maxWidth: '560px', minWidth: 0 },
    // One option of a meaning or of a choice: the radio with its word and the option's own info button right after it, then
    // its one-line description under the word, which picks the option as the word does.
    trOption: { display: 'flex', flexDirection: 'column', minWidth: 0 },
    trOptionHead: { display: 'flex', alignItems: 'center', minWidth: 0 },
    trOptionInfo: { display: 'inline-flex', flexShrink: 0, marginLeft: `calc(${tokens.spacingHorizontalS} * -1)` },
    trOptionSub: { paddingLeft: `calc(${tokens.spacingHorizontalXXXL} + ${tokens.spacingHorizontalXS})`, marginTop: `calc(${tokens.spacingVerticalSNudge} * -1)`, paddingBottom: tokens.spacingVerticalXS, cursor: 'pointer', overflowWrap: 'anywhere' },
    // The work item's territory and its choice: two settings with room between them, as in an open card.
    trFields: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalL, minWidth: 0 },
    prList: { display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXS, alignItems: 'baseline', margin: 0, padding: 0, listStyleType: 'none' },
    prLine: { display: 'contents' },
    prNames: { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, minWidth: 0, overflowWrap: 'anywhere' },
});
export type Styles = ReturnType<typeof useStyles>;
/**
 * The styles for the control's own width (layoutAt): the control sizes to the place a form gives it, and several can
 * share a page, so its layout never reads the window's width. A dialog on the page's body may: it is laid out in the window.
 */
export function stylesAt(styles: Styles, layout: { stacked: boolean; tight: boolean }): Styles {
    if (!layout.stacked && !layout.tight) return styles;
    return Object.assign({}, styles, {
        split: mergeClasses(styles.split, layout.stacked && styles.splitStacked),
        pane: mergeClasses(styles.pane, layout.stacked && styles.paneStacked),
        change: mergeClasses(styles.change, layout.tight && styles.changeStacked),
        causeList: mergeClasses(styles.causeList, layout.tight && styles.causeListTight),
        footer: mergeClasses(styles.footer, layout.tight && styles.footerTight),
    });
}

// ------------------------------------------------------------ the four actions
/** The host's call of one unbound Custom API (host.ts, SetupHost.executeAction). */
export type Actions = { executeAction: (request: { name: string; parameters: Record<string, unknown> }) => Promise<ActionResult> };
export type Answer = { ok: true; value: Record<string, unknown> } | { ok: false; result: ActionResult | null };
export const DESCRIBE = 'chr_AdapterDescribe';
export const SAVE_DRAFT = 'chr_AdapterSaveDraft';
export const CHECK_DRAFT = 'chr_AdapterCheckDraft';
export const ACTIVATE = 'chr_AdapterActivate';

/** How long a read waits for its answer. Describe answers from metadata in a few seconds on a real environment; the checks and Activate are bounded by the server's own limits and continuations. */
export const ASK_TIMEOUT_MS: Record<string, number> = { [DESCRIBE]: 30_000 };

/** An answer the page cannot read. */
export const UNREADABLE: ActionResult = { ok: false, error: { code: 'unreadable_answer' } };

/**
 * One call of a setup action for a scheduler: the request as JSON in, the result as JSON out, through the host the
 * page holds then. Every failure is answered as it came; the caller shows it.
 */
export async function ask(current: () => Actions, name: string, calendarId: string, request: unknown): Promise<Answer> {
    return answerOf(await callAction(current, name, calendarId, request));
}
/** The call itself, as the host answered it or as it failed, within the read's timeout. */
async function callAction(current: () => Actions, name: string, calendarId: string, request: unknown): Promise<ActionResult> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        const call = current().executeAction({ name: name, parameters: { CalendarId: calendarId, RequestJson: JSON.stringify(request) } });
        // A read ends at its timeout with a visible failure and Try again (AGENTS.md section 0.2); its late answer is dropped.
        const limit = ASK_TIMEOUT_MS[name];
        return limit
            ? await Promise.race([call, new Promise<ActionResult>((resolve) => (timer = setTimeout(() => resolve({ ok: false, error: { code: 'timeout', message: name + ' gave no answer within ' + limit + ' ms.' } }), limit)))])
            : await call;
    } catch (e) {
        return { ok: false, error: { code: 'network', message: e instanceof Error ? e.message : String(e) } };
    } finally {
        if (timer !== undefined) clearTimeout(timer);
    }
}
/** A call's result as the page reads it: each reader gets its own copy of the answer. */
function answerOf(result: ActionResult): Answer {
    if (!result.ok) return { ok: false, result: result };
    try {
        const value = JSON.parse(String((result.outputs || {}).ResultJson)) as Record<string, unknown>;
        if (!value || typeof value !== 'object') throw new Error('ResultJson');
        return { ok: true, value: value };
    } catch (e) {
        // An answer the page cannot read is a failed call, never an empty result.
        return { ok: false, result: { ok: false, error: { code: 'unreadable_answer' } } };
    }
}

// ------------------------------------------------------------ the pickers' reads, kept for the session
/**
 * What the session keeps for one scheduler (describeCache.ts; Docs/operations/briefs/picker-warm-cache.md): the
 * pickers' reads by their request, how often they were dropped (`epoch`, which every holder of a level watches), and
 * the tables the background reads were started for. It lives as long as the page: closing and opening the settings
 * reads nothing again. Nothing is kept on the server (AGENTS.md section 6.2).
 */
type Session = { kept: KeptReads<ActionResult>; epoch: number; warmed: Record<string, boolean> };
const SESSIONS: Record<string, Session> = {};
function sessionOf(calendarId: string): Session {
    if (!SESSIONS[calendarId]) SESSIONS[calendarId] = { kept: keptReads<ActionResult>((result) => answerOf(result).ok), epoch: 0, warmed: {} };
    return SESSIONS[calendarId];
}
/**
 * One of chr_AdapterDescribe's reads. A picker's read (a list of tables, a table's level, a page of its related
 * tables, a search) is asked once in the session: a second ask gets the answer held, and an ask while the first is on
 * its way shares that request. A read that failed, or whose answer cannot be read, is not kept and shows as it did.
 * Any other part is asked each time.
 */
export function readDescribed(current: () => Actions, calendarId: string, request: unknown): Promise<Answer> {
    if (!isKept(request)) return ask(current, DESCRIBE, calendarId, request);
    return sessionOf(calendarId).kept.once(requestKey(request), () => callAction(current, DESCRIBE, calendarId, request)).then(answerOf);
}
/** How often the session's reads were dropped: a holder of a level reads it again when this changes. */
export function describedEpoch(calendarId: string): number {
    return sessionOf(calendarId).epoch;
}
/** Refresh: drops every read the session keeps, so the next ask reads again. */
export function dropDescribed(calendarId: string): void {
    const session = sessionOf(calendarId);
    session.kept.drop();
    session.epoch++;
}
/** Resolves once the tab shows: at once when it does already. */
function whenShown(): Promise<void> {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') return Promise.resolve();
    return new Promise((resolve) => {
        const on = (): void => {
            if (document.visibilityState === 'hidden') return;
            document.removeEventListener('visibilitychange', on);
            resolve();
        };
        document.addEventListener('visibilitychange', on);
    });
}
/**
 * Starts the background reads for a scheduler's tables (describeCache.ts, warmReads), once in the session for each
 * pair of tables: nothing waits for them, and a picker opened before one lands shares its request. A read that fails
 * is logged and not kept; the picker that needs it reads it again and shows the failure.
 */
export function warmDescribed(current: () => Actions, calendarId: string, tables: WarmTables): void {
    if (!calendarId) return;
    const session = sessionOf(calendarId);
    const key = tables.resource + '|' + tables.work;
    if (session.warmed[key]) return;
    session.warmed[key] = true;
    const read = (request: Record<string, unknown>): Promise<Record<string, unknown> | null> =>
        readDescribed(current, calendarId, request).then((answer) => {
            if (!answer.ok) console.warn('[Chrona] Setup: a background read of ' + String(request.part) + ' failed: ' + ((answer.result && answer.result.error && answer.result.error.code) || 'unknown'));
            return answer.ok ? answer.value : null;
        });
    void warmReads(read, tables, whenShown).catch((cause: unknown) => console.warn('[Chrona] Setup: the background reads stopped.', cause));
}
/** A failed call's code goes to the console; its sentence goes to the screen. */
export function logFailure(action: string, failure: Failure): void {
    console.warn('[Chrona] Setup: ' + action + ' failed: ' + failure.code);
}

// ------------------------------------------------------------ shared pieces
/** A step's state in its tab: a ring with the step's number while it is to set or not checked, else the state's mark. The tab says the state in words. */
export function StateMark(props: { kind: StateKind; number: number; styles: Styles }) {
    const s = props.styles;
    if (props.kind === 'done') return <span className={s.good} aria-hidden="true"><CheckmarkCircle20Filled /></span>;
    if (props.kind === 'fix') return <span className={s.bad} aria-hidden="true"><ErrorCircle20Filled /></span>;
    if (props.kind === 'attention') return <span className={s.warn} aria-hidden="true"><Warning20Filled /></span>;
    return <span className={s.ring} aria-hidden="true">{props.number}</span>;
}
/** When the pointer last went down on the page (its root notes it, also for its dialogs, which are in its React tree). */
export let pointerDownAt = 0;
export function notePointerDown(): void {
    pointerDownAt = Date.now();
}
/**
 * Runs what a box does when it loses the focus (a refused key's sentence goes) once the pointer that took the focus is
 * released: a sentence that went at the press would move the button under the pointer, and the click would be lost.
 * When the keyboard took the focus it runs at once.
 */
export function afterRelease(run: () => void): void {
    if (Date.now() - pointerDownAt > 100) {
        run();
        return;
    }
    const done = (): void => {
        document.removeEventListener('pointerup', done, true);
        document.removeEventListener('pointercancel', done, true);
        // After the click that the release makes.
        setTimeout(run, 0);
    };
    document.addEventListener('pointerup', done, true);
    document.addEventListener('pointercancel', done, true);
}
/**
 * Required messages after a touch (setupLogic, RevealState). The page holds the state and gives it here: `quiet` says
 * whether a missing field keeps its message and error state back, `touch` that a field was touched. Outside a page
 * nothing is quiet.
 */
export interface Reveal {
    quiet: (key: string) => boolean;
    touch: (key: string) => void;
}
const LOUD: Reveal = { quiet: () => false, touch: () => undefined };
export const RevealContext = React.createContext<Reveal>(LOUD);
export const useReveal = (): Reveal => React.useContext(RevealContext);
/**
 * The two handlers of the element that holds a page's fields. A field is the element that carries `attribute` with
 * its key. It is touched when the focus leaves it, and when its box is emptied. A button that has its list, dialog or
 * note open keeps the field: the control says so itself when that closes (`touch`).
 */
export function revealHandlers(touch: (key: string) => void, attribute = 'data-reveal'): { onBlur: (event: React.FocusEvent) => void; onChange: (event: React.FormEvent) => void } {
    const fieldOf = (node: EventTarget | null): Element | null => (node instanceof Element ? node.closest('[' + attribute + ']') : null);
    return {
        onBlur: (event) => {
            const from = event.target as Element;
            const field = fieldOf(from);
            if (!field) return;
            if (from.tagName === 'BUTTON' && from.getAttribute('aria-expanded') === 'true') return;
            const to = event.relatedTarget;
            if (to instanceof Node && field.contains(to)) return;
            touch(field.getAttribute(attribute) || '');
        },
        onChange: (event) => {
            const box = event.target;
            if (!(box instanceof HTMLInputElement) || box.type === 'radio' || box.type === 'checkbox' || box.value !== '') return;
            const field = fieldOf(box);
            if (field) touch(field.getAttribute(attribute) || '');
        },
    };
}
/** One sentence under a picker: what to pick or fix (red, with the error mark), or a warning (an orange mark and grey text). */
export function Under(props: { tone: 'bad' | 'warning'; text: string; marker: string; styles: Styles }) {
    const s = props.styles;
    return (
        <div className={mergeClasses(s.under, s.underLine, props.tone === 'bad' ? s.underBad : s.underSoft)} role={props.tone === 'bad' ? 'alert' : 'status'} data-under={props.marker}>
            <span className={props.tone === 'bad' ? s.bad : s.warn}>{props.tone === 'bad' ? <ErrorCircle12Filled /> : <Warning12Filled />}</span>
            <span>{props.text}</span>
        </div>
    );
}

/**
 * Records by name under a value: up to three, then "and n more" (namesLine), each name kept on one line. With `onMore`
 * the count is a link that opens Review's All records on the cause. With `onShow` each name is a link that makes that
 * record the sample; the record that is the sample already (`shown`) stays plain text.
 */
export function RecordNames(props: { records: RecordRef[]; count: number; onMore?: () => void; moreLabel?: string; onShow?: (record: RecordRef) => void; shown?: string; styles: Styles }) {
    const onShow = props.onShow;
    const shown = props.records.slice(0, 3);
    const all = shown.length >= props.count;
    return (
        <span data-names={namesLine(props.records, props.count, L)}>
            {shown.map((record, index) => [index === 0 ? '' : all && index === shown.length - 1 ? ' ' + L.and + ' ' : ', ', onShow && record.id !== props.shown ? <Link key={record.id} as="button" className={mergeClasses(props.styles.recLink, props.styles.noWrap)} onClick={() => onShow(record)} aria-label={fill(L.showName, { name: record.name || L.noName })} data-action="show-record" data-show-record={record.id}>{record.name || L.noName}</Link> : <span key={record.id} className={props.styles.noWrap}>{record.name || L.noName}</span>])}
            {all ? '' : props.onMore ? [' ', <Link key="more" as="button" className={mergeClasses(props.styles.recLink, props.styles.noWrap)} onClick={props.onMore} aria-label={props.moreLabel} data-action="and-more">{fill(L.andMore, { count: String(props.count - shown.length) })}</Link>] : ' ' + fill(L.andMore, { count: String(props.count - shown.length) })}
        </span>
    );
}

/** A read that waits. */
export function ReadWait(props: { text: string; styles: Styles }) {
    return (
        <div className={props.styles.wait} role="status" aria-busy="true" data-read="waiting">
            <Spinner size="tiny" label={props.text} labelPosition="after" />
        </div>
    );
}
/** A read that failed: the error mark, one sentence that says what failed, then Try again. Never an empty or older state. */
export function ReadFail(props: { text: string; onAgain: () => void; styles: Styles }) {
    const s = props.styles;
    return (
        <div className={s.fail} role="alert" data-read="failed">
            <span className={s.failIcon}><ErrorCircle16Filled /></span>
            <span>
                {props.text}
                <Button className={s.failAgain} size="small" onClick={props.onAgain} data-action="try-again">{L.tryAgain}</Button>
            </span>
        </div>
    );
}
// Every list opens directly below its box, as wide as it, and scrolls inside 320 pixels (Docs/shared/workforce-pages.md, Build rules).
export const BELOW = { position: 'below' as const, align: 'start' as const, matchTargetSize: 'width' as const, autoSize: false, fallbackPositions: ['above' as const] };
export const LIST = { style: { maxHeight: '320px', overflowY: 'auto' as const } };

/**
 * The focus goes into an info text as it opens, as Fluent's InfoButton moves it, and the page stays where it is: Fluent's
 * popover focuses its surface with no `preventScroll`, so a browser scrolls the form's scrolling area to bring the
 * surface into view (Matt 2026-11-24: "clicking tooltip scrolls the form"). Every info button turns that focus off
 * (`unstable_disableAutoFocus`) and gives its surface this ref instead.
 */
export function focusQuietly(node: HTMLElement | null): void {
    if (node) node.focus({ preventScroll: true });
}

/**
 * A setting's label with its info button (AGENTS.md section 12): the popover says what the setting does. It is drawn
 * inline, beside its button, so it needs no mount node. `label` is the Field's own label (its id, the control it names,
 * its required mark), so the Field keeps one label.
 */
export function Explain(props: { text: string; marker: string; children: string; label?: LabelProps; required?: boolean; heading?: boolean; large?: boolean; styles: Styles }) {
    const s = props.styles;
    return (
        <InfoLabel
            {...(props.label || {})}
            // A long label wraps inside its own box, and the info button stays beside it, never on a line of its own.
            className={mergeClasses(s.explainRoot, props.label ? props.label.className : undefined)}
            weight={props.heading ? 'semibold' : undefined}
            size={props.large ? 'large' : undefined}
            required={props.required || (props.label ? props.label.required : undefined)}
            info={{ className: s.explainerSurface, children: <span className={s.explainer}>{props.text}</span>, ref: focusQuietly }}
            infoButton={{ 'aria-label': fill(L.moreInfo, { label: props.children }), popover: { inline: true, unstable_disableAutoFocus: true }, 'data-info': props.marker } as never}
        >
            {props.children}
        </InfoLabel>
    );
}
/** A Field's label with its info button. */
export const explained = (text: string, info: string, marker: string, styles: Styles) => ({
    children: (_: unknown, label: LabelProps) => (
        <Explain text={info} marker={marker} label={label} styles={styles}>
            {text}
        </Explain>
    ),
});
// The info button, built from Popover and the info icon: Fluent's InfoButton is not in the Fluent version a control's
// manifest may declare (9.46.2), so the control would depend on which version an environment loads. Its styles, slots
// and focus handling are InfoButton's own (@fluentui/react-infolabel, InfoButton at its medium size), from the tokens.
const InfoIcon = bundleIcon(Info16Filled, Info16Regular);
const useInfoStyles = makeStyles({
    button: {
        alignItems: 'center',
        boxSizing: 'border-box',
        display: 'inline-flex',
        justifyContent: 'center',
        textDecorationLine: 'none',
        verticalAlign: 'middle',
        position: 'relative',
        backgroundColor: tokens.colorTransparentBackground,
        color: tokens.colorNeutralForeground2,
        ...shorthands.borderStyle('none'),
        borderRadius: tokens.borderRadiusMedium,
        margin: '0',
        padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalXS}`,
        [`& .${iconFilledClassName}`]: { display: 'none' },
        [`& .${iconRegularClassName}`]: { display: 'inline-flex' },
        ':hover': {
            backgroundColor: tokens.colorTransparentBackgroundHover,
            color: tokens.colorNeutralForeground2BrandHover,
            cursor: 'pointer',
            [`& .${iconFilledClassName}`]: { display: 'inline-flex' },
            [`& .${iconRegularClassName}`]: { display: 'none' },
        },
        ':hover:active': { backgroundColor: tokens.colorTransparentBackgroundPressed, color: tokens.colorNeutralForeground2BrandPressed },
    },
    open: {
        backgroundColor: tokens.colorTransparentBackgroundSelected,
        color: tokens.colorNeutralForeground2BrandSelected,
        [`& .${iconFilledClassName}`]: { display: 'inline-flex' },
        [`& .${iconRegularClassName}`]: { display: 'none' },
        '@media (forced-colors: active)': { backgroundColor: 'Highlight', color: 'Canvas' },
    },
    highContrast: {
        '@media (forced-colors: active)': {
            color: 'CanvasText',
            ':hover,:hover:active': { forcedColorAdjust: 'none', backgroundColor: 'Highlight', color: 'Canvas' },
        },
    },
    focus: createFocusOutlineStyle(),
    surface: { maxWidth: '264px' },
    text: typographyStyles.caption1,
});
/** An info button beside something that is not a label: a line of text, a switch. */
export function Info(props: { label: string; text: string; marker: string; styles: Styles }) {
    const s = props.styles;
    const look = useInfoStyles();
    const [open, setOpen] = useState(false);
    const button = useRef<HTMLButtonElement | null>(null);
    const surface = useRef<HTMLDivElement | null>(null);
    // The surface takes the focus as it opens, without scrolling the page (focusQuietly).
    const setSurface = useRef((node: HTMLDivElement | null): void => {
        surface.current = node;
        focusQuietly(node);
    }).current;
    // The popover closes when the focus leaves the button and the popover.
    const onBlur = (event: React.FocusEvent<HTMLElement>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && button.current !== next && !(surface.current && surface.current.contains(next))) setOpen(false);
    };
    return (
        <Popover inline unstable_disableAutoFocus positioning="above-start" size="small" withArrow open={open} onOpenChange={(_, data) => setOpen(data.open)}>
            <PopoverTrigger>
                <button type="button" ref={button} className={mergeClasses(look.button, look.highContrast, look.focus, open && look.open)} aria-label={fill(L.moreInfo, { label: props.label })} data-info={props.marker} onBlur={onBlur}>
                    <InfoIcon />
                </button>
            </PopoverTrigger>
            <PopoverSurface ref={setSurface} role="note" tabIndex={-1} className={mergeClasses(look.surface, look.text, s.explainerSurface)} onBlurCapture={onBlur}>
                <span className={s.explainer}>{props.text}</span>
            </PopoverSurface>
        </Popover>
    );
}

// ------------------------------------------------------------ a search box that can be cleared
const useSearchStyles = makeStyles({
    // The mark that clears a search box: small and quiet, shown only while the box holds typed text (Fluent's SearchBox dismiss).
    clear: { minWidth: 'unset' },
    mark: { color: tokens.colorNeutralForeground3 },
    combo: { position: 'relative', display: 'inline-flex', minWidth: 0 },
    comboBox: { width: '100%', minWidth: 0 },
    // In a list's box the mark stands where the chevron is, which gives way to it while text is typed.
    comboClear: { position: 'absolute', top: '50%', right: tokens.spacingHorizontalXS, transform: 'translateY(-50%)', minWidth: 'unset' },
});
type SearchInputProps = Omit<InputProps, 'value' | 'onChange' | 'contentBefore' | 'contentAfter'> & { value: string; onValue: (value: string) => void; clearLabel: string };
/**
 * A search box (Matt 2026-11-24: "all the search boxes need a clear function"): an Input with the search mark and, while
 * it holds text, a button at its end that empties it and keeps the focus in the box. Escape in a box that holds text
 * empties it first; in an empty box it goes on to what holds the box (a popup closes). Drawn as Fluent's SearchBox is,
 * which is not in the Fluent version the control's manifest declares.
 */
export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(props, ref) {
    const { value, onValue, clearLabel, onKeyDown, ...rest } = props;
    const look = useSearchStyles();
    const box = useRef<HTMLInputElement | null>(null);
    const setBox = useRef((node: HTMLInputElement | null): void => {
        box.current = node;
    }).current;
    useEffect(() => {
        if (typeof ref === 'function') ref(box.current);
        else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = box.current;
    });
    const clear = (): void => {
        onValue('');
        if (box.current) box.current.focus();
    };
    return (
        <Input
            autoComplete="off"
            {...rest}
            ref={setBox}
            value={value}
            contentBefore={<Search16Regular />}
            // The press keeps the focus in the box, so a popup the box is in stays open.
            contentAfter={value ? <Button className={look.clear} appearance="subtle" size="small" icon={{ className: look.mark, children: <Dismiss12Regular /> }} aria-label={clearLabel} onMouseDown={(event) => event.preventDefault()} onClick={clear} data-action="clear-search" /> : undefined}
            onChange={(event, data) => onValue(data.value)}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && value) {
                    event.preventDefault();
                    event.stopPropagation();
                    onValue('');
                    return;
                }
                if (onKeyDown) onKeyDown(event);
            }}
        />
    );
});
/**
 * A list's box that filters as it is typed in (Fluent's Combobox), with the same clear button: while the box holds typed
 * text (`query`), the button stands where the chevron is. It empties the typed text (`onClear`), the whole list shows
 * again, and the focus stays in the box with the list open. Escape clears the typed text first, then closes the list.
 * The button is not a tab stop: the focus leaving the box closes the list, and the typed text goes with it.
 */
export function SearchCombobox(props: ComboboxProps & { query: string | null; onClear: () => void; clearLabel: string }) {
    const { query, onClear, clearLabel, className, ...rest } = props;
    const look = useSearchStyles();
    const wrap = useRef<HTMLSpanElement | null>(null);
    // The button is drawn inside the box's own root, where Fluent's SearchBox has it: a click on it is a click in the box,
    // so the list stays open.
    const [root, setRoot] = useState<HTMLElement | null>(null);
    useEffect(() => {
        setRoot(wrap.current ? (wrap.current.querySelector('.fui-Combobox') as HTMLElement | null) : null);
    }, []);
    const typed = !!query;
    return (
        <span
            ref={wrap}
            className={mergeClasses(look.combo, className)}
            onKeyDownCapture={(event) => {
                if (event.key !== 'Escape' || !typed) return;
                event.preventDefault();
                event.stopPropagation();
                onClear();
            }}
        >
            <Combobox {...rest} className={look.comboBox} expandIcon={typed ? null : undefined} />
            {typed && root ? (
                <Portal mountNode={root}>
                <Button
                    className={look.comboClear}
                    appearance="subtle"
                    size="small"
                    tabIndex={-1}
                    icon={{ className: look.mark, children: <Dismiss12Regular /> }}
                    aria-label={clearLabel}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                        onClear();
                        const input = wrap.current ? wrap.current.querySelector('input') : null;
                        if (input) input.focus();
                    }}
                    data-action="clear-search"
                />
                </Portal>
            ) : null}
        </span>
    );
}

// ------------------------------------------------------------ the bar that stays in view
/** How far above the bar a focused field ends, at least. */
const BAR_CLEARANCE = 8;
/** The nearest element above `node` that scrolls its content up and down; null when the document does. */
function scrollerOf(node: HTMLElement): HTMLElement | null {
    for (let at = node.parentElement; at; at = at.parentElement) {
        const flow = getComputedStyle(at).overflowY;
        if ((flow === 'auto' || flow === 'scroll' || flow === 'overlay') && at.scrollHeight > at.clientHeight + 1) return at;
    }
    return null;
}
/**
 * Keeps a surface's button bar at the bottom of what is visible while the content above it scrolls (Matt 2026-11-24:
 * "can the button bar float so alway in view and the inside form scrolls"), for Chrona Data Wrangler, Scheduler
 * settings and the New scheduler panel. The page still scrolls as one: no pane gains a scroll area.
 *
 * The bar is `position: sticky; bottom: 0`, which holds wherever the nearest scrolling ancestor is the one that scrolls
 * the form. Where a host puts an element that clips but does not scroll between the bar and that area, sticky holds to
 * the clipping element and the bar would leave with the content: there the hook moves the bar by the distance it is
 * short, measured against the scrolling area's own visible bottom (never a height set from the window). Both ways give
 * one result: the bar's bottom at the visible bottom, never above its own panel's top, and back in the flow at the end.
 *
 * `bar` goes on the bar and `end` on an empty element right after it (where the bar ends in the flow). `over` is true
 * while content is under the bar: the bar then shows its edge. A field that takes the focus under the bar is scrolled
 * clear of it, when the keyboard gave it the focus. A bar taller than a third of what is visible does not float, so it never covers the fields it belongs to.
 * The listeners are the document's scroll (captured, so any scrolling area's is heard) and the sizes of the panel and
 * the bar; all are removed with the bar.
 */
export function useBarInView(): { bar: (node: HTMLDivElement | null) => void; end: React.MutableRefObject<HTMLDivElement | null>; over: boolean } {
    const bar = useRef<HTMLDivElement | null>(null);
    // The bar is not there in every state of a surface (a read that waits): the listeners follow it.
    const [held, setHeld] = useState<HTMLDivElement | null>(null);
    const setBar = useRef((node: HTMLDivElement | null): void => {
        bar.current = node;
        shift.current = 0;
        setHeld(node);
    }).current;
    const end = useRef<HTMLDivElement | null>(null);
    const shift = useRef(0);
    const [over, setOver] = useState(false);
    const place = useRef((): void => {
        const node = bar.current;
        const last = end.current;
        const panel = node ? node.parentElement : null;
        if (!node || !last || !panel) return;
        const scroller = scrollerOf(node);
        const page = node.ownerDocument.documentElement;
        const top = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0;
        const visible = Math.min(scroller ? top + scroller.clientHeight : page.clientHeight, page.clientHeight);
        const box = node.getBoundingClientRect();
        // Where the bar is by its style alone, and where it ends in the flow.
        const placed = box.bottom - shift.current;
        const natural = last.getBoundingClientRect().top;
        const floats = box.height <= (visible - Math.max(top, 0)) / 3;
        node.style.position = floats ? '' : 'static';
        // The bar's bottom at the bottom of what is visible, no lower than where it ends in the flow, and never above the
        // panel's own top: a panel scrolled out of view takes its bar with it.
        const target = Math.min(natural, Math.max(Math.min(natural, visible), panel.getBoundingClientRect().top + box.height));
        const wanted = floats ? target - placed : 0;
        const next = Math.abs(wanted) < 0.5 ? 0 : Math.round(wanted);
        if (next !== shift.current) {
            shift.current = next;
            node.style.transform = next ? 'translateY(' + next + 'px)' : '';
        }
        const isOver = floats && natural - (placed + next) > 0.5;
        node.setAttribute('data-bar-over', isOver ? 'true' : 'false');
        setOver(isOver);
    }).current;
    // After every draw: the content's height may have changed.
    useLayoutEffect(() => place());
    useEffect(() => {
        const node = bar.current;
        const panel = node ? node.parentElement : null;
        if (!node || !panel) return undefined;
        const view = node.ownerDocument;
        let frame = 0;
        const soon = (): void => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                place();
            });
        };
        const onScroll = (event: Event): void => {
            const from = event.target as Node | null;
            // Only a scroll of something the bar is in moves it.
            if (from === view || (from && from.contains(node))) soon();
        };
        // A field that takes the focus by the keyboard under the bar scrolls clear of it. A press of the pointer never
        // scrolls: the field pressed was in view, and a page that moved under the pointer would lose the click.
        let pressedAt = 0;
        const onPress = (): void => {
            pressedAt = Date.now();
        };
        const onFocus = (event: FocusEvent): void => {
            const field = event.target as HTMLElement | null;
            if (!field || node.contains(field) || !field.getBoundingClientRect || Date.now() - pressedAt < 100) return;
            requestAnimationFrame(() => {
                const edge = node.getBoundingClientRect();
                const at = field.getBoundingClientRect();
                if (node.getAttribute('data-bar-over') !== 'true' || at.bottom <= edge.top - BAR_CLEARANCE || at.top >= edge.bottom) return;
                const scroller = scrollerOf(node) || (view.scrollingElement as HTMLElement | null);
                if (scroller) scroller.scrollTop += at.bottom - edge.top + BAR_CLEARANCE;
            });
        };
        view.addEventListener('scroll', onScroll, true);
        panel.addEventListener('focusin', onFocus);
        panel.addEventListener('pointerdown', onPress, true);
        const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(soon);
        if (watch) {
            watch.observe(panel);
            watch.observe(node);
            watch.observe(view.documentElement);
        }
        return () => {
            if (frame) cancelAnimationFrame(frame);
            view.removeEventListener('scroll', onScroll, true);
            panel.removeEventListener('focusin', onFocus);
            panel.removeEventListener('pointerdown', onPress, true);
            if (watch) watch.disconnect();
        };
    }, [held]);
    return { bar: setBar, end: end, over: over };
}

/** Before Connect is complete, the two table steps and Review show this, with Go to Connect. */
export function NeedConnect(props: { onConnect: () => void; styles: Styles }) {
    const s = props.styles;
    return (
        <div className={s.empty} data-state="need-connect">
            <h3 className={s.emptyTitle}>{L.pickFirst}</h3>
            <span className={s.soft}>{L.pickFirstNote}</span>
            <Button appearance="primary" onClick={props.onConnect} data-action="go-connect">{L.goConnect}</Button>
        </div>
    );
}

/** A page of a list on its way, or failed: the row at the list's end says which. */
export type Paging = { state: 'loading' | 'failed'; failure: Failure | null };

/**
 * The end of a list that goes on: nothing to see while the next page is not needed; once the end comes within reach of
 * the list's view, the next page is asked for, with a small spinner row while it is on its way, and Try again in that row
 * when it fails (AGENTS.md sections 0.1 and 0.2). The list watches the row itself, scoped to the list and cleaned up.
 */
export function PageEnd(props: { list: HTMLDivElement | null; rows: number; paging: Paging | null; onNear: () => void; styles: Styles }) {
    const end = useRef<HTMLDivElement | null>(null);
    const near = useRef(props.onNear);
    near.current = props.onNear;
    const busy = !!props.paging;
    useEffect(() => {
        const at = end.current;
        if (!at || !props.list || busy || typeof IntersectionObserver === 'undefined') return undefined;
        // Asked for before the end is reached: within about four rows of the list's view.
        const watch = new IntersectionObserver((seen) => seen.forEach((one) => one.isIntersecting && near.current()), { root: props.list, rootMargin: '0px 0px 160px 0px' });
        watch.observe(at);
        return () => watch.disconnect();
    }, [props.list, props.rows, busy]);
    if (props.paging && props.paging.state === 'failed' && props.paging.failure) {
        const failure = props.paging.failure;
        return <ReadFail text={failure.kind === 'fault' ? failure.sentence : failure.kind === 'denied' ? L.tablesDenied : L.tablesUnread} onAgain={props.onNear} styles={props.styles} />;
    }
    if (props.paging) return <ReadWait text={L.readingTableList} styles={props.styles} />;
    return <div ref={end} aria-hidden="true" data-page-end="" style={{ height: 1 }} />;
}
