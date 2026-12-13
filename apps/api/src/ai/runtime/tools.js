import { HttpError } from "../../middleware/errors.js";
import { assertNoSecrets } from "./policy.js";
export class ToolRegistry {
  constructor(config) {
    this.config = config;
    this.tools = new Map();
  }
  register(tool) {
    if (!/^[a-z_]{2,40}$/.test(tool.name) || this.tools.has(tool.name))
      throw Error("Invalid/duplicate registered tool");
    this.tools.set(tool.name, tool);
    return this;
  }
  definitions(permissions) {
    return [...this.tools.values()]
      .filter((t) => permissions.includes(t.name))
      .map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
  }
  async execute(call, context) {
    const tool = this.tools.get(call.function?.name);
    if (!tool || !context.permissions.includes(tool.name))
      throw new HttpError(403, "Tool is not authorized for this task");
    let args;
    try {
      args =
        typeof call.function.arguments === "string"
          ? JSON.parse(call.function.arguments)
          : call.function.arguments;
    } catch {
      throw new HttpError(400, "Tool arguments must be JSON");
    }
    assertNoSecrets(args, this.config);
    return tool.execute(args, context);
  }
}
