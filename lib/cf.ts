export type R2PutOptions = { contentType?: string };
export type R2ObjectBody = {
  arrayBuffer(): Promise<ArrayBuffer>;
};
export type R2BucketLike = {
  put(key: string, value: ArrayBuffer, options?: R2PutOptions): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<void>;
};
export type AiLike = {
  run(model: string, input: unknown): Promise<unknown>;
};
export type CfEnv = {
  MEAL_PHOTOS?: R2BucketLike;
  AI?: AiLike;
};

export async function cfBindings(): Promise<CfEnv | null> {
  if (process.env.CADENCE_RUNTIME !== "cloudflare") return null;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return getCloudflareContext().env as CfEnv;
  } catch {
    return null;
  }
}

export function onCloudflare(): boolean {
  return process.env.CADENCE_RUNTIME === "cloudflare";
}
