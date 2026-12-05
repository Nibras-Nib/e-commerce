/** Whose cart a request acts on, set by resolveCartOwner. Never taken from the request body. */
export type CartOwner = { userId: string } | { guestTokenHash: string };
