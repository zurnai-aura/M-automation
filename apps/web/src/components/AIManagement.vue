<script setup>
import { ref, computed, onMounted } from "vue";
import { request } from "../api.js";
import Icon from "./Icon.vue";
const data = ref(null),
  busy = ref(false),
  error = ref(""),
  notice = ref(""),
  connection = ref(null),
  modelSearch = ref(""),
  showPaid = ref(false);
const form = ref({
  experimentId: "feed-quality",
  need: "SYNTHETISCH: een fictief bureau wil een beperkte productfeedcontrole. Nog geen klant of koopbewijs.",
  complexity: "simple",
  privacy: "synthetic",
  evidenceIds: ["ai-demo-feed-need"],
});
const acknowledged = ref(false),
  assignment = ref({
    agentId: "sales",
    primaryModel: "",
    fallbackModel: "",
    enabled: true,
  }),
  reviewNote = ref("");
const limits = ref({
  maxRequestsPerDay: 20,
  maxRequestsPerTask: 2,
  maxIterationsPerTask: 2,
  maxOutputTokens: 800,
});
const usd = (micros) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 6,
  }).format(micros / 1e6);
const credit = (value) =>
  value === null || value === undefined
    ? "Onbekend"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(value);
const visibleModels = computed(() =>
  (data.value?.models || []).filter(
    (m) =>
      (showPaid.value || m.isFree) &&
      `${m.name} ${m.id}`
        .toLowerCase()
        .includes(modelSearch.value.toLowerCase()),
  ),
);
const freeModels = computed(() =>
  (data.value?.models || []).filter((m) => m.isFree),
);
const availableEvidence = computed(() =>
  (data.value?.evidence || []).filter(
    (e) => e.experimentId === form.value.experimentId,
  ),
);
const activeUsage = computed(
  () => data.value?.usage[data.value.config.mode === "mock" ? "mock" : "live"],
);
const pending = computed(() =>
  (data.value?.approvals || []).filter((a) => a.status === "pending"),
);
async function load() {
  try {
    data.value = await request("/ai");
    pickAgent();
    for (const key of Object.keys(limits.value))
      limits.value[key] = data.value.limits[key];
    error.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
async function act(path, method = "POST", body = {}, message = "Opgeslagen") {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    const result = await request(path, method, body, 250000);
    await load();
    notice.value = message;
    return result;
  } catch (e) {
    const message =
      e.name === "TimeoutError"
        ? "De browser wachtte te lang. Controleer opgeslagen taken voordat je opnieuw start."
        : e.message;
    await load();
    error.value = message;
  } finally {
    busy.value = false;
  }
}
async function checkConnection() {
  const result = await act(
    "/ai/connection",
    "POST",
    {},
    "OpenRouter-sleutel gecontroleerd zonder modelgeneratie.",
  );
  if (result) connection.value = result;
}
async function emergency() {
  error.value = "";
  try {
    await request("/ai/stop", "POST", {
      stopped: !data.value.emergencyStop,
      reason: data.value.emergencyStop
        ? "Eigenaar hervat na controle"
        : "Noodstop door eigenaar",
    });
    await load();
    notice.value = data.value.emergencyStop
      ? "AI gestopt; lopende requests worden afgebroken."
      : "AI hervat binnen dezelfde gratis grenzen.";
  } catch (e) {
    error.value = e.message;
  }
}
async function run() {
  await act(
    "/ai/workflows/pilot-brief",
    "POST",
    { ...form.value, requestId: crypto.randomUUID() },
    "Intern concept opgeslagen. Niet verstuurd en geen commerciële toezegging.",
  );
}
async function saveAssignment() {
  await act(
    `/ai/agents/${assignment.value.agentId}`,
    "PATCH",
    {
      primaryModel: assignment.value.primaryModel || null,
      fallbackModels: assignment.value.fallbackModel
        ? [assignment.value.fallbackModel]
        : [],
      enabled: assignment.value.enabled,
    },
    "Modeltoewijzing opgeslagen; uitsluitend geverifieerd gratis modellen.",
  );
}
function pickAgent() {
  const a = data.value.agents.find((a) => a.id === assignment.value.agentId);
  assignment.value = {
    agentId: a.id,
    primaryModel: a.primaryModel || "",
    fallbackModel: a.fallbackModels[0] || "",
    enabled: a.enabled,
  };
}
function exportDraft(task) {
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            taskId: task.id,
            status: task.status,
            brief: task.brief,
            externalExecutionAuthorized: false,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "intern-pilotconcept.json";
  a.click();
  URL.revokeObjectURL(url);
}
onMounted(load);
</script>
<template>
  <div class="ai-management">
    <div class="page-heading">
      <div>
        <p class="eyebrow">AI ALS GEREEDSCHAP, WINST ALS DOEL</p>
        <h1>AI-beheer</h1>
        <p class="page-description">
          Gratis modellen, begrensde taken en eigenaarreview.
        </p>
      </div>
      <button
        v-if="data"
        class="button"
        :class="data.emergencyStop ? 'secondary' : 'ai-stop'"
        @click="emergency"
      >
        <Icon name="pause" :size="17" />{{
          data.emergencyStop ? "Hervatten" : "AI-noodstop"
        }}
      </button>
    </div>
    <p v-if="error" class="error-banner" role="alert">{{ error }}</p>
    <p v-if="notice" class="portfolio-notice" role="status">{{ notice }}</p>
    <template v-if="data">
      <div class="portfolio-warning">
        <Icon name="shield" :size="18" /><span
          ><strong>{{
            data.config.mode === "mock"
              ? "Mockmodus: geen externe AI-aanvragen."
              : "Live OpenRouter: uitsluitend geverifieerd gratis modellen."
          }}</strong>
          Betaalde uitvoering, verzending, contracten, uitgaven en
          eindoplevering zijn geblokkeerd. Modeloutput is onbetrouwbare
          concepttekst en vereist controle.</span
        >
      </div>
      <div v-if="data.emergencyStop" class="error-banner" role="alert">
        Noodstop actief: {{ data.stopReason }}
      </div>
      <div
        v-if="!data.config.durable"
        class="portfolio-warning volatile-warning"
      >
        Geheugenopslag is tijdelijk. Live generatie vereist MongoDB zodat
        limieten en verbruik na herstart blijven bestaan.
      </div>
      <section class="stats-grid">
        <article class="stat-card">
          <div class="stat-label">OpenRouter-sleutel</div>
          <strong class="ai-word-stat">{{
            connection?.connected
              ? "Verbonden"
              : data.config.keyConfigured
                ? "Ingesteld"
                : "Ontbreekt"
          }}</strong>
          <p>Ingesteld is nog geen geslaagde verbindingstest</p>
        </article>
        <article class="stat-card">
          <div class="stat-label">Tokens vandaag · {{ data.config.mode }}</div>
          <strong>{{ activeUsage.day.totalTokens }}</strong>
          <p>
            {{ activeUsage.day.requests }} /
            {{ data.limits.maxRequestsPerDay }} modelpogingen
          </p>
        </article>
        <article class="stat-card">
          <div class="stat-label">Werkelijke live AI-kosten</div>
          <strong class="ai-cost-stat">{{
            usd(data.usage.live.month.costMicros)
          }}</strong>
          <p>Deze UTC-maand · USD, los van EUR-omzet</p>
        </article>
        <article class="stat-card">
          <div class="stat-label">Accountcredits</div>
          <strong class="ai-word-stat">{{
            credit(connection?.accountCreditsUsd)
          }}</strong>
          <p>
            Sleutellimiet over: {{ credit(connection?.keyRemainingUsd) }} · geen
            automatische opwaardering
          </p>
        </article>
      </section>
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>Gateway & modelcatalogus</h2>
            <p>
              {{ data.config.mode }} · {{ data.models.length }} modellen geladen
              · free-only verplicht
            </p>
          </div>
          <div class="audit-actions">
            <button
              class="button secondary"
              :disabled="busy || !data.config.keyConfigured"
              @click="checkConnection"
            >
              Test verbinding</button
            ><button
              class="button secondary"
              :disabled="busy"
              @click="
                act(
                  '/ai/models/refresh',
                  'POST',
                  {},
                  'Catalogus ververst zonder modelgeneratie.',
                )
              "
            >
              Modellen ophalen
            </button>
          </div>
        </div>
        <div class="portfolio-form">
          <p>
            Mock gebruikt een lokale fixturecatalogus. Live haalt prijzen en
            mogelijkheden dynamisch op. Automatische selectie gebruikt
            capabilities en taakcomplexiteit als heuristiek, geen bewezen
            kwaliteitsranglijst. Gratis fallback blijft beperkt tot andere
            gecontroleerde gratis modellen.
          </p>
          <div class="form-row">
            <label
              >Zoek model<input
                v-model="modelSearch"
                placeholder="Modelnaam of ID" /></label
            ><label class="consent-label"
              ><input v-model="showPaid" type="checkbox" />Toon ook
              betaalde/onbekende modellen ter informatie</label
            >
          </div>
        </div>
        <div class="table-scroll ai-model-table">
          <table>
            <thead>
              <tr>
                <th>Model</th>
                <th>Prijs / token (USD)</th>
                <th>Mogelijkheden</th>
                <th>Beleid</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in visibleModels.slice(0, 40)" :key="m.id">
                <td>
                  {{ m.name }}<span class="subline">{{ m.id }}</span>
                </td>
                <td>
                  in {{ m.pricing.prompt ?? "?"
                  }}<span class="subline"
                    >out {{ m.pricing.completion ?? "?" }} · request
                    {{ m.pricing.request ?? "—" }}</span
                  >
                </td>
                <td>
                  {{ m.contextLength.toLocaleString() }} context<span
                    class="subline"
                    >{{ m.outputModalities.join(", ") }} ·
                    {{
                      m.supportedParameters.includes("reasoning")
                        ? "reasoning"
                        : "standaard"
                    }}</span
                  >
                </td>
                <td>
                  <span
                    class="status-pill"
                    :class="m.isFree ? 'paid' : 'paused'"
                    >{{
                      m.isFree
                        ? "Gratis gecontroleerd"
                        : "Geblokkeerd voor uitvoering"
                    }}</span
                  >
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="!visibleModels.length" class="portfolio-footnote">
            Haal eerst de catalogus op. Geen modelbeschikbaarheid
            veronderstellen.
          </p>
        </div>
        <p class="portfolio-footnote" v-if="visibleModels.length > 40">
          Toont eerste 40 matches; verfijn je zoekopdracht.
        </p>
      </section>
      <div class="portfolio-two-columns">
        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>Modeltoewijzing per rol</h2>
              <p>
                Alleen Sales heeft nu een conceptworkflow; andere rollen zijn
                configuratiefundament.
              </p>
            </div>
          </div>
          <form class="portfolio-form" @submit.prevent="saveAssignment">
            <label
              >Agentrol<select v-model="assignment.agentId" @change="pickAgent">
                <option v-for="a in data.agents" :key="a.id" :value="a.id">
                  {{ a.name }} ·
                  {{
                    a.implemented
                      ? "workflow beschikbaar"
                      : "nog niet geïmplementeerd"
                  }}
                </option>
              </select></label
            ><label
              >Primair model<select v-model="assignment.primaryModel">
                <option value="">Automatisch · capabilityheuristiek</option>
                <option v-for="m in freeModels" :key="m.id" :value="m.id">
                  {{ m.name }}
                </option>
              </select></label
            ><label
              >Gratis fallback<select v-model="assignment.fallbackModel">
                <option value="">Geen expliciete fallback</option>
                <option
                  v-for="m in freeModels.filter(
                    (m) => m.id !== assignment.primaryModel,
                  )"
                  :key="m.id"
                  :value="m.id"
                >
                  {{ m.name }}
                </option>
              </select></label
            ><label class="consent-label"
              ><input v-model="assignment.enabled" type="checkbox" />Rol
              ingeschakeld binnen geïmplementeerde workflows</label
            ><button class="button primary" :disabled="busy">
              Toewijzing opslaan
            </button>
          </form>
        </section>
        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>Budgetten & lusgrenzen</h2>
              <p>
                UTC-dag/maand · alleen aanscherpen tot de lokale .env-bovengrens
              </p>
            </div>
          </div>
          <form
            class="portfolio-form"
            @submit.prevent="
              act(
                '/ai/limits',
                'PATCH',
                Object.fromEntries(
                  Object.entries(limits).map(([k, v]) => [k, Number(v)]),
                ),
                'Limieten opgeslagen; geen betaalbevoegdheid toegevoegd.',
              )
            "
          >
            <p>
              Dagbudget {{ usd(data.limits.dailyBudgetMicros) }} · maandbudget
              {{ usd(data.limits.monthlyBudgetMicros) }}. Budgetten stel je in
              .env in; een hoger bedrag activeert geen betaalde modellen.
              Onzeker verbruik blokkeert vervolgwerk tot reconciliatie.
            </p>
            <div class="form-row">
              <label
                >Pogingen / dag<input
                  v-model="limits.maxRequestsPerDay"
                  type="number"
                  min="1"
                  :max="data.config.maxRequestsPerDay"
                  required /></label
              ><label
                >Pogingen / taak<input
                  v-model="limits.maxRequestsPerTask"
                  type="number"
                  min="1"
                  :max="data.config.maxRequestsPerTask"
                  required
              /></label>
            </div>
            <div class="form-row">
              <label
                >Iteraties / taak<input
                  v-model="limits.maxIterationsPerTask"
                  type="number"
                  min="1"
                  :max="data.config.maxIterationsPerTask"
                  required /></label
              ><label
                >Max. outputtokens<input
                  v-model="limits.maxOutputTokens"
                  type="number"
                  min="64"
                  :max="data.config.maxOutputTokens"
                  required
              /></label>
            </div>
            <button class="button secondary" :disabled="busy">
              Limieten opslaan
            </button>
          </form>
        </section>
      </div>
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>Eerste zakelijke workflow: behoefte → intern pilotvoorstel</h2>
            <p>
              Eerst aangeleverd bewijs en afgebakende scope; geen agent die
              klanten verzint of benadert.
            </p>
          </div>
        </div>
        <form class="portfolio-form" @submit.prevent="run">
          <div class="form-row">
            <label
              >Experiment<select
                v-model="form.experimentId"
                @change="form.evidenceIds = []"
              >
                <option
                  v-for="e in data.experiments"
                  :key="e.id"
                  :value="e.id"
                  :disabled="e.id !== 'feed-quality'"
                >
                  {{ e.name }} · {{ e.stage }}
                </option>
              </select></label
            ><label
              >Dataclassificatie<select v-model="form.privacy">
                <option value="synthetic">
                  Synthetisch · geen echte klant
                </option>
                <option value="public">Openbare zakelijke context</option>
              </select></label
            >
          </div>
          <label
            >Vastgestelde behoefte / onzekerheden<textarea
              v-model="form.need"
              rows="3"
              required
              maxlength="1200"
            ></textarea></label
          ><label
            >Gebruikte bewijsrecords<select
              v-model="form.evidenceIds"
              multiple
              required
              aria-label="Bewijsrecords voor pilotvoorstel"
            >
              <option v-for="e in availableEvidence" :key="e.id" :value="e.id">
                {{ e.kind }} · {{ e.note.slice(0, 140) }}
              </option>
            </select></label
          >
          <p>
            Geen geschikt echt signaal? Registreer het eerst bij het experiment.
            De synthetische fixture blijft buiten het zakelijke bewijs- en
            omzetregister. Prijs €39 is een hypothese voor de feedpilot, geen
            geaccepteerde offerte.
          </p>
          <label
            >Taakcomplexiteit<select v-model="form.complexity">
              <option value="simple">Eenvoudig concept</option>
              <option value="complex">
                Complexer concept · capability-escalatie
              </option>
            </select></label
          ><label class="consent-label"
            ><input v-model="acknowledged" type="checkbox" required />Alleen
            geselecteerde openbare/synthetische gegevens mogen naar de
            ingestelde gateway. Geen klantmail, persoonsgegevens, commerciële
            geheimen of credentials.</label
          ><button
            class="button primary"
            :disabled="
              busy ||
              data.emergencyStop ||
              !acknowledged ||
              !data.agents.find((a) => a.id === 'sales')?.enabled
            "
          >
            {{ busy ? "Begrensde taak bezig…" : "Genereer intern concept" }}
          </button>
          <p v-if="busy">
            De taak kan even duren. De AI-noodstop blijft beschikbaar. Start
            geen dubbele taak als de browser de verbinding verliest.
          </p>
        </form>
      </section>
      <section class="panel ai-approvals">
        <div class="panel-heading">
          <div>
            <h2>Eigenaarreview · {{ pending.length }} open</h2>
            <p>
              Goedkeuring geldt uitsluitend voor de exacte interne
              conceptversie. Zij machtigt geen verzending, contract, uitgave of
              eindlevering.
            </p>
          </div>
        </div>
        <p v-if="!data.tasks.some((t) => t.brief)" class="portfolio-footnote">
          Nog geen concepten. Geen gefingeerde commerciële activiteit.
        </p>
        <article
          v-for="t in data.tasks.filter((t) => t.brief)"
          :key="t.id"
          class="ai-draft"
        >
          <div class="experiment-top">
            <strong>{{ t.brief.summary }}</strong><span class="status-pill"
              >{{ t.mode }} · {{ t.status }}</span
            >
          </div>
          <p>{{ t.brief.need }}</p>
          <h3>Voorgestelde levering</h3>
          <ul>
            <li v-for="v in t.brief.deliverables" :key="v">{{ v }}</li>
          </ul>
          <h3>Uitsluitingen</h3>
          <ul>
            <li v-for="v in t.brief.exclusions" :key="v">{{ v }}</li>
          </ul>
          <h3>Open vragen</h3>
          <ul>
            <li v-for="v in t.brief.questions" :key="v">{{ v }}</li>
          </ul>
          <p>{{ t.brief.nextStep }}</p>
          <p class="subline">
            Model {{ t.modelId }} · taak {{ t.id }} · bewijs
            {{ t.brief.evidenceIds.join(", ") }}
          </p>
          <div
            v-if="
              data.approvals.find((a) => a.id === t.approvalId)?.status ===
              'pending'
            "
            class="portfolio-form"
          >
            <label
              >Reviewnotitie<input
                v-model="reviewNote"
                maxlength="500"
                placeholder="Wat is gecontroleerd en wat blijft onbekend?"
            /></label>
            <div class="audit-actions">
              <button
                class="button secondary"
                :disabled="busy || !reviewNote.trim()"
                @click="
                  act(
                    `/ai/approvals/${t.approvalId}`,
                    'POST',
                    { decision: 'approved', note: reviewNote },
                    'Intern concept beoordeeld; geen externe uitvoering.',
                  )
                "
              >
                Intern concept goedkeuren</button
              ><button
                class="button secondary"
                :disabled="busy || !reviewNote.trim()"
                @click="
                  act(
                    `/ai/approvals/${t.approvalId}`,
                    'POST',
                    { decision: 'rejected', note: reviewNote },
                    'Concept afgewezen.',
                  )
                "
              >
                Afwijzen
              </button>
            </div>
          </div>
          <button class="button secondary" @click="exportDraft(t)">
            Concept downloaden
          </button>
        </article>
      </section>
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>AI-activiteit en kosten per poging</h2>
            <p>
              Mock en live apart. Geen ruwe prompts, providerfoutteksten of
              sleutels in de uitvoeringslog.
            </p>
          </div>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Taak / agent / stroom</th>
                <th>Model / status</th>
                <th>Tokens in / uit</th>
                <th>Gemeten kosten USD</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in data.attempts.slice(0, 30)" :key="a.id">
                <td>
                  {{ a.agentId }} · {{ a.experimentId
                  }}<span class="subline">{{ a.taskId }}</span>
                </td>
                <td>
                  {{ a.modelId
                  }}<span class="subline">{{ a.mode }} · {{ a.status }}</span>
                </td>
                <td>
                  {{ a.usage?.inputTokens ?? "?" }} /
                  {{ a.usage?.outputTokens ?? "?" }}
                </td>
                <td>
                  {{
                    a.usage ? usd(a.usage.costMicros) : "Onbekend · geblokkeerd"
                  }}
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="!data.attempts.length" class="portfolio-footnote">
            Nog geen modelpogingen uitgevoerd.
          </p>
        </div>
        <p class="portfolio-footnote">
          Onzekere kosten moeten eerst met providergegevens worden
          gereconcilieerd via de API; zie de AI-setupdocumentatie. Noodstop
          hervatten heft deze controle niet op.
        </p>
      </section>
    </template>
    <p v-else-if="!error" class="page-loading">AI-configuratie laden…</p>
  </div>
</template>
