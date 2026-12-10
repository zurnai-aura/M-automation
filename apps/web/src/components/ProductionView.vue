<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import { request } from "../api.js";
const data = ref(null),
  error = ref(""),
  busy = ref(false),
  feedback = ref(
    "Maak de introductie korter en leg in de FAQ duidelijk uit hoe een kennismaking verloopt.",
  ),
  cta = ref("Plan een kennismaking"),
  reviewNote = ref("");
const newId = () => crypto.randomUUID();
let timer;
async function load() {
  try {
    data.value = await request("/production");
  } catch (e) {
    error.value = e.message;
  }
}
async function act(path, body) {
  busy.value = true;
  error.value = "";
  try {
    await request(path, "POST", body);
    await load();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
const run = (p) =>
  data.value?.runs.find((r) => r.id === p.latestRunId) ||
  data.value?.runs.find((r) => r.projectId === p.id);
const running = () =>
  data.value?.runs.some((r) => ["queued", "running"].includes(r.status));
async function download(p) {
  try {
    const bundle = await request(`/production/projects/${p.id}/source`);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `website-${p.id}-revision-${p.currentRevision}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    error.value = e.message;
  }
}
onMounted(() => {
  load();
  timer = setInterval(load, 5000);
});
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <section class="production" v-if="data">
    <header>
      <span class="eyebrow">PRODUCTIE · BEGRENSD EXPERIMENT</span>
      <h2>Van briefing naar werkende website</h2>
      <p>
        AI schrijft echte bronbestanden. Een vaste renderer bouwt vier pagina’s;
        de engine voert tests uit en bewaart een Git-revisie. Elke oplevering
        wacht op jouw beoordeling.
      </p>
    </header>
    <p class="notice">
      Alleen fictieve klantbriefings. Geen vrije shell, externe publicatie,
      nieuwe dependencies of betaald AI-gebruik. Dit bewijst een beperkte
      websiteworkflow; commerciële lancering blijft geblokkeerd.
    </p>
    <p v-if="error" role="alert" class="notice error">{{ error }}</p>
    <div class="controls">
      <button
        :disabled="
          busy || running() || !data.meta.enabled || data.emergencyStop
        "
        @click="
          act('/production/projects', {
            brief: data.syntheticBrief,
            requestId: newId(),
          })
        "
      >
        Bouw synthetische website</button
      ><button
        class="secondary"
        :disabled="busy"
        @click="
          act('/production/stop', {
            stopped: !data.emergencyStop,
            reason: 'Handmatige bediening door eigenaar',
          })
        "
      >
        {{ data.emergencyStop ? "Productie hervatten" : "Noodstop productie" }}
      </button>
    </div>
    <p class="muted">
      Database:
      {{
        data.meta.authenticatedDatabase
          ? "authenticatie vereist"
          : "niet beveiligd voor productie"
      }}
      · Lokale fallback:
      {{
        data.meta.localFallbackApproved ? data.meta.localModel : "uitgeschakeld"
      }}
      · {{ data.projects.length }} projecten
    </p>
    <article
      v-for="p in data.projects.slice().reverse()"
      :key="p.id"
      class="project"
    >
      <h3>
        {{ p.brief.brand }}
        <small>· revisie {{ p.currentRevision || "in uitvoering" }}</small>
      </h3>
      <p>
        <strong>{{ p.status }}</strong> · {{ run(p)?.stage }}
      </p>
      <p v-if="run(p)?.error" role="alert" class="error">{{ run(p).error }}</p>
      <dl v-if="run(p)">
        <div>
          <dt>Model</dt>
          <dd>
            {{ run(p).provider || "nog niet geselecteerd" }} ·
            {{ run(p).modelId || "—" }}
          </dd>
        </div>
        <div>
          <dt>Uitvoering</dt>
          <dd>
            {{
              run(p).elapsedMs
                ? (run(p).elapsedMs / 1000).toFixed(1) + " sec"
                : "bezig / nog niet gemeten"
            }}
          </dd>
        </div>
        <div>
          <dt>AI-kosten (USD)</dt>
          <dd>
            {{
              run(p).costMicrosUsd === undefined
                ? "nog niet vastgesteld"
                : "$" + (run(p).costMicrosUsd / 1000000).toFixed(6)
            }}; lokale stroom en hardware niet gemeten
          </dd>
        </div>
        <div>
          <dt>Tokens</dt>
          <dd>
            {{ run(p).inputTokens ?? "—" }} invoer ·
            {{ run(p).outputTokens ?? "—" }} uitvoer
          </dd>
        </div>
        <div>
          <dt>Controles</dt>
          <dd>
            {{
              run(p)
                .checks.map(
                  (c) => c.action + ": " + (c.passed ? "geslaagd" : "mislukt"),
                )
                .join(" · ") || "nog niet uitgevoerd"
            }}
          </dd>
        </div>
      </dl>
      <p v-if="p.previewUrl">
        <a :href="p.previewUrl" target="_blank" rel="noreferrer"
          >Open privépreview ↗</a
        >
      </p>
      <p v-if="p.sourceDirectory" class="source">
        Bronproject: {{ p.sourceDirectory }}
      </p>
      <details v-if="run(p)">
        <summary>Uitvoeringslog en testresultaten</summary>
        <ol>
          <li v-for="e in run(p).events" :key="e.at + e.stage">
            {{ e.at }} · {{ e.stage }}
          </li>
        </ol>
        <pre v-for="c in run(p).checks" :key="c.action">{{ c.output }}</pre>
      </details>
      <div v-if="p.currentRevision" class="revision">
        <h4>Feedback verwerken</h4>
        <label
          >Feedback voor het fictieve project<textarea
            v-model="feedback"
            maxlength="800"
          ></textarea></label
        ><label>Nieuwe knoptekst<input v-model="cta" maxlength="60" /></label
        ><button
          :disabled="busy || running() || data.emergencyStop"
          @click="
            act('/production/projects/' + p.id + '/revise', {
              feedback,
              cta,
              requestId: newId(),
            })
          "
        >
          Maak en test nieuwe revisie
        </button>
        <h4>Beoordeling eigenaar</h4>
        <p>
          Controleer ontwerp, mobiel gedrag en functionaliteit in de preview.
          Goedkeuring bindt aan de exacte bestandshashes en staat export toe;
          dit geeft geen toestemming om de dienst te verkopen.
        </p>
        <label
          >Beoordelingsnotitie<textarea
            v-model="reviewNote"
            maxlength="1000"
            placeholder="Leg vast wat je daadwerkelijk hebt gecontroleerd"
          ></textarea>
        </label>
        <div class="controls">
          <button
            :disabled="busy || running() || !reviewNote.trim()"
            @click="
              act('/production/projects/' + p.id + '/review', {
                decision: 'approved',
                manifestHash: p.manifestHash,
                note: reviewNote,
              })
            "
          >
            Keur deze oplevering goed</button
          ><button
            class="secondary"
            :disabled="busy || !reviewNote.trim()"
            @click="
              act('/production/projects/' + p.id + '/review', {
                decision: 'rejected',
                manifestHash: p.manifestHash,
                note: reviewNote,
              })
            "
          >
            Afwijzen</button
          ><button
            class="secondary"
            v-if="p.deliveryApproved"
            @click="download(p)"
          >
            Download bronbundel (JSON)
          </button>
        </div>
      </div>
    </article>
  </section>
  <p v-else>{{ error || "Productie laden…" }}</p>
</template>
<style scoped>
.production {
  max-width: 1060px;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 1.6px;
  color: #527566;
  font-weight: 700;
}
h2 {
  font-size: 30px;
  margin: 12px 0;
}
header p,
.notice,
.revision p {
  line-height: 1.65;
  max-width: 850px;
}
.notice {
  padding: 16px;
  background: #f4f1e8;
  border: 1px solid #e1dbc9;
  border-radius: 12px;
}
.error {
  color: #a52c31;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 16px 0;
}
button {
  background: #193e32;
  color: white;
  border: 1px solid #193e32;
  padding: 11px 16px;
  border-radius: 8px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.secondary {
  background: white;
  color: #193e32;
}
.muted,
small {
  color: #6b756e;
}
small {
  font-size: 14px;
}
.project {
  background: #fff;
  border: 1px solid #dde4de;
  border-radius: 16px;
  padding: 24px;
  margin-top: 24px;
}
.project h3 {
  margin-top: 0;
}
dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
dt {
  font-size: 12px;
  color: #6b756e;
}
dd {
  margin: 5px 0;
  overflow-wrap: anywhere;
}
.source {
  font-size: 12px;
  overflow-wrap: anywhere;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 12px;
  background: #f5f7f5;
  padding: 16px;
  max-height: 300px;
  overflow: auto;
}
.revision {
  border-top: 1px solid #e2e8e2;
  margin-top: 24px;
  padding-top: 8px;
}
label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin: 14px 0;
}
input,
textarea {
  display: block;
  width: 100%;
  max-width: 680px;
  margin-top: 6px;
  border: 1px solid #c9d4cd;
  border-radius: 8px;
  padding: 10px;
  font: inherit;
  box-sizing: border-box;
}
textarea {
  min-height: 75px;
}
a {
  color: #23624b;
  font-weight: 600;
}
summary {
  cursor: pointer;
}
@media (max-width: 650px) {
  dl {
    grid-template-columns: 1fr;
  }
  .project {
    padding: 16px;
  }
  h2 {
    font-size: 25px;
  }
}
</style>
