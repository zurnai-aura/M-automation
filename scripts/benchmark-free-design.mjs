// Explicit, local-only benchmark. One real project per selected synthetic brief.
import { examples } from "./design-examples.mjs";
const api = "http://127.0.0.1:3001/api/ai/runtime";
const selected = examples.filter(([, b]) =>
  process.argv.slice(2).includes(b.name),
);
if (!selected.length)
  throw Error("Selecteer Kader, Tijm of Spaak als argument");
for (const [image, brief] of selected) {
  const res = await fetch(api + "/design", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requestId: crypto.randomUUID(),
      freeDesign: true,
      visualReview: true,
      brief,
      image,
    }),
  });
  const task = await res.json();
  if (!res.ok) throw Error(task.error?.message ?? "Blocked: " + res.status);
  console.log(brief.name, task.projectId);
  for (let i = 0; ; i++) {
    if (i >= 460) throw Error("Timeout");
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const s = await (await fetch(api)).json();
    const t = s.tasks.find((t) => t.id === task.id);
    if (!t || ["queued", "running"].includes(t.status)) continue;
    const p = s.projects.find((p) => p.id === task.projectId);
    console.log(
      t.status,
      t.error,
      t.elapsedMs,
      t.metrics?.calls,
      t.metrics?.costMicros,
      p?.qa?.checks?.length,
      p?.qa?.visualReview?.critique?.observation,
      t.events.filter((e) => e.kind === "repair-required").slice(-2),
    );
    if (t.status !== "awaiting-review") process.exitCode = 1;
    break;
  }
}
