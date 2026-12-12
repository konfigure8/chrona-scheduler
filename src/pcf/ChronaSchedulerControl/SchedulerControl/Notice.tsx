import * as React from "react";

import { MessageBar, MessageBarBody, MessageBarTitle, makeStyles, tokens } from "@fluentui/react-components";

export interface NoticeWords {
  /** Where the board is now, and how a scheduler is set up. */
  body: string;
  /** That the maker can take the control off the view. */
  remove: string;
  /** That the view's rows are still there, and how to see them. */
  rows: string;
  title: string;
}

const useStyles = makeStyles({
  frame: {
    boxSizing: "border-box",
    padding: tokens.spacingVerticalL,
    width: "100%",
  },
  line: {
    display: "block",
    marginTop: tokens.spacingVerticalXS,
  },
  // The title takes its own line: Fluent's title runs on into the body.
  title: {
    display: "block",
  },
});

/** The one thing the control shows: the board moved in version 0.2.0. */
export function Notice({ words }: { words: NoticeWords }): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.frame}>
      <MessageBar intent="info" layout="multiline">
        <MessageBarBody>
          <MessageBarTitle className={styles.title}>{words.title}</MessageBarTitle>
          <span className={styles.line}>{words.body}</span>
          <span className={styles.line}>{words.rows}</span>
          <span className={styles.line}>{words.remove}</span>
        </MessageBarBody>
      </MessageBar>
    </div>
  );
}
