export function benchmarkOptions(args) {
  const relaxed = args[0] === "--synthetic-only";
  const id = relaxed ? args[1] : "z-ai/glm-5.3:free";
  if (!relaxed) {
    if (args.length !== 1 || args[0] !== "--run")
      throw Error("Use --run for the three synthetic cases");
  } else if (args.length !== 2 || !/^[a-z0-9.-]+\/[a-z0-9.-]+:free$/.test(id))
    throw Error("Expected one explicit free model");
  const maxTokens = relaxed ? 16384 : 4096;
  const routing = {
    ...(relaxed ? {} : { only: ["decart/fp4"] }),
    allow_fallbacks: false,
    require_parameters: true,
    data_collection: relaxed ? "allow" : "deny",
    zdr: !relaxed,
    max_price: { prompt: 0, completion: 0, request: 0, image: 0 },
  };
  return { relaxed, id, maxTokens, routing };
}
