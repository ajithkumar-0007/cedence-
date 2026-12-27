import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { defaultPortion, foodsForDishLabel } from "./foods";

const LOCAL_MODEL_ID = "onnx-community/LFM2.5-VL-450M-ONNX";
const DISH_MODEL_ID = "quietchip-food-siglip2-onnx";
const DISH_IMAGE_SIZE = 224;
const DISH_ACCEPT_CONFIDENCE = 0.12;
const DISH_WEAK_CONFIDENCE = 0.03;

function localModelDir(): string {
  return path.join(process.cwd(), "cache", "transformers", LOCAL_MODEL_ID);
}

function dishModelDir(): string {
  return path.join(process.cwd(), "cache", "transformers", DISH_MODEL_ID);
}

function localGeneratorAvailable(): boolean {
  try {
    return fs.existsSync(path.join(localModelDir(), "onnx", "decoder_model_merged_q4.onnx"));
  } catch {
    return false;
  }
}

export function dishClassifierAvailable(): boolean {
  try {
    const dir = dishModelDir();
    return (
      fs.existsSync(path.join(dir, "siglip2_vision_q4.onnx")) &&
      fs.existsSync(path.join(dir, "foods.json")) &&
      fs.existsSync(path.join(dir, "food_embeddings.bin"))
    );
  } catch {
    return false;
  }
}

export function localVisionAvailable(): boolean {
  return dishClassifierAvailable() || localGeneratorAvailable();
}

function hasAiBindingEnv(): boolean {
  return process.env.CADENCE_RUNTIME === "cloudflare" && process.env.CLOUDFLARE_AI_BOUND === "1";
}

export function visionConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY) || hasAiBindingEnv() || localVisionAvailable();
}

const DEFAULT_WORKERS_AI_VISION_MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";
const WORKERS_AI_FALLBACK_MODELS = [
  "@cf/meta/llama-3.2-11b-vision-instruct",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
];
const WORKERS_AI_MODEL_LABELS: Record<string, string> = {
  "@cf/mistralai/mistral-small-3.1-24b-instruct": "Mistral Small 3.1 (Workers AI)",
  "@cf/meta/llama-3.2-11b-vision-instruct": "Llama 3.2 Vision (Workers AI)",
  "@cf/meta/llama-4-scout-17b-16e-instruct": "Llama 4 Scout (Workers AI)",
  "@cf/moondream/moondream3.1-9B-A2B": "Moondream (Workers AI)",
};

function workersAiModelLabel(model: string): string {
  return WORKERS_AI_MODEL_LABELS[model] ?? model;
}

export function visionModel(): string {
  if (process.env.OPENAI_API_KEY) return process.env.VISION_MODEL || "gpt-4o-mini";
  if (hasAiBindingEnv()) return workersAiModelLabel(process.env.WORKERS_AI_VISION_MODEL || DEFAULT_WORKERS_AI_VISION_MODEL);
  if (dishClassifierAvailable() && localGeneratorAvailable()) return "SigLIP 2 food classifier + LFM2.5-VL-450M (local)";
  if (dishClassifierAvailable()) return "SigLIP 2 food classifier (local)";
  return "LFM2.5-VL-450M (local)";
}

const VisionSchema = z.object({
  dishName: z.string().min(1).max(140),
  items: z
    .array(
      z.object({
        food: z.string().min(1).max(140),
        grams: z.coerce.number().min(1).max(4000),
        portion: z.string().max(100).optional().default(""),
        confidence: z.coerce.number().min(0).max(1).optional().default(0.5),
      })
    )
    .min(1)
    .max(25),
  notes: z.string().max(500).optional().default(""),
});

export type VisionResult = z.infer<typeof VisionSchema>;

const SYSTEM_PROMPT = `You estimate the foods in a meal photo for a calorie tracker.
Return ONLY a JSON object with this exact shape:
{"dishName": string, "items": [{"food": string, "grams": number, "portion": string, "confidence": number}], "notes": string}
Rules:
- List each distinct food or drink visible, using simple generic grocery names (e.g. "white rice", "grilled chicken breast", "banana", "olive oil").
- Recognise Indian dishes and street foods too, and name them as the dish rather than only its ingredients (e.g. "masala dosa", "idli", "sambar", "poha", "upma", "chapati/roti", "dal tadka", "rajma", "chole", "paneer butter masala", "biryani", "samosa", "pav bhaji", "pani puri", "masala chai"). For an Indian curry or dal, say which one (e.g. "dal makhani", "palak paneer", "chicken curry").
- Estimate edible weight in grams for the visible portion; use typical plate, bowl, katori and utensil sizes for scale.
- Include cooking oil, ghee or butter when a dish looks fried, sauteed, tempered or dressed.
- Never include objects, people, animals, exercise equipment or furniture as food.
- If the photo does not show edible food or drink, return {"dishName":"Not food","items":[],"notes":"No food is visible."}.
- confidence is between 0 and 1 and reflects how certain the identification and portion estimate are.
- notes is one short sentence on assumptions.`;

const LOCAL_PROMPT = `${SYSTEM_PROMPT}
Do not repeat a food, combine duplicates into one entry, and return the JSON with no extra text.`;

const NON_FOOD_LABEL = /\b(barbell|dumbbell|kettlebell|gym|exercise|workout|equipment|machine|person|people|man|woman|boy|girl|floor|wall|room|furniture|chair|table|window|phone|laptop|computer|car|bicycle|shoe|shirt|clothing|object)\b/i;

type LocalProcessor = {
  apply_chat_template(messages: unknown, options: { add_generation_prompt: boolean }): string;
  (image: unknown, text: string): Promise<{ input_ids: { dims: number[] } }>;
  batch_decode(tokens: unknown, options: { skip_special_tokens: boolean }): string[];
};

type LocalModel = {
  generate(inputs: unknown): Promise<{ slice(start: null, end: [number, null]): unknown }>;
};

type LocalPipeline = { processor: LocalProcessor; model: LocalModel };

let localPipelinePromise: Promise<LocalPipeline> | null = null;
let localQueue: Promise<unknown> = Promise.resolve();

function getLocalPipeline(): Promise<LocalPipeline> {
  if (!localPipelinePromise) {
    localPipelinePromise = (async () => {
      const { env, AutoProcessor, AutoModelForImageTextToText } = await import("@huggingface/transformers");
      env.cacheDir = path.join(process.cwd(), "cache", "transformers");
      const processor = await AutoProcessor.from_pretrained(LOCAL_MODEL_ID);
      const model = await AutoModelForImageTextToText.from_pretrained(LOCAL_MODEL_ID, {
        dtype: { embed_tokens: "q4", vision_encoder: "q4", decoder_model_merged: "q4" },
      });
      return {
        processor: processor as unknown as LocalProcessor,
        model: model as unknown as LocalModel,
      };
    })().catch((err) => {
      localPipelinePromise = null;
      throw err;
    });
  }
  return localPipelinePromise;
}

function parseJsonObject(raw: string): unknown {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object in model output.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function normalizeLocalResult(raw: unknown): { result: VisionResult | null; noFood: boolean } {
  if (!raw || typeof raw !== "object") return { result: null, noFood: false };
  const obj = raw as Record<string, unknown>;
  const entries = Array.isArray(obj.items) ? obj.items : [];
  const merged = new Map<string, { food: string; grams: number; portion: string; confidence: number }>();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const food = typeof e.food === "string" ? e.food.trim() : typeof e.name === "string" ? e.name.trim() : "";
    if (!food || NON_FOOD_LABEL.test(food)) continue;
    const gramsRaw = Number(e.grams);
    if (!Number.isFinite(gramsRaw) || gramsRaw <= 0) continue;
    const grams = Math.min(4000, Math.max(1, Math.round(gramsRaw)));
    const portion = typeof e.portion === "string" ? e.portion.slice(0, 100) : "";
    const confRaw = Number(e.confidence);
    const confidence = Number.isFinite(confRaw) ? Math.min(1, Math.max(0, confRaw)) : 0.6;
    const key = food.toLowerCase().replace(/\s+/g, " ");
    const prev = merged.get(key);
    if (prev) {
      prev.grams = Math.min(4000, prev.grams + grams);
      prev.confidence = Math.max(prev.confidence, confidence);
      if (!prev.portion && portion) prev.portion = portion;
    } else {
      merged.set(key, { food, grams, portion, confidence });
    }
    if (merged.size >= 25) break;
  }
  const items = [...merged.values()];
  if (entries.length >= 8 && merged.size === 1) return { result: null, noFood: false };
  if (!items.length) return { result: null, noFood: true };
  const dishName =
    (typeof obj.dishName === "string" && obj.dishName.trim()) ||
    (items.length ? items.slice(0, 2).map((it) => it.food).join(" & ") : "Meal");
  const notes =
    (typeof obj.notes === "string" && obj.notes.trim()) || "Estimated automatically from the photo with a local model.";
  const parsed = VisionSchema.safeParse({ dishName: dishName.slice(0, 140), items, notes: notes.slice(0, 500) });
  return { result: parsed.success ? parsed.data : null, noFood: false };
}

type DishModelMeta = {
  dim: number;
  count: number;
  logit_scale: number;
  logit_bias: number;
  foods: { name: string; cuisine?: string }[];
};

type DishClassifier = {
  ort: typeof import("onnxruntime-node");
  session: import("onnxruntime-node").InferenceSession;
  meta: DishModelMeta;
  embeddings: Float32Array;
  inputName: string;
  outputName: string;
};

type DishScore = { name: string; prob: number };

let dishClassifierPromise: Promise<DishClassifier> | null = null;

function getDishClassifier(): Promise<DishClassifier> {
  if (!dishClassifierPromise) {
    dishClassifierPromise = (async () => {
      const ort = await import("onnxruntime-node");
      const dir = dishModelDir();
      const meta = JSON.parse(fs.readFileSync(path.join(dir, "foods.json"), "utf8")) as DishModelMeta;
      const raw = fs.readFileSync(path.join(dir, "food_embeddings.bin"));
      const embeddings = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      const session = await ort.InferenceSession.create(path.join(dir, "siglip2_vision_q4.onnx"));
      const inputName = session.inputNames[0];
      const outputName = session.outputNames.includes("pooler_output")
        ? "pooler_output"
        : session.outputNames[session.outputNames.length - 1];
      return { ort, session, meta, embeddings, inputName, outputName };
    })().catch((err) => {
      dishClassifierPromise = null;
      throw err;
    });
  }
  return dishClassifierPromise;
}

function embedPixels(pixels: Uint8Array, channels: number): Float32Array {
  const size = DISH_IMAGE_SIZE * DISH_IMAGE_SIZE;
  const input = new Float32Array(3 * size);
  for (let i = 0; i < size; i++) {
    const o = i * channels;
    const r = pixels[o];
    const g = channels > 1 ? pixels[o + 1] : r;
    const b = channels > 1 ? pixels[o + 2] : r;
    input[i] = r / 127.5 - 1;
    input[size + i] = g / 127.5 - 1;
    input[2 * size + i] = b / 127.5 - 1;
  }
  return input;
}

async function classifyDish(buffer: Buffer): Promise<DishScore[]> {
  const [{ default: sharp }, classifier] = await Promise.all([import("sharp"), getDishClassifier()]);
  const { data, info } = await sharp(buffer)
    .rotate()
    .resize(DISH_IMAGE_SIZE, DISH_IMAGE_SIZE, { fit: "cover" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { ort, session, meta, embeddings, inputName, outputName } = classifier;
  const input = embedPixels(data, info.channels);
  const out = await session.run({
    [inputName]: new ort.Tensor("float32", input, [1, 3, DISH_IMAGE_SIZE, DISH_IMAGE_SIZE]),
  });
  const vector = out[outputName].data as Float32Array;
  let norm = 0;
  for (let i = 0; i < meta.dim; i++) norm += vector[i] * vector[i];
  norm = Math.sqrt(norm) || 1;
  const logits = new Float32Array(meta.count);
  let maxLogit = -Infinity;
  for (let f = 0; f < meta.count; f++) {
    let dot = 0;
    const base = f * meta.dim;
    for (let i = 0; i < meta.dim; i++) dot += (vector[i] / norm) * embeddings[base + i];
    const logit = dot * meta.logit_scale + meta.logit_bias;
    logits[f] = logit;
    if (logit > maxLogit) maxLogit = logit;
  }
  let sum = 0;
  for (let f = 0; f < meta.count; f++) sum += Math.exp(logits[f] - maxLogit);
  return Array.from(logits, (logit, f) => ({
    name: meta.foods[f]?.name ?? "",
    prob: Math.exp(logit - maxLogit) / sum,
  }))
    .filter((s) => s.name)
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 8);
}

function dishResult(scores: DishScore[], minConfidence: number): VisionResult | null {
  for (const score of scores) {
    if (score.prob < minConfidence) break;
    const foods = foodsForDishLabel(score.name);
    if (!foods.length) continue;
    const items = foods.slice(0, 4).map((food) => {
      const portion = defaultPortion(food);
      return {
        food: food.name,
        grams: portion.grams,
        portion: portion.label,
        confidence: Math.round(score.prob * 100) / 100,
      };
    });
    const parsed = VisionSchema.safeParse({
      dishName: score.name.slice(0, 140),
      items,
      notes: `Recognized as ${score.name} by the local dish classifier; portions are a typical serving. Adjust the amount before saving.`,
    });
    if (parsed.success) return parsed.data;
  }
  return null;
}

async function analyzeMealImageWithLocalGenerator(
  buffer: Buffer,
  mime: string
): Promise<{ ok: true; result: VisionResult } | { ok: false; error: string; noFood?: boolean }> {
  try {
    const { RawImage } = await import("@huggingface/transformers");
    const image = await RawImage.fromBlob(new Blob([Uint8Array.from(buffer)], { type: mime }));
    const { processor, model } = await getLocalPipeline();
    const messages = [
      { role: "user", content: [{ type: "image" }, { type: "text", text: LOCAL_PROMPT }] },
    ];
    const prompt = processor.apply_chat_template(messages, { add_generation_prompt: true });
    const inputs = await processor(image, prompt);
    const run = localQueue.then(async () => {
      const out = await model.generate({ ...inputs, max_new_tokens: 420, do_sample: false });
      const promptLength = inputs.input_ids.dims.at(-1) ?? 0;
      return processor.batch_decode(out.slice(null, [promptLength, null]), { skip_special_tokens: true })[0] ?? "";
    });
    localQueue = run.catch(() => undefined);
    const text = await run;
    let raw: unknown;
    try {
      raw = parseJsonObject(text);
    } catch {
      return { ok: false, error: "Could not identify this plate confidently. Try a closer photo of one dish or enter the foods manually." };
    }
    const { result, noFood } = normalizeLocalResult(raw);
    if (noFood) {
      return { ok: false, noFood: true, error: "No food was recognized in that photo. Try a clearer photo or enter foods manually." };
    }
    if (!result) return { ok: false, error: "Could not identify this plate confidently. Try a closer photo of one dish or enter the foods manually." };
    return { ok: true, result };
  } catch {
    return { ok: false, error: "The local photo analyzer could not run. Try again or enter foods manually." };
  }
}

async function analyzeMealImageLocally(dataUrl: string): Promise<{ ok: true; result: VisionResult } | { ok: false; error: string }> {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!match) return { ok: false, error: "Photo must be a JPEG, PNG or WebP image." };
  const buffer = Buffer.from(match[2], "base64");
  let dishScores: DishScore[] = [];
  if (dishClassifierAvailable()) {
    try {
      dishScores = await classifyDish(buffer);
      const confident = dishResult(dishScores, DISH_ACCEPT_CONFIDENCE);
      if (confident) return { ok: true, result: confident };
    } catch {
      dishScores = [];
    }
  }
  if (localGeneratorAvailable()) {
    const generated = await analyzeMealImageWithLocalGenerator(buffer, match[1]);
    if (generated.ok) return generated;
    if (generated.noFood) return { ok: false, error: generated.error };
    const weak = dishResult(dishScores, DISH_WEAK_CONFIDENCE);
    if (weak) return { ok: true, result: weak };
    return { ok: false, error: generated.error };
  }
  const weak = dishResult(dishScores, DISH_WEAK_CONFIDENCE);
  if (weak) return { ok: true, result: weak };
  return { ok: false, error: "No food was recognized in that photo. Try a clearer photo or enter foods manually." };
}

function dataUrlToBytes(dataUrl: string): number[] | null {
  const match = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  try {
    const binary = atob(match[1]);
    const bytes = new Array<number>(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function readWorkersAiText(out: unknown): string {
  if (typeof out === "string") return out;
  if (!out || typeof out !== "object") return "";
  const o = out as Record<string, unknown>;
  if (Array.isArray(o.choices)) {
    for (const choice of o.choices) {
      const content = (choice as { message?: { content?: unknown } })?.message?.content;
      if (typeof content === "string" && content.trim()) return content;
      if (Array.isArray(content)) {
        const joined = content
          .map((part) => (typeof part === "string" ? part : typeof (part as { text?: unknown })?.text === "string" ? (part as { text: string }).text : ""))
          .join("");
        if (joined.trim()) return joined;
      }
    }
  }
  for (const key of ["response", "answer", "caption", "output_text", "text"]) {
    const value = o[key];
    if (typeof value === "string" && value.trim()) return value;
    if (value && typeof value === "object") {
      const nested = readWorkersAiText(value);
      if (nested.trim()) return nested;
    }
  }
  const reasoning = o.reasoning ?? o.reasoning_content;
  if (typeof reasoning === "string" && reasoning.trim()) {
    const match = reasoning.match(/\{[\s\S]*\}/);
    if (match) return match[0];
  }
  if (reasoning && typeof reasoning === "object") {
    const r = reasoning as Record<string, unknown>;
    for (const key of ["answer", "text", "content", "summary"]) {
      if (typeof r[key] === "string" && (r[key] as string).trim()) return r[key] as string;
    }
    const match = JSON.stringify(reasoning).match(/\{[\s\S]*\}/);
    if (match) return match[0];
  }
  return "";
}

function workersAiInput(model: string, dataUrl: string, question: string): Record<string, unknown> | null {
  if (model.includes("moondream")) {
    return { task: "query", image: dataUrl, question, reasoning: true, max_tokens: 2048, temperature: 0.2 };
  }
  if (model.includes("llama-3.2-11b-vision")) {
    const image = dataUrlToBytes(dataUrl);
    if (!image) return null;
    return { prompt: question, image, max_tokens: 1024, temperature: 0.2 };
  }
  return {
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: question },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
    max_tokens: 1024,
    temperature: 0.2,
  };
}

function parseVisionAnswer(
  responseText: string
): { ok: true; result: VisionResult } | { ok: false; error: string; noFood?: boolean } {
  try {
    const cleaned = responseText.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
    const raw = parseJsonObject(cleaned);
    const { result, noFood } = normalizeLocalResult(raw);
    if (noFood) {
      return { ok: false, noFood: true, error: "No food was recognized in that photo. Try a clearer photo or enter foods manually." };
    }
    if (!result) {
      return { ok: false, error: "Could not identify this plate confidently. Try a closer photo of one dish or enter the foods manually." };
    }
    return { ok: true, result };
  } catch {
    return { ok: false, error: "The photo answer could not be read. Try again or enter foods manually." };
  }
}

async function analyzeMealImageWithWorkersAI(
  dataUrl: string
): Promise<{ ok: true; result: VisionResult; model: string } | { ok: false; error: string }> {
  const { cfBindings } = await import("./cf");
  const bindings = await cfBindings();
  if (!bindings?.AI) return { ok: false, error: "Photo recognition is not configured on this server." };
  const question = `${SYSTEM_PROMPT}\n\nIdentify the foods in this meal photo and estimate portions in grams. Answer with JSON only.`;
  const configured = process.env.WORKERS_AI_VISION_MODEL?.trim();
  const models = Array.from(new Set([configured || DEFAULT_WORKERS_AI_VISION_MODEL, ...WORKERS_AI_FALLBACK_MODELS]));
  let sawEmpty = false;
  let sawUnreadable: string | null = null;
  for (const model of models) {
    const input = workersAiInput(model, dataUrl, question);
    if (!input) continue;
    let responseText = "";
    try {
      const out = await bindings.AI.run(model, input);
      responseText = readWorkersAiText(out);
    } catch (err) {
      console.error("Workers AI vision failed:", model, err instanceof Error ? err.message : String(err));
      continue;
    }
    if (!responseText.trim()) {
      sawEmpty = true;
      continue;
    }
    const parsed = parseVisionAnswer(responseText);
    if (parsed.ok) return { ok: true, result: parsed.result, model: workersAiModelLabel(model) };
    if (parsed.noFood) return { ok: false, error: parsed.error };
    sawUnreadable = parsed.error;
  }
  if (sawUnreadable) return { ok: false, error: sawUnreadable };
  if (sawEmpty) return { ok: false, error: "The photo analyzer returned an empty answer. Try again or enter foods manually." };
  return { ok: false, error: "The photo analyzer could not run. Try again or enter foods manually." };
}

export async function analyzeMealImage(
  dataUrl: string
): Promise<{ ok: true; result: VisionResult; model?: string } | { ok: false; error: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const { cfBindings } = await import("./cf");
    const bindings = await cfBindings();
    if (bindings?.AI) {
      const cf = await analyzeMealImageWithWorkersAI(dataUrl);
      if (cf.ok) return cf;
      if (localVisionAvailable()) return analyzeMealImageLocally(dataUrl);
      return cf;
    }
    if (localVisionAvailable()) return analyzeMealImageLocally(dataUrl);
    return { ok: false, error: "Photo recognition is not configured on this server." };
  }
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: visionModel(),
        temperature: 0.2,
        max_tokens: 900,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: "Identify the foods in this meal photo and estimate portions in grams." },
              { type: "image_url", image_url: { url: dataUrl, detail: "low" } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(40_000),
    });
  } catch {
    return { ok: false, error: "The vision service could not be reached. Try again or enter foods manually." };
  }
  if (!res.ok) {
    return { ok: false, error: `The vision service returned an error (${res.status}). Try again or enter foods manually.` };
  }
  try {
    const payload = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: "The vision service returned an empty answer. Try again or enter foods manually." };
    const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
    const parsed = VisionSchema.safeParse(JSON.parse(cleaned));
    if (!parsed.success) {
      return { ok: false, error: "The vision answer could not be read. Try again or enter foods manually." };
    }
    if (!parsed.data.items.length) {
      return { ok: false, error: "No food was recognized in that photo. Try a clearer photo or enter foods manually." };
    }
    return { ok: true, result: parsed.data };
  } catch {
    return { ok: false, error: "The vision answer could not be read. Try again or enter foods manually." };
  }
}
