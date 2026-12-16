import { writeApplicationLog } from "../utils/application-log";
import { toTelemetryLogEntry } from "../utils/telemetry-entry";

const MAX_BODY_BYTES = 16_384;
const MAX_EVENTS = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default defineEventHandler(async (event) => {
  if (
    getHeader(event, "content-type")?.split(";", 1)[0]?.trim() !== "application/json"
  ) {
    throw createError({ statusCode: 415, statusMessage: "JSON required" });
  }
  if (Number(getHeader(event, "content-length")) > MAX_BODY_BYTES) {
    throw createError({ statusCode: 413, statusMessage: "Telemetry too large" });
  }

  // Enforce the limit while streaming, including requests without Content-Length.
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of event.node.req) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += part.length;
    if (bytes > MAX_BODY_BYTES) {
      throw createError({ statusCode: 413, statusMessage: "Telemetry too large" });
    }
    chunks.push(part);
  }
  const raw = Buffer.concat(chunks);

  let body: unknown;
  try {
    body = JSON.parse(raw.toString("utf8"));
  } catch {
    throw createError({ statusCode: 400, statusMessage: "Invalid telemetry" });
  }
  if (
    !isRecord(body) ||
    !Array.isArray(body.events) ||
    body.events.length < 1 ||
    body.events.length > MAX_EVENTS
  ) {
    throw createError({ statusCode: 400, statusMessage: "Invalid telemetry" });
  }

  // ADR-FE-013: allowlisted events only (`toTelemetryLogEntry`).
  const entries = body.events.map(toTelemetryLogEntry);

  if (entries.some((entry) => !entry)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid telemetry" });
  }
  for (const entry of entries) {
    if (entry)
      writeApplicationLog(entry.level, "browser", entry.message, entry.properties);
  }
  return { accepted: entries.length };
});
