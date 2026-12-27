/** The message of an error an adapter throws. */
export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
