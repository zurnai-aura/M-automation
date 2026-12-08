import { HttpError } from "../middleware/errors.js";
export function fields(body, allowed) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => !allowed.includes(k))
  )
    throw new HttpError(400, "Unknown field or invalid JSON object");
}
export function text(value, name, max = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new HttpError(400, `${name} must contain 1–${max} characters`);
  return value.trim();
}
export function integer(value, name, min = 0, max = 100000000) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new HttpError(
      400,
      `${name} must be an integer between ${min} and ${max}`,
    );
  return value;
}
export function choice(value, options, name) {
  if (!options.includes(value)) throw new HttpError(400, `Invalid ${name}`);
  return value;
}
export function timestamp(value) {
  const date = new Date(value);
  if (
    typeof value !== "string" ||
    !Number.isFinite(+date) ||
    +date > Date.now() + 60000
  )
    throw new HttpError(400, "Use a valid date that is not in the future");
  return date.toISOString();
}
export function findExperiment(portfolio, id) {
  const experiment = portfolio.experiments.find((e) => e.id === id);
  if (!experiment) throw new HttpError(404, "Experiment not found");
  return experiment;
}
