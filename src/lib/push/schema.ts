import { z } from "@/lib/zod";

import {
  AUTH_KEY_LENGTH,
  isAllowedPushEndpoint,
  isValidAuthKey,
  isValidP256dh,
  P256DH_LENGTH,
  PUSH_ENDPOINT_MAX_LENGTH,
} from "./endpoint";

/**
 * Schemas das Server Actions de push (SR-FE-21). Só servidor: componentes cliente usam `./endpoint`/`./client`.
 * `.strict()` + tamanhos máximos (contrato §4).
 */
const endpoint = z
  .string()
  .max(PUSH_ENDPOINT_MAX_LENGTH)
  .refine(isAllowedPushEndpoint, { error: "endpoint fora da allow-list" });

export const savePushSubscriptionSchema = z.strictObject({
  endpoint,
  keys: z.strictObject({
    p256dh: z.string().length(P256DH_LENGTH).refine(isValidP256dh),
    auth: z.string().length(AUTH_KEY_LENGTH).refine(isValidAuthKey),
  }),
  userAgent: z.string().max(500).optional(),
});

export const deletePushSubscriptionSchema = z.strictObject({ endpoint });
