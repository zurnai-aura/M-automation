<script setup>
import { ref, computed, onMounted } from "vue";
import { request } from "../api.js";
const data = ref(null),
  error = ref(""),
  notice = ref(""),
  busy = ref(false),
  selectedId = ref(""),
  search = ref("");
const discovery = ref({
  country: "BE",
  region: "",
  language: "nl",
  serviceIds: ["website", "automation", "software"],
  limit: 10,
});
const manual = ref({
  companyName: "",
  website: "",
  country: "BE",
  language: "nl",
  sourceUrl: "",
  need: "",
  serviceId: "website",
  sourceType: "inbound",
});
const qualification = ref({
  fit: "review-required",
  note: "",
  nextAction: "",
  serviceId: "website",
  conversionStatus: "new",
  estimatedProjectValueCents: null,
  estimateBasis: "",
});
const contact = ref({
  method: "procurement-portal",
  basis: "",
  evidenceRef: "",
  countryRuleReviewed: false,
});
const kind = ref("sample-report"),
  reviewNote = ref(""),
  optOutReason = ref("");
const time = ref({ minutes: 30, category: "preparation", reference: "" });
const cash = ref({
  kind: "expense",
  amountCents: 0,
  reference: "",
  evidenceRef: "",
});
const communication = ref({
  direction: "inbound",
  method: "inbound-reply",
  note: "",
  evidenceRef: "",
  draftId: "",
});
const money = (cents) =>
  new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
const leads = computed(() =>
  (data.value?.leads || []).filter((l) =>
    `${l.companyName} ${l.need} ${l.serviceId}`
      .toLowerCase()
      .includes(search.value.toLowerCase()),
  ),
);
const lead = computed(() =>
  data.value?.leads.find((l) => l.id === selectedId.value),
);
const drafts = computed(() =>
  (data.value?.drafts || []).filter(
    (d) => d.leadId === selectedId.value && d.status !== "stale",
  ),
);
const measuredMinutes = computed(() =>
  (data.value?.timeEntries || [])
    .filter((e) => e.leadId === selectedId.value)
    .reduce((s, e) => s + e.minutes, 0),
);
function select(id) {
  selectedId.value = id;
  const l = lead.value;
  if (!l) return;
  qualification.value = {
    fit: l.fit,
    note: l.qualificationNote,
    nextAction: l.nextAction,
    serviceId: l.serviceId,
    conversionStatus:
      l.conversionStatus === "do-not-contact" ? "lost" : l.conversionStatus,
    estimatedProjectValueCents: l.estimatedProjectValueCents,
    estimateBasis: l.estimateBasis || "",
  };
  contact.value = {
    method: l.source.id === "ted" ? "procurement-portal" : "inbound-reply",
    basis: "",
    evidenceRef: l.documentsUrl || l.source.url,
    countryRuleReviewed: false,
  };
  reviewNote.value = "";
  optOutReason.value = "";
  communication.value = {
    direction: "inbound",
    method: "inbound-reply",
    note: "",
    evidenceRef: "",
    draftId: "",
  };
}
async function load() {
  try {
    data.value = await request("/acquisition");
    if (!selectedId.value && data.value.leads.length)
      select(data.value.leads[0].id);
  } catch (e) {
    error.value = e.message;
  }
}
async function act(path, method, body, message) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    const result = await request(path, method, body, 35000);
    await load();
    notice.value = message;
    return result;
  } catch (e) {
    error.value =
      e.name === "TimeoutError"
        ? "Controleer het opgeslagen zoeklog voordat je opnieuw zoekt."
        : e.message;
  } finally {
    busy.value = false;
  }
}
async function addManual() {
  const result = await act(
    "/acquisition/leads",
    "POST",
    manual.value,
    "Bron en bedrijf geregistreerd; behoefte en contactrechten nog te verifiëren.",
  );
  if (result) select(result.id);
}
async function qualify() {
  await act(
    `/acquisition/leads/${lead.value.id}/qualification`,
    "PATCH",
    qualification.value,
    "Beoordeling opgeslagen. Bestaande concepten zijn verouderd.",
  );
}
function exportDraft(d) {
  const blob = new Blob(
    [
      JSON.stringify(
        { ...d, notice: "Intern concept; niets verstuurd of geleverd." },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `concept-${d.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
onMounted(load);
</script>

<template>
  <section class="acquisition-page">
    <header class="section-heading">
      <div>
        <span class="eyebrow">ECHTE BRONNEN · EIGENAAR AAN ZET</span>
        <h1>Klantacquisitie</h1>
        <p>
          Van aantoonbare vraag naar een persoonlijk, beoordeeld aanbod. Geen
          automatische verzending.
        </p>
      </div>
    </header>
    <p v-if="error" class="inline-error" role="alert">{{ error }}</p>
    <p v-if="notice" class="acq-notice" role="status">{{ notice }}</p>
    <template v-if="data">
      <p v-if="!data.meta.durable" class="acq-warning">
        Geheugenmodus: gegevens verdwijnen bij herstart. Gebruik STORAGE=mongodb
        voor echte acquisitieregistratie. Exporteer belangrijke concepten.
      </p>
      <div class="acq-banner">
        <strong>Live AI is niet nodig.</strong> Analyse en concepten volgen
        controleerbare regels en sjablonen. Er gaat geen prospectinformatie naar
        een AI-provider. Voorspelde bedragen zijn hypotheses; geboekte
        ontvangsten staan apart.
      </div>
      <details class="acq-panel" open>
        <summary>Ontdek echte opdrachten via de officiële TED API</summary>
        <p>
          Gratis openbare oproepen. Maximaal 100 dossiers onderzocht per
          zoekactie, maximaal 10 geïmporteerd. Behoeftebewijs is geen
          bevestiging van geschiktheid. Overheidsopdrachten kunnen te groot zijn
          voor ons bureau.
        </p>
        <form
          class="acq-form"
          @submit.prevent="
            act(
              '/acquisition/discover',
              'POST',
              discovery,
              'Zoekactie afgerond. Controleer het log en beoordeel de dossiers.',
            )
          "
        >
          <label
            >Land<select v-model="discovery.country">
              <option v-for="c in data.countries" :key="c">{{ c }}</option>
            </select></label
          >
          <label
            >NUTS-regio (optioneel)<input
              v-model="discovery.region"
              placeholder="bv. BE2"
              maxlength="5"
          /></label>
          <label
            >Voorkeurstaal bron<select v-model="discovery.language">
              <option v-for="l in data.languages" :key="l">{{ l }}</option>
            </select></label
          >
          <label
            >Batchgrootte<input
              v-model.number="discovery.limit"
              type="number"
              min="1"
              max="10"
          /></label>
          <fieldset class="acq-wide">
            <legend>Diensten onderzoeken</legend>
            <label v-for="s in data.services" :key="s.id" class="acq-check"
              ><input
                v-model="discovery.serviceIds"
                type="checkbox"
                :value="s.id"
              />{{ s.name }}</label
            >
          </fieldset>
          <button
            class="primary-button"
            :disabled="busy || !discovery.serviceIds.length"
          >
            {{ busy ? "Bezig…" : "Zoek echte opdrachten" }}
          </button>
        </form>
        <p>
          De taalkeuze kiest beschikbare brontekst; ze bevestigt geen
          communicatietaal. Regio filtert uitvoeringsplaats. Deadlines,
          documentatie en selectiecriteria altijd opnieuw controleren.
        </p>
        <ul class="acq-runs">
          <li v-for="r in data.runs.slice(0, 4)" :key="r.id">
            {{ r.startedAt.slice(0, 16) }} UTC · {{ r.status }} ·
            {{ r.added || 0 }} nieuw · {{ r.duplicates || 0 }} dubbel ·
            {{ r.updated || 0 }} bijgewerkt · {{ r.elapsedMs ?? "…" }} ms
            <span v-if="r.error">· {{ r.error }}</span>
          </li>
        </ul>
      </details>
      <details class="acq-panel">
        <summary>
          Eigen inboundaanvraag, introductie of geobserveerde behoefte
          registreren
        </summary>
        <form class="acq-form" @submit.prevent="addManual">
          <label
            >Bedrijfsnaam<input
              v-model="manual.companyName"
              required
              maxlength="300" /></label
          ><label>Website<input v-model="manual.website" type="url" /></label>
          <label
            >Land<select v-model="manual.country">
              <option v-for="c in data.countries" :key="c">{{ c }}</option>
            </select></label
          ><label
            >Taal<select v-model="manual.language">
              <option v-for="l in data.languages" :key="l">{{ l }}</option>
            </select></label
          >
          <label
            >Bronsoort<select v-model="manual.sourceType">
              <option value="inbound">Inboundaanvraag</option>
              <option value="public-request">Openbare aanvraag</option>
              <option value="website-observation">Website-observatie</option>
              <option value="referral">Introductie</option>
            </select></label
          >
          <label
            >Dienst<select v-model="manual.serviceId">
              <option v-for="s in data.services" :key="s.id" :value="s.id">
                {{ s.name }}
              </option>
            </select></label
          >
          <label class="acq-wide"
            >Controleerbare bron-URL<input
              v-model="manual.sourceUrl"
              type="url"
              required /></label
          ><label class="acq-wide"
            >Concrete vraag of observatie — geen veronderstelde
            problemen<textarea
              v-model="manual.need"
              required
              maxlength="1800"
            ></textarea>
          </label>
          <button class="primary-button" :disabled="busy">
            Bron registreren
          </button>
        </form>
      </details>
      <div class="acq-workspace">
        <aside class="acq-panel acq-lead-list">
          <h2>{{ data.leads.length }} dossiers</h2>
          <label
            >Zoek bedrijf of behoefte<input v-model="search" type="search"
          /></label>
          <p v-if="!leads.length">
            Nog geen resultaten. Zoek echte opdrachten of registreer een
            ontvangen aanvraag met bron.
          </p>
          <button
            v-for="l in leads"
            :key="l.id"
            class="acq-lead"
            :class="{ selected: l.id === selectedId }"
            @click="select(l.id)"
          >
            <strong>{{ l.companyName }}</strong><span
              >{{ l.country }} · {{ l.serviceId }} · {{ l.qualification }}</span
            ><span
              >{{ l.optedOut ? "GEEN CONTACT" : l.fit }} ·
              {{ l.deadline || "Deadline onbekend" }}</span
            >
            <span v-if="l.deadlineState === 'expired-or-same-day'"
              >Termijn verstreken of vandaag — geen nieuw contactconcept.</span
            >
          </button>
        </aside>
        <article v-if="lead" class="acq-detail">
          <div class="acq-panel">
            <h2>{{ lead.companyName }}</h2>
            <p>
              {{ lead.country }} · {{ lead.language }} ·
              {{ lead.languageBasis }}
            </p>
            <p>
              <a :href="lead.source.url" target="_blank" rel="noreferrer"
                >Open de oorspronkelijke aanvraag ↗</a
              >
              <a
                v-if="lead.website"
                :href="lead.website"
                target="_blank"
                rel="noreferrer"
                >Bedrijfswebsite ↗</a
              >
              <a
                v-if="lead.documentsUrl"
                :href="lead.documentsUrl"
                target="_blank"
                rel="noreferrer"
                >Bestek ↗</a
              >
            </p>
            <p>
              <strong>{{
                lead.source.verified
                  ? "Officiële API-bron"
                  : "Door eigenaar vastgelegde bron"
              }}</strong>
              · {{ lead.source.retrievedAt.slice(0, 10) }} ·
              {{ lead.source.externalId || lead.source.type }}
            </p>
            <div v-for="e in lead.evidence" :key="e.id" class="acq-evidence">
              <strong>{{ e.note }}</strong>
              <blockquote>{{ e.excerpt }}</blockquote>
              <small v-if="e.truncated"
                >Fragment ingekort; lees de volledige bron.</small
              >
            </div>
            <p><strong>Volgende actie:</strong> {{ lead.nextAction }}</p>
            <ul>
              <li v-for="risk in lead.risks" :key="risk">{{ risk }}</li>
            </ul>
          </div>
          <details class="acq-panel" open>
            <summary>Behoefte en commerciële haalbaarheid beoordelen</summary>
            <form class="acq-form" @submit.prevent="qualify">
              <label
                >Geschiktheid<select v-model="qualification.fit">
                  <option value="review-required">Nog onderzoeken</option>
                  <option value="suitable">
                    Geschikt voor afgebakende scope
                  </option>
                  <option value="partner-required">
                    Partner nodig; deelname nog niet bevestigd
                  </option>
                  <option value="not-suitable">Afwijzen</option>
                </select></label
              >
              <label
                >Dienst<select v-model="qualification.serviceId">
                  <option v-for="s in data.services" :key="s.id" :value="s.id">
                    {{ s.name }}
                  </option>
                </select></label
              >
              <label
                >Conversie<select v-model="qualification.conversionStatus">
                  <option
                    v-for="s in [
                      'new',
                      'qualified',
                      'proposal-prepared',
                      'in-discussion',
                      'won',
                      'lost',
                    ]"
                    :key="s"
                  >
                    {{ s }}
                  </option>
                </select></label
              >
              <label
                >Projectwaarde in centen (hypothese)<input
                  v-model.number="qualification.estimatedProjectValueCents"
                  type="number"
                  min="0"
                  placeholder="Onbekend"
                  @change="
                    qualification.estimatedProjectValueCents =
                      qualification.estimatedProjectValueCents === ''
                        ? null
                        : qualification.estimatedProjectValueCents
                  "
              /></label>
              <label class="acq-wide"
                >Onderbouwing waarde<input
                  v-model="qualification.estimateBasis"
                  maxlength="600"
              /></label>
              <label class="acq-wide"
                >Bewijs, selectiecriteria, capaciteitsgrenzen en reden<textarea
                  v-model="qualification.note"
                  required
                  maxlength="1800"
                ></textarea></label
              ><label class="acq-wide"
                >Volgende actie<textarea
                  v-model="qualification.nextAction"
                  required
                  maxlength="600"
                ></textarea>
              </label>
              <button class="primary-button" :disabled="busy || lead.optedOut">
                Beoordeling opslaan
              </button>
            </form>
          </details>
          <details class="acq-panel">
            <summary>Contactrechten, voorkeuren en opt-out</summary>
            <p>{{ lead.contactReview }}</p>
            <p>
              Een publiek adres is geen automatische toestemming. Voor België
              controleren we toestemming, kanaalregels en eventuele
              uitzonderingen afzonderlijk. Andere landen vereisen een eigen
              beoordeling. Er is geen verzendfunctie.
            </p>
            <ul>
              <li v-for="p in lead.permittedContactMethods" :key="p.method">
                {{ p.method }} · {{ p.basis }} · geldig tot
                {{ p.expiresAt.slice(0, 10) }}
              </li>
            </ul>
            <form
              class="acq-form"
              @submit.prevent="
                act(
                  `/acquisition/leads/${lead.id}/contact`,
                  'POST',
                  contact,
                  'Contactrecht vastgelegd als eigenaarverklaring; geen bericht verstuurd.',
                )
              "
            >
              <label
                >Kanaal<select v-model="contact.method">
                  <option value="procurement-portal">
                    Officiële aanbestedingsprocedure
                  </option>
                  <option value="requested-email">
                    Uitdrukkelijk gevraagde e-mail
                  </option>
                  <option value="inbound-reply">
                    Antwoord op inboundaanvraag
                  </option>
                  <option value="partner-introduction">
                    Toegestane partnerintroductie
                  </option>
                </select></label
              >
              <label
                >Bron procedure/toestemming<input
                  v-model="contact.evidenceRef"
                  type="url"
                  required /></label
              ><label class="acq-wide"
                >Toestemming, scope en contactvoorkeuren<textarea
                  v-model="contact.basis"
                  required
                  maxlength="1000"
                ></textarea>
              </label>
              <label class="acq-check acq-wide"
                ><input
                  v-model="contact.countryRuleReviewed"
                  type="checkbox"
                  required
                />Ik heb de land-, kanaal- en procedureregels voor dit
                specifieke contact gecontroleerd.</label
              ><button class="primary-button" :disabled="busy || lead.optedOut">
                Contactrecht registreren
              </button>
            </form>
            <form
              class="acq-form"
              @submit.prevent="
                act(
                  `/acquisition/leads/${lead.id}/opt-out`,
                  'POST',
                  { reason: optOutReason },
                  'Opt-out geldt ook voor andere dossiers van hetzelfde bedrijf/domein.',
                )
              "
            >
              <label class="acq-wide"
                >Afwijzing / opt-out<input
                  v-model="optOutReason"
                  required
                  maxlength="600" /></label
              ><button
                class="secondary-button"
                :disabled="busy || lead.optedOut"
              >
                Geen commercieel contact meer
              </button>
            </form>
          </details>
          <div class="acq-panel">
            <h3>Persoonlijk aanbod en bewijs van waarde</h3>
            <p>
              Een concept bevat bronnen, vragen, een beperkt voorbeeldplan en
              kostenhypotheses. Het is geen uitgevoerde audit of werkend
              klantprototype. Geen testimonials of fictieve tekortkomingen.
            </p>
            <form
              class="acq-form"
              @submit.prevent="
                act(
                  `/acquisition/leads/${lead.id}/drafts`,
                  'POST',
                  { kind },
                  'Intern concept voorbereid zonder cloud-AI of verzending.',
                )
              "
            >
              <label
                >Vorm<select v-model="kind">
                  <option value="free-audit">Gratis auditvoorstel</option>
                  <option value="concept">Redesign-/flowconcept</option>
                  <option value="sample-report">Voorbeeldrapport</option>
                  <option value="automation-demo">
                    Automatiseringsdemonstratieplan
                  </option>
                  <option value="paid-pilot">Beperkte betaalde pilot</option>
                  <option value="founding-offer">
                    Introductieaanbod eerste klant
                  </option>
                </select></label
              ><button
                class="primary-button"
                :disabled="busy || lead.optedOut || lead.fit === 'not-suitable'"
              >
                Concept voorbereiden
              </button>
            </form>
            <div v-for="d in drafts" :key="d.id" class="acq-draft">
              <h4>{{ d.content.subject }} · {{ d.status }}</h4>
              <p>
                {{ d.content.offer }} ·
                {{ money(d.content.suggestedPriceCents[0]) }}–{{
                  money(d.content.suggestedPriceCents[1])
                }}
                als onbewezen pilotprijs.
              </p>
              <pre>{{ d.content.message }}</pre>
              <details>
                <summary>Voorbeeldplan, scope en kosten</summary>
                <h4>{{ d.content.proof.title }}</h4>
                <p>{{ d.content.proof.status }}</p>
                <p v-if="d.content.proof.sourceAnalysis">
                  <strong>Uitgevoerde bronanalyse:</strong>
                  {{ d.content.proof.sourceAnalysis.conclusion }}
                </p>
                <ul v-if="d.content.proof.sourceAnalysis">
                  <li
                    v-for="(f, i) in d.content.proof.sourceAnalysis.findings"
                    :key="i"
                  >
                    <strong>{{ f.type }}</strong>: {{ f.implication }}
                    <blockquote>{{ f.evidenceExcerpt }}</blockquote>
                  </li>
                </ul>
                <ol>
                  <li v-for="c in d.content.proof.proposedChecks" :key="c">
                    {{ c }}
                  </li>
                </ol>
                <ul>
                  <li v-for="q in d.content.proof.questions" :key="q">
                    {{ q }}
                  </li>
                </ul>
                <p>
                  Geschat:
                  {{ d.content.preparation.humanMinutesEstimate.join("–") }} min
                  voorbereiding +
                  {{ d.content.preparation.proofMinutesEstimate.join("–") }} min
                  voorbeeld; uitvoering
                  {{ d.content.execution.humanHoursEstimate.join("–") }} uur ×
                  €25 tijdswaarde, plus
                  {{
                    d.content.execution.cashCostEstimateCents
                      .map(money)
                      .join("–")
                  }}
                  externe kosten. Dit is geen margegarantie.
                </p>
              </details>
              <p>
                Werkelijk gemeten automatische conceptbereiding:
                {{ d.measuredPreparationMs }} ms · cloudkosten $0 · menselijke
                tijd apart registreren.
              </p>
              <button class="secondary-button" @click="exportDraft(d)">
                Exporteer intern concept
              </button>
              <form
                v-if="d.status === 'pending'"
                class="acq-form"
                @submit.prevent="
                  act(
                    `/acquisition/drafts/${d.id}/review`,
                    'POST',
                    {
                      decision: 'approved',
                      contentHash: d.contentHash,
                      note: reviewNote,
                    },
                    'Concept goedgekeurd voor handmatige voorbereiding; niets verzonden.',
                  )
                "
              >
                <label class="acq-wide"
                  >Controle van feiten, taal, scope en contactrecht<textarea
                    v-model="reviewNote"
                    required
                    maxlength="1000"
                  ></textarea></label
                ><button
                  class="primary-button"
                  :disabled="busy || lead.optedOut"
                >
                  Versie goedkeuren</button
                ><button
                  type="button"
                  class="secondary-button"
                  :disabled="busy || !reviewNote.trim()"
                  @click="
                    act(
                      `/acquisition/drafts/${d.id}/review`,
                      'POST',
                      {
                        decision: 'rejected',
                        contentHash: d.contentHash,
                        note: reviewNote,
                      },
                      'Concept afgewezen.',
                    )
                  "
                >
                  Afwijzen
                </button>
              </form>
            </div>
          </div>
          <details class="acq-panel">
            <summary>Werkelijk contact, tijd en betalingen registreren</summary>
            <p>
              Ontvangen {{ money(lead.finances.revenueCents) }} · kosten
              {{ money(lead.finances.costCents) }} · kasbijdrage
              {{ money(lead.finances.netCents) }} · geregistreerde menselijke
              tijd {{ measuredMinutes }} min. Eigen registratie, niet
              bankgeverifieerd. Conversie ‘won’ is geen ontvangst.
            </p>
            <form
              class="acq-form"
              @submit.prevent="
                act(
                  `/acquisition/leads/${lead.id}/time`,
                  'POST',
                  time,
                  'Gemeten menselijke tijd opgeslagen.',
                )
              "
            >
              <label
                >Werkelijk gewerkte minuten<input
                  v-model.number="time.minutes"
                  type="number"
                  min="1"
                  max="1440"
                  required /></label
              ><label
                >Categorie<select v-model="time.category">
                  <option
                    v-for="c in [
                      'research',
                      'qualification',
                      'preparation',
                      'proof',
                      'delivery',
                    ]"
                    :key="c"
                  >
                    {{ c }}
                  </option>
                </select></label
              ><label
                >Unieke referentie<input
                  v-model="time.reference"
                  required /></label
              ><button class="secondary-button" :disabled="busy">
                Tijd boeken
              </button>
            </form>
            <form
              class="acq-form"
              @submit.prevent="
                act(
                  `/acquisition/leads/${lead.id}/cash`,
                  'POST',
                  { ...cash, occurredAt: new Date().toISOString() },
                  'Werkelijke kasmutatie in het gedeelde inkomstenregister geboekt.',
                )
              "
            >
              <label
                >Soort<select v-model="cash.kind">
                  <option value="expense">Betaalde kosten</option>
                  <option value="revenue">Ontvangen omzet</option>
                  <option value="refund">Klant terugbetaald</option>
                  <option value="expense_refund">Kosten terugontvangen</option>
                </select></label
              ><label
                >Werkelijk bedrag in EUR-centen<input
                  v-model.number="cash.amountCents"
                  type="number"
                  min="1"
                  required /></label
              ><label
                >Unieke betaalreferentie<input
                  v-model="cash.reference"
                  required /></label
              ><label
                >Bewijsreferentie<input
                  v-model="cash.evidenceRef"
                  required /></label
              ><button class="secondary-button" :disabled="busy">
                Werkelijke betaling boeken
              </button>
            </form>
            <form
              class="acq-form"
              @submit.prevent="
                act(
                  `/acquisition/leads/${lead.id}/communications`,
                  'POST',
                  communication,
                  'Eerder werkelijk contact vastgelegd; de app heeft niets verstuurd.',
                )
              "
            >
              <label
                >Richting<select v-model="communication.direction">
                  <option value="inbound">Ontvangen</option>
                  <option value="outbound">Zelf handmatig verstuurd</option>
                </select></label
              ><label
                >Kanaal<input v-model="communication.method" required /></label
              ><label v-if="communication.direction === 'outbound'"
                >Goedgekeurde conceptversie<select
                  v-model="communication.draftId"
                  required
                >
                  <option value="">Kies concept</option>
                  <option
                    v-for="d in drafts.filter((d) => d.status === 'approved')"
                    :key="d.id"
                    :value="d.id"
                  >
                    {{ d.id }}
                  </option>
                </select></label
              ><label
                >Referentie werkelijk contact<input
                  v-model="communication.evidenceRef"
                  required /></label
              ><label class="acq-wide"
                >Korte geschiedenisnotitie<textarea
                  v-model="communication.note"
                  required
                  maxlength="1500"
                ></textarea></label
              ><button class="secondary-button" :disabled="busy">
                Contact registreren
              </button>
            </form>
            <ul>
              <li v-for="h in lead.communicationHistory" :key="h.id">
                {{ h.recordedAt.slice(0, 16) }} · {{ h.direction }} ·
                {{ h.method }} · {{ h.note }}
              </li>
            </ul>
          </details>
        </article>
      </div>
    </template>
    <p v-else>Acquisitieregister laden…</p>
  </section>
</template>
