import { z } from "zod";
import { MAX_LOGO_DATA_URL_LENGTH } from "./limits";

/** SVG is left out on purpose: it can carry scripts. */
const LOGO_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** A web address, or a small uploaded image. The project has no file storage, so uploads are kept inline. */
export const LogoSchema = z.union([
  z.string().trim().url().max(500).regex(/^https?:\/\//i),
  z.string().max(MAX_LOGO_DATA_URL_LENGTH).regex(LOGO_DATA_URL),
]);
