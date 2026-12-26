<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import { request } from "../api.js";
const ownerKey = ref("");
const visualReview = ref("detail");
const freeDesign = ref(false),
  photo = ref("none"),
  audit = ref(true);
const design = ref({
  name: "",
  industry: "",
  headline: "",
  style: "",
  palette: "",
  position: "",
  services: ["", "", ""],
  copy: {
    intro: "",
    story: "",
    firstService: "",
    secondService: "",
    thirdService: "",
  },
});
async function generateDesign() {
  const result = await act("/design", {
    brief: freeDesign.value
      ? { ...design.value, palette: "", position: "" }
      : design.value,
    ...(freeDesign.value && { freeDesign: true, image: photo.value }),
    visualReview: freeDesign.value ? audit.value : visualReview.value !== "off",
    compareConcepts: !freeDesign.value && visualReview.value === "concept",
    requestId: newId(),
  });
  if (result)
    notice.value =
      "Ontwerp gestart. De privépreview verschijnt na de browsercontrole.";
}
const data = ref(null),
  catalog = ref(null),
  error = ref(""),
  notice = ref(""),
  busy = ref(false),
  policyText = ref(""),
  note = ref(""),
  benchmark = ref("restaurant"),
  modelId = ref(""),
  gateway = ref("ollama"),
  privacy = ref("local-only");
let timer;
const newId = () => crypto.randomUUID();
const usd = (n) => "$" + ((n || 0) / 1e6).toFixed(6);
async function load() {
  try {
    data.value = await request("/ai/runtime");
    if (!policyText.value)
      policyText.value = JSON.stringify(
        data.value.policies.find((p) => p.id === data.value.activePolicyId)
          ?.policy || data.value.defaultPolicy,
        null,
        2,
      );
  } catch (e) {
    error.value = e.message;
  }
}
async function act(path, body) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    const r = await request(
      "/ai/runtime" + path,
      "POST",
      body,
      30000,
      ownerKey.value ? { Authorization: "Bearer " + ownerKey.value } : {},
    );
    await load();
    return r;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function draft() {
  try {
    const p = JSON.parse(policyText.value);
    await act("/policies", { policy: p, note: note.value });
  } catch {
    error.value = "Controleer de JSON van het beleid.";
  }
}
async function refresh() {
  catalog.value = await act("/catalog", {});
}
async function start(id, projectId, revision = false) {
  await act("/production", {
    benchmarkId: id,
    requestId: newId(),
    ...(projectId ? { projectId } : {}),
    revision,
    gateway: gateway.value,
    privacy: privacy.value,
    ...(modelId.value ? { modelId: modelId.value } : {}),
  });
}
onMounted(() => {
  load();
  timer = setInterval(load, 5000);
});
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <section class="runtime" v-if="data">
    <span class="eyebrow">GEDEELDE AI-INFRASTRUCTUUR</span>
    <h2>AI-beleid en maatwerkproductie</h2>
    <p>
      OpenRouter is de cloudgateway; Ollama is lokaal beschikbaar. Een
      goedgekeurd beleid bepaalt privacy, modellen, iteraties en uitgaven.
      Uitgaven worden vóór elke aanvraag gereserveerd. Een geslaagde build is
      geen commerciële lancering.
    </p>
    <p role="alert" v-if="error" class="error">{{ error }}</p>
    <p v-if="notice">{{ notice }}</p>
    <div class="bar">
      <span
        >{{ data.emergencyStop ? "NOODSTOP ACTIEF" : "Runtime beschikbaar" }} ·
        vastgelegd + gereserveerd:
        {{ usd(data.committedAndReservedMicros) }}</span
      ><button
        class="secondary"
        :disabled="busy"
        @click="
          act('/stop', {
            stopped: !data.emergencyStop,
            reason: 'Bediening door eigenaar',
          })
        "
      >
        {{ data.emergencyStop ? "Hervatten" : "AI-noodstop" }}
      </button>
    </div>
    <details>
      <summary>Privacy, budgetten en eigenaarstoestemming</summary>
      <p>
        Bedragen zijn gehele microdollars (1 USD = 1.000.000). Betaald gebruik
        vereist positieve algemene, dag-, maand-, uitvoerings- én
        project-/automationbudgetten. Bewaring bij Standard vereist specifiek
        beoordeelde provider-endpoints. Confidential vereist goedgekeurde
        waarborgen. Local only gaat nooit naar de cloud.
      </p>
      <label
        >Lokale eigenaarsleutel (alleen voor goedkeuren; niet opgeslagen)<input
          type="password"
          v-model="ownerKey"
          autocomplete="off"
          placeholder=".local/owner-auth/key" /></label
      ><label
        >Beleid (JSON)<textarea
          class="code"
          v-model="policyText"
          rows="20"
        ></textarea></label
      ><label
        >Reden / goedkeuringsnotitie<input
          v-model="note"
          maxlength="1000" /></label
      ><button :disabled="busy || !note.trim()" @click="draft">
        Bewaar nieuw beleidsconcept
      </button>
      <article v-for="p in data.policies.slice(0, 5)" :key="p.id">
        <strong
          >{{ p.status }}
          {{ p.id === data.activePolicyId ? "· ACTIEF" : "" }}</strong
        >
        <p>
          Betaald:
          {{
            p.policy.paidEnabled ? "toegestaan binnen budget" : "uitgeschakeld"
          }}
          · gateways: {{ p.policy.gateways.join(", ") }} · totaalbudget
          {{ usd(p.policy.budgets.globalMicros) }} · maximaal
          {{ p.policy.limits.maxSteps }} stappen
        </p>
        <details>
          <summary>Exact concept bekijken</summary>
          <pre>{{ JSON.stringify(p.policy, null, 2) }}</pre>
          <code>{{ p.hash }}</code>
        </details>
        <button
          v-if="p.status === 'draft'"
          :disabled="busy || !note.trim()"
          @click="act('/policies/' + p.id + '/approve', { hash: p.hash, note })"
        >
          Keur dit exacte beleid goed
        </button>
      </article>
    </details>
    <details>
      <summary>Modellen en actuele mogelijkheden</summary>
      <button :disabled="busy" @click="refresh">
        Haal actuele modelcatalogus op
      </button>
      <p v-if="catalog">
        {{ catalog.models.length }} modellen · {{ catalog.errors.join(" · ") }}.
        Media is zichtbaar in de catalogus; deze uitvoerder verwerkt voorlopig
        tekst en clientcode.
      </p>
      <div class="table" v-if="catalog">
        <table>
          <thead>
            <tr>
              <th>Model</th>
              <th>Gateway</th>
              <th>Context</th>
              <th>Modaliteiten</th>
              <th>Prijs / token</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in catalog.models" :key="m.gateway + m.id">
              <td>{{ m.id }}</td>
              <td>{{ m.gateway }}</td>
              <td>{{ m.contextLength }}</td>
              <td>
                {{ m.inputModalities.join(",") }} →
                {{ m.outputModalities.join(",") }}
              </td>
              <td>{{ m.pricing.prompt }} / {{ m.pricing.completion }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
    <article>
      <h3>Website uit een briefing</h3>
      <p>
        Gebruik fictieve bedrijfsgegevens. De engine controleert vier
        schermbreedtes.
      </p>
      <form @submit.prevent="generateDesign">
        <label
          >Ontwerpmethode<select v-model="freeDesign">
            <option :value="false">Ontwerp met componenten</option>
            <option :value="true">Vrije HTML en CSS</option>
          </select></label
        >
        <template v-if="freeDesign">
          <p>
            Het lokale model schrijft de pagina en de CSS. Beschrijf de
            compositie, kleuren en typografie in de briefing. Het menu en het
            testformulier gebruiken vaste lokale interacties.
          </p>
          <label
            >Beeld<select v-model="photo">
              <option value="none">Zonder foto</option>
              <option value="architecture">Architectuur</option>
              <option value="floral">Boeket</option>
            </select></label
          >
        </template>
        <div class="inputs">
          <label
            >Bedrijfsnaam<input
              v-model.trim="design.name"
              required
              maxlength="40"
          /></label>
          <label
            >Sector en plaats<input
              v-model.trim="design.industry"
              required
              maxlength="65"
          /></label>
          <label
            >Hoofdtitel<input
              v-model.trim="design.headline"
              required
              maxlength="72"
          /></label>
          <label v-if="!freeDesign"
            >Kleurenpalet<select v-model="design.palette">
              <option value="">Laat de AI kiezen</option>
              <option value="ink">Neutraal</option>
              <option value="moss">Donkergroen</option>
              <option value="cobalt">Kobaltblauw</option>
              <option value="clay">Terracotta</option>
              <option value="blush">Roze</option>
            </select></label
          >
          <label v-if="!freeDesign"
            >Foto op desktop (indien aanwezig)<select v-model="design.position">
              <option value="">Laat de AI kiezen</option>
              <option value="beside">Naast de tekst</option>
              <option value="wide">Breed onder de tekst</option>
            </select></label
          >
          <label v-for="(_, index) in design.services" :key="index"
            >Dienst {{ index + 1
            }}<input
              v-model.trim="design.services[index]"
              required
              maxlength="45"
          /></label>
        </div>
        <label
          >Doelgroep en uitstraling<textarea
            v-model.trim="design.style"
            required
            maxlength="350"
            rows="3"
            placeholder="Voor wie is de website bedoeld? Welke sfeer past bij het bedrijf?"
          ></textarea>
        </label>
        <details>
          <summary>Eigen teksten gebruiken (optioneel)</summary>
          <label
            >Introductie<input v-model.trim="design.copy.intro" maxlength="200"
          /></label>
          <label
            >Over het bedrijf<textarea
              v-model.trim="design.copy.story"
              maxlength="400"
            ></textarea>
          </label>
          <label
            v-for="(key, i) in [
              'firstService',
              'secondService',
              'thirdService',
            ]"
            :key="key"
            >Uitleg bij {{ design.services[i] || "dienst " + (i + 1)
            }}<input v-model.trim="design.copy[key]" maxlength="200"
          /></label>
        </details>
        <label v-if="freeDesign"
          ><input type="checkbox" v-model="audit" />Lokale beeldkritiek na de
          browsercontrole</label
        >
        <label v-else
          >Lokale beeldcontrole
          <select v-model="visualReview">
            <option value="off">Alleen browsercontroles</option>
            <option value="detail">Eén detail verbeteren</option>
            <option value="concept">Twee ontwerpconcepten vergelijken</option>
          </select>
        </label>
        <small v-if="!freeDesign && visualReview !== 'off'"
          >Maximaal {{ visualReview === "concept" ? "drie" : "twee" }} extra
          lokale modelaanroepen.</small
        >
        <button
          :disabled="
            busy ||
            data.emergencyStop ||
            !data.activePolicyId ||
            data.tasks.some((t) => ['queued', 'running'].includes(t.status))
          "
        >
          Ontwerp en controleer website
        </button>
      </form>
    </article>
    <article>
      <h3>Maatwerkbenchmarks</h3>
      <p>
        AI schrijft eigen HTML, CSS en JavaScript. De engine controleert syntax,
        bouwt het project en test contact, navigatie, mobiele weergave en
        prijsberekening met Chromium. Geen gegenereerde servercode,
        dependency-installatie, e-mail of openbare publicatie.
      </p>
      <div class="inputs">
        <label
          >Briefing<select v-model="benchmark">
            <option v-for="b in data.briefs" :value="b.id" :key="b.id">
              {{ b.name }}
            </option>
          </select></label
        ><label
          >Gateway<select v-model="gateway">
            <option value="ollama">Ollama</option>
            <option value="openrouter">OpenRouter</option>
          </select></label
        ><label
          >Privacy<select v-model="privacy">
            <option value="local-only">Local only</option>
            <option value="standard">Standard</option>
            <option value="confidential">Confidential</option>
          </select></label
        ><label>Model-ID (leeg = router)<input v-model="modelId" /></label>
      </div>
      <button
        :disabled="
          busy ||
          data.emergencyStop ||
          !data.activePolicyId ||
          data.tasks.some((t) => ['queued', 'running'].includes(t.status))
        "
        @click="start(benchmark)"
      >
        Produceer synthetisch maatwerkproject
      </button>
    </article>
    <article v-for="p in data.projects.slice().reverse()" :key="p.id">
      <h3>
        {{ p.brief.name }} · revisie
        {{ p.currentRevision || "nog niet geslaagd" }}
      </h3>
      <p>
        {{ p.status }} ·
        {{ p.qa?.checks.filter((c) => c.passed).length || 0 }} browserchecks
        geslaagd
      </p>
      <a
        v-if="p.previewUrl"
        :href="p.previewUrl"
        target="_blank"
        rel="noreferrer"
        >Open privépreview ↗</a
      >
      <p class="code">{{ p.sourceDirectory }}</p>
      <p v-if="p.qa?.rewritten">
        Dienstteksten herschreven en opnieuw gecontroleerd.
      </p>
      <p v-if="p.qa?.adjustments">
        Automatisch aangepast en opnieuw getest na
        {{ p.qa.adjustments.before.length }} meetproblemen.
      </p>
      <button
        v-if="!['design', 'free'].includes(p.brief.id)"
        :disabled="
          busy ||
          data.emergencyStop ||
          !p.currentRevision ||
          data.tasks.some((t) => ['queued', 'running'].includes(t.status))
        "
        @click="start(p.brief.id, p.id, true)"
      >
        Verwerk benchmarkrevisie
      </button>
      <button
        v-else-if="p.brief.id === 'design' && p.currentRevision"
        :disabled="
          busy ||
          data.emergencyStop ||
          !data.activePolicyId ||
          data.tasks.some((t) => ['queued', 'running'].includes(t.status))
        "
        @click="act('/design', { requestId: newId(), reviewProjectId: p.id })"
      >
        Beoordeel en verbeter ontwerp
      </button>
      <button
        v-if="p.brief.id === 'design' && p.currentRevision"
        :disabled="
          busy ||
          data.emergencyStop ||
          !data.activePolicyId ||
          data.tasks.some((t) => ['queued', 'running'].includes(t.status))
        "
        @click="
          act('/design', {
            requestId: newId(),
            reviewProjectId: p.id,
            compareConcepts: true,
          })
        "
      >
        Vergelijk met een nieuw concept (max. 3 lokale aanroepen)
      </button>
      <button
        v-if="p.brief.id === 'free' && p.currentRevision"
        :disabled="
          busy ||
          data.emergencyStop ||
          !data.activePolicyId ||
          data.tasks.some((t) => ['queued', 'running'].includes(t.status))
        "
        @click="act('/design', { requestId: newId(), reviewProjectId: p.id })"
      >
        Opnieuw testen en herstellen zonder AI
      </button>
      <p v-if="p.qa?.auditSkipped">
        Geen modelstap meer beschikbaar voor de beeldkritiek. Handmatige
        controle nodig.
      </p>
      <div v-if="p.qa?.visualReview">
        <h4>Visuele beoordeling · {{ p.qa.visualReview.critique.model }}</h4>
        <p>{{ p.qa.visualReview.critique.observation }}</p>
        <p v-if="p.previewUrl && p.qa.visualReview.after">
          <a
            :href="p.previewUrl.replace(/index[.]html$/, 'before.jpg')"
            target="_blank"
            rel="noreferrer"
            >Origineel ↗</a
          >
          ·
          <a
            :href="p.previewUrl.replace(/index[.]html$/, 'candidate.jpg')"
            target="_blank"
            rel="noreferrer"
            >Alternatief ↗</a
          >
        </p>
        <p v-if="p.qa.visualReview.comparison?.skipped === 'step-limit'">
          Geen modelstap meer beschikbaar voor de tweede vergelijking.
        </p>
        <p
          v-else-if="
            p.qa.visualReview.comparison?.skipped === 'ambiguous-layout'
          "
        >
          De gemeten indelingen verschillen onvoldoende.
        </p>
        <p v-else-if="p.qa.visualReview.comparison?.layoutVerified === false">
          De AI herkende de indeling van de diensten niet betrouwbaar. De
          voorkeur is genegeerd.
        </p>
        <p v-else-if="p.qa.visualReview.comparison?.consistent === false">
          De voorkeur veranderde bij het omwisselen van de ontwerpen.
        </p>
        <p v-else-if="p.qa.visualReview.comparison?.reverse">
          De indeling en voorkeur zijn in beide volgordes bevestigd.
        </p>
        <p v-if="p.qa.visualReview.candidatePassed === false">
          Alternatief afgekeurd bij de technische controles.
        </p>
        <p v-if="p.qa.visualReview.comparison">
          {{ p.qa.visualReview.comparison.observation }}
        </p>
        <p v-if="p.brief.id === 'free'">
          Vrij ontwerp · controleer de beeldkritiek zelf voor oplevering.
        </p>
        <p v-else>
          {{
            p.qa.visualReview.selected === "candidate"
              ? "Aangepast ontwerp geselecteerd"
              : "Oorspronkelijk ontwerp behouden"
          }}
        </p>
      </div>
      <details v-if="p.qa">
        <summary>Onafhankelijke browserchecks</summary>
        <pre>{{ JSON.stringify(p.qa, null, 2) }}</pre>
      </details>
      <p>
        Finale eigenaarreview en commerciële lancering blijven afzonderlijke
        beslissingen. De bronmap bevat ook echte desktop- en mobiele
        screenshots.
      </p>
    </article>
    <details open>
      <summary>Persistente taken en activiteit</summary>
      <article v-for="t in data.tasks" :key="t.id">
        <strong>{{ t.brief.name }} · {{ t.status }}</strong>
        <p>{{ t.error }}</p>
        <p v-if="t.metrics">
          {{ (t.elapsedMs / 1000).toFixed(1) }} sec ·
          {{ t.metrics.calls }} aanvragen ·
          {{ usd(t.metrics.costMicros) }} API-kosten ·
          {{ t.metrics.outputTokens }} uitvoertokens. Stroom, hardware en
          engineering niet gemeten.
        </p>
        <details>
          <summary>Uitvoeringslog</summary>
          <pre>{{ JSON.stringify(t.events, null, 2) }}</pre>
        </details>
      </article>
    </details>
  </section>
  <p v-else>{{ error || "AI-runtime laden…" }}</p>
</template>
<style scoped>
.runtime {
  max-width: 1100px;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 1.5px;
  color: #527566;
  font-weight: 700;
}
h2 {
  font-size: 28px;
}
p {
  line-height: 1.65;
}
article,
details {
  padding: 18px;
  border: 1px solid #dce5df;
  border-radius: 12px;
  background: white;
  margin: 16px 0;
}
article details {
  padding: 12px;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
.error {
  color: #a52c31;
}
.bar,
.inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
}
.bar {
  justify-content: space-between;
  padding: 15px;
  background: #edf3ee;
  border-radius: 10px;
}
label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin: 12px 0;
}
input,
select,
textarea {
  display: block;
  margin-top: 6px;
  border: 1px solid #cbd6ce;
  border-radius: 7px;
  padding: 10px;
  max-width: 100%;
  box-sizing: border-box;
  font: inherit;
}
textarea {
  width: 100%;
}
.code,
pre,
code {
  font: 12px/1.6 monospace;
  overflow-wrap: anywhere;
}
pre {
  white-space: pre-wrap;
  max-height: 400px;
  overflow: auto;
  background: #f5f7f5;
  padding: 12px;
}
button {
  padding: 10px 14px;
  border: 1px solid #193e32;
  background: #193e32;
  color: white;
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
.table {
  overflow: auto;
  max-height: 450px;
}
table {
  border-collapse: collapse;
  font-size: 12px;
  width: 100%;
}
td,
th {
  text-align: left;
  padding: 9px;
  border-bottom: 1px solid #e4e9e5;
}
a {
  color: #235c45;
}
</style>
