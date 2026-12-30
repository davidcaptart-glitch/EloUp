import data from "./changelog.json";

/** What each version brought, newest first. Add an entry with every release and
 *  keep the version of package.json in step (there is a test for it). */
export interface Release {
  version: string;
  date: string;
  title: string;
  changes: { what: string; why: string }[];
}

export const RELEASES: Release[] = data;
export const VERSION = RELEASES[0].version;
