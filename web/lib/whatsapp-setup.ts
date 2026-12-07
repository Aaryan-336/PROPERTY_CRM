import "server-only";

import { cache } from "react";

import { apiOptional } from "./api";
import { getCurrentUser } from "./session";
import { DEFAULT_MESSAGE } from "./whatsapp";

/** The firm's message and who is sending it. Cached for the length of one
 *  render, so a list of two hundred buttons asks the API once. */
export const loadWhatsAppSetup = cache(async () => {
  const [saved, user] = await Promise.all([
    apiOptional<{ template: string | null }>("/message-template"),
    getCurrentUser(),
  ]);
  return {
    template: saved?.template ?? DEFAULT_MESSAGE,
    senderName: user?.name ?? null,
  };
});
