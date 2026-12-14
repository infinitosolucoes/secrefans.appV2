import { z } from "zod";
import { MAX_POST_IMAGES } from "@/features/content/constants";

export const PLATFORM_MEDIA_BUCKET = "platform-feed-media";
export const PLATFORM_MAX_VIDEO_MB = 50;

export const platformMediaSchema = z
  .array(
    z.object({
      kind: z.enum(["image", "video"]),
      path: z.string().max(120),
      poster: z.string().max(120).nullable(),
    }),
  )
  .max(MAX_POST_IMAGES);
