import { DataxamasExceptions, DataxamasTracking } from "@dataxamas/tracker-js";
import type { ApiTypes } from "./lib/api";
import type { ContentTypeSlug } from "./lib/content-types";
import { env } from "./lib/env";

const DATAXAMAS_URL = "https://dataxamas.com";

export const exceptions = env.VITE_DATAXAMAS_API_KEY
  ? new DataxamasExceptions({
      apiKey: env.VITE_DATAXAMAS_API_KEY,
      baseUrl: DATAXAMAS_URL,
      enabled: true,
      environment: import.meta.env.MODE,
    })
  : undefined;

export const tracking = env.VITE_DATAXAMAS_API_KEY
  ? new DataxamasTracking({ apiKey: env.VITE_DATAXAMAS_API_KEY, baseUrl: DATAXAMAS_URL })
  : undefined;

type TrackEvents = {
  sign_in: { method: "email" | "two_factor" | "passkey" };
  sign_up: { method: "email" };
  sign_out: undefined;
  account_delete: undefined;
  passkey_add: undefined;
  two_factor_enable: undefined;
  progress_save: { type: ContentTypeSlug; id?: string; status?: string };
  progress_increment: { type: ContentTypeSlug; id: string };
  progress_delete: { type: ContentTypeSlug; id?: string };
  episodes_watch: { type: "tv" | "anime"; id?: string } & ({ count: number } | { all: true });
  favorite_add: { target: ContentTypeSlug | "person"; id?: string };
  favorite_remove: { target: ContentTypeSlug | "person"; id?: string };
  list_create: { type: ContentTypeSlug };
  list_item_add: { type: ContentTypeSlug; id?: string };
  review_create: { type: ContentTypeSlug; id?: string };
  review_update: { type: ContentTypeSlug; id?: string };
  follow: { userId: string };
  unfollow: { userId: string };
  comment_create: { target: ApiTypes.CommentType; reply: boolean };
  post_create: { spoiler: boolean; type?: ContentTypeSlug };
  chat_message_send: { type: "text" | "sticker" | "image" };
  cosmetic_purchase: { kind: ApiTypes.CosmeticType; key: string };
};

export function track<K extends keyof TrackEvents>(
  name: K,
  ...[data]: TrackEvents[K] extends undefined ? [] : [TrackEvents[K]]
) {
  tracking?.track(name, data);
}
