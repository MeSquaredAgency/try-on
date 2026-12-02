import type { FaceBox } from "@/lib/face";

export type ImageData = { data: Buffer; mimeType: string };

export type Quality = "standard" | "hq";

export interface TryOnRequest {
  person: ImageData;
  outfit: ImageData;
  notes?: string;
  quality?: Quality;
  /** Supported aspect ratio closest to the person photo, e.g. "3:4". */
  aspectRatio?: string;
}

export interface EditRequest {
  image: ImageData;
  instruction: string;
  /** A close-up of her head from her original photo, sent only as an identity reference. */
  person?: ImageData;
  /** Outfit reference, sent when the tweak is about matching the outfit. */
  outfit?: ImageData;
  quality?: Quality;
  aspectRatio?: string;
}

export interface EngineResult extends ImageData {
  model: string;
}

export interface ImageEngine {
  name: string;
  tryOn(req: TryOnRequest): Promise<EngineResult>;
  edit(req: EditRequest): Promise<EngineResult>;
  /** Where the main person's face is, if the engine can tell (see lib/face.ts). */
  detectFace?(image: ImageData): Promise<FaceBox | null>;
}

export type EngineErrorCode = "blocked" | "no_image" | "rate_limited" | "config" | "upstream";

/** An error with a message that is safe and friendly to show in the app. */
export class EngineError extends Error {
  constructor(
    public code: EngineErrorCode,
    public userMessage: string,
    detail?: string,
  ) {
    super(detail ?? userMessage);
    this.name = "EngineError";
  }

  get status(): number {
    switch (this.code) {
      case "blocked":
      case "no_image":
        return 422;
      case "rate_limited":
        return 429;
      case "config":
        return 500;
      default:
        return 502;
    }
  }
}
