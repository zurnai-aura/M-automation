// Explicit, local-only benchmark. One real project per selected synthetic brief.
const examples = [
  [
    "architecture",
    {
      name: "Kader",
      copy: {
        firstService:
          "We tekenen een grondplan rond het licht en de looproutes op je perceel.",
        secondService:
          "We onderzoeken welke delen van je woning kunnen blijven en waar we ruimte kunnen winnen.",
        thirdService:
          "We ontwerpen kasten, verlichting en vaste meubels op maat van de ruimte.",
        story:
          "Bij een eerste bezoek bekijken we hoe de zon door je woning beweegt. Dat licht geeft richting aan de eerste schets.",
      },
      industry: "Architectuur in Gent",
      headline: "Huizen met ademruimte",
      services: ["Nieuwbouw", "Renovatie", "Interieur"],
      style:
        "Architectuurmonografie. Asymmetrisch Zwitsers grid, warm wit en zwart, kleine genummerde bijschriften, brede architectuurfoto onder een compacte openingsregel met titel en contactlink. Dunne lijnen. Geen kaarten.",
    },
  ],
  [
    "floral",
    {
      name: "Tijm",
      copy: {
        firstService:
          "We schikken losse stelen tot een luchtig boeket in de kleuren van de week.",
        secondService:
          "We stemmen de bloemen en het lint af op je kleding en de locatie.",
        thirdService:
          "Kies een ritme en een formaat dat past bij de vaas op je tafel.",
        story:
          "In ons Brugse atelier leggen we de bloemen eerst los naast elkaar. Zo zien we welke kleuren en vormen het boeket nodig heeft.",
      },
      industry: "Bloemenatelier in Brugge",
      headline: "Bloemen van het seizoen",
      services: ["Veldboeketten", "Trouwboeketten", "Bloemenabonnement"],
      style:
        "Intiem botanisch tijdschrift. Foto rechts in een hoge boog, links elegante grote schreefletters en opvallende contactknop. Dieprood op zacht roze. Diensten als een menukaart. Op mobiel eerst titel en contactknop.",
    },
  ],
  [
    "none",
    {
      name: "Spaak",
      copy: {
        firstService:
          "We controleren de ketting, de versnellingen en de spanning van je banden.",
        secondService:
          "We kiezen samen een band die past bij je fiets en je dagelijkse route.",
        thirdService:
          "We controleren de remblokjes en stellen de kabels of remklauwen af.",
        story:
          "Vertel ons wat je onderweg merkt. We kijken je fiets samen na en bespreken welke onderdelen aan vervanging toe zijn.",
      },
      industry: "Fietsherstel in Mechelen",
      headline: "Je fiets weer op weg",
      services: ["Onderhoud", "Bandenwissel", "Remmen afstellen"],
      style:
        "Gedurfd grafisch werkplaatsaffiche zonder foto. Grote zware cursieve letters, signaalgeel en zwart. Een expressief wiel van concentrische ringen in CSS. Grote contrasterende contactlink bovenaan. Diensten als een genummerd werkblad.",
    },
  ],
];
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
