import * as React from "react";
import { Link } from "@fluentui/react-components";

import { type BoardWords, OPEN_STREET_MAP, OPEN_STREET_MAP_COPYRIGHT } from "./boardStrings";

/**
 * The credit of the travel times' source (travel sources design, "Attribution"): both routing sources are built from
 * OpenStreetMap, whose licence asks for its name with a link to its copyright page, in sight without a click. Shown as
 * a caption where the board draws travel (the legend's end) and under a run's result card. The sentence is the
 * language's; the name is the same in every language and is the link.
 */
export function TravelCredit(props: { readonly words: Pick<BoardWords, "sbTravelAttribution">; readonly className?: string; readonly testId: string }): JSX.Element {
  const [before = "", after = ""] = props.words.sbTravelAttribution.split("{name}");
  return (
    <span className={props.className} data-testid={props.testId}>
      {before}
      <Link href={OPEN_STREET_MAP_COPYRIGHT} inline rel="noopener noreferrer" target="_blank">
        {OPEN_STREET_MAP}
      </Link>
      {after}
    </span>
  );
}
