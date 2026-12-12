import * as React from "react";

/*
 * Whether a resource's name opens its record (SchedulerSurfaceProps.onOpenResource). The board sets it for a host that
 * gives a way to open a resource; the layouts read it to let a name take focus. The default, false, is every other
 * host: nothing about a name changes.
 */
const ResourceOpenContext = React.createContext(false);

export const ResourceOpenProvider = ResourceOpenContext.Provider;

export function useResourceOpens(): boolean {
  return React.useContext(ResourceOpenContext);
}
