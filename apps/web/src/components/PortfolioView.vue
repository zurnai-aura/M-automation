<script setup>
import { ref, computed, onMounted } from "vue";
import Icon from "./Icon.vue";
import { request } from "../api.js";
const data = ref(null),
  error = ref(""),
  busy = ref(false),
  notice = ref(""),
  report = ref(null),
  csv = ref(""),
  consent = ref(false),
  sample = ref(false);
const selectedId = ref("feed-quality");
const selected = computed(() =>
  data.value?.summary.experiments.find((e) => e.id === selectedId.value),
);
const policy = ref({ stage: "proposed", budget: 0, hourly: 15, reason: "" });
const ledger = ref({
  experimentId: "feed-quality",
  kind: "revenue",
  status: "pending",
  amount: "",
  reference: "",
  evidenceRef: "",
  counterpartyRef: "",
});
const evidence = ref({ kind: "market-signal", note: "", sourceUrl: "" });
const timeEntry = ref({ minutes: 15, category: "sales", reference: "" });
const money = (cents) =>
  new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
const date = (value) => new Date(value).toLocaleString("nl-BE");
const labels = {
  validate: "Valideren",
  pause: "Pauzeren",
  "review-stop": "Stopbesluit beoordelen",
  "review-scale": "Schaalbaarheid beoordelen",
  stopped: "Gestopt",
};
const kinds = {
  revenue: "Omzet",
  expense: "Kosten",
  refund: "Klantterugbetaling",
  expense_refund: "Kosten terugontvangen",
  reversal: "Correctie",
};
async function load() {
  try {
    data.value = await request("/portfolio");
    selectExperiment(selectedId.value);
    error.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
function selectExperiment(id) {
  selectedId.value = id;
  const e = data.value?.summary.experiments.find((e) => e.id === id);
  if (e)
    policy.value = {
      stage: e.stage,
      budget: e.budgetCents / 100,
      hourly: e.hourlyValueCents / 100,
      reason: "",
    };
}
async function act(path, method, body, message) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    const result = await request(path, method, body);
    await load();
    notice.value = message;
    return result;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function recordEntry() {
  const result = await act(
    "/ledger",
    "POST",
    {
      ...ledger.value,
      amount: undefined,
      amountCents: Math.round(Number(ledger.value.amount) * 100),
      currency: "EUR",
      occurredAt: new Date().toISOString(),
    },
    "Boeking opgeslagen als handmatige registratie. Er is geen geld verplaatst.",
  );
  if (result)
    ledger.value = {
      ...ledger.value,
      amount: "",
      reference: "",
      evidenceRef: "",
      counterpartyRef: "",
    };
}
async function savePolicy() {
  await act(
    `/experiments/${selectedId.value}`,
    "PATCH",
    {
      stage: policy.value.stage,
      budgetCents: Math.round(Number(policy.value.budget) * 100),
      hourlyValueCents: Math.round(Number(policy.value.hourly) * 100),
      reason: policy.value.reason,
    },
    "Lokale beslisregel vastgelegd. Dit machtigt geen uitgave of externe actie.",
  );
}
async function recordEvidence() {
  if (
    await act(
      `/experiments/${selectedId.value}/evidence`,
      "POST",
      evidence.value,
      "Bewijssignaal opgeslagen. Dit is geen omzet.",
    )
  )
    evidence.value = { kind: "market-signal", note: "", sourceUrl: "" };
}
async function recordTime() {
  if (
    await act(
      `/experiments/${selectedId.value}/time`,
      "POST",
      {
        ...timeEntry.value,
        minutes: Number(timeEntry.value.minutes),
        occurredAt: new Date().toISOString(),
      },
      "Actieve tijd geregistreerd.",
    )
  )
    timeEntry.value.reference = "";
}
async function runAudit() {
  const result = await act(
    "/modules/feed-audit/run",
    "POST",
    { csv: csv.value, consent: consent.value },
    "Lokale audit afgerond; geen website of platform benaderd.",
  );
  if (result) report.value = result.result;
}
function example() {
  csv.value =
    "id,title,link,image_link,price,availability\nSKU-1,Voorbeeldproduct,https://example.com/a,https://example.com/a.jpg,19.95 EUR,in_stock\nSKU-1,Tweede voorbeeld,ongeldige-url,https://example.com/b.jpg,12 euro,available";
  sample.value = true;
  report.value = null;
}
function download(value, name) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
onMounted(load);
</script>
<template>
  <div class="portfolio-view">
    <div class="page-heading">
      <div>
        <p class="eyebrow">VAN HYPOTHESE NAAR BETALINGSBEWIJS</p>
        <h1>Inkomstenportfolio</h1>
        <p class="page-description">
          Onafhankelijke experimenten. Werkelijke kosten. Controleerbare
          beslissingen.
        </p>
      </div>
      <button
        class="button secondary"
        :disabled="!data || busy"
        @click="download(data, 'income-hub-portfolio.json')"
      >
        <Icon name="layers" :size="16" />Exporteer records
      </button>
    </div>
    <p v-if="error" class="error-banner" role="alert">
      {{ error }}<button @click="load">Opnieuw laden</button>
    </p>
    <p v-if="notice" class="portfolio-notice" role="status">{{ notice }}</p>
    <template v-if="data">
      <div class="portfolio-warning">
        <Icon name="shield" :size="19" /><span
          ><strong>Geen gefingeerde omzet.</strong> Dit grootboek begint op nul
          en staat los van de survey-demo. Bedragen zijn handmatig
          geregistreerd, exclusief btw, vóór persoonlijke belasting en eigen
          arbeid; geen bankverificatie of volledige winstboekhouding.</span
        >
      </div>
      <div v-if="!data.meta.durable" class="portfolio-warning volatile-warning">
        <Icon name="info" :size="18" /><span
          ><strong>Tijdelijke geheugenopslag.</strong> Deze records verdwijnen
          bij een API-herstart. Gebruik MongoDB voor echte administratie en
          exporteer een reservekopie. Upload geen bankafschriften of
          persoonsgegevens.</span
        >
      </div>
      <section
        class="stats-grid"
        aria-label="Werkelijk geregistreerde financiën"
      >
        <article class="stat-card">
          <div class="stat-label">
            Ontvangen omzet<Icon name="wallet" :size="18" />
          </div>
          <strong>{{ money(data.summary.all.revenueCents) }}</strong>
          <p>Handmatig bevestigd · na refunds</p>
        </article>
        <article class="stat-card">
          <div class="stat-label">
            Geregistreerde kosten<Icon name="coins" :size="18" />
          </div>
          <strong>{{ money(data.summary.all.expenseCents) }}</strong>
          <p>Historische uitgaven blijven zichtbaar</p>
        </article>
        <article class="stat-card">
          <div class="stat-label">
            Operationele kasbijdrage<Icon name="trend" :size="18" />
          </div>
          <strong>{{
            money(data.summary.currentMonth.operatingCashCents)
          }}</strong>
          <p>{{ data.summary.monthKey }} · vóór arbeid/belasting</p>
        </article>
        <article class="stat-card">
          <div class="stat-label">
            Nog niet ontvangen<Icon name="clock" :size="18" />
          </div>
          <strong>{{ money(data.summary.all.pendingRevenueCents) }}</strong>
          <p>Pending wordt niet als omzet meegeteld</p>
        </article>
      </section>
      <section class="panel portfolio-milestones">
        <div class="panel-heading">
          <div>
            <h2>Ambities, geen voorspellingen</h2>
            <p>
              €10 ontvangen omzet; daarna maandelijkse operationele kasbijdrage
              als tussentijdse proxy.
            </p>
          </div>
        </div>
        <div class="milestone-list">
          <div
            v-for="(m, index) in data.summary.milestones"
            :key="m.targetCents"
          >
            <span>{{ index === 0 ? "Eerste omzet" : "Maanddoel" }}</span><strong
              >{{ money(m.targetCents) }}{{ index ? "/m" : ""
              }}{{ index === 4 ? "+" : "" }}</strong
            ><small>{{ money(m.actualCents) }} geregistreerd</small
            ><progress
              :value="Math.max(0, m.actualCents)"
              :max="m.targetCents"
              :aria-label="`Voortgang naar ${money(m.targetCents)}`"
            ></progress>
          </div>
        </div>
        <p class="portfolio-footnote">
          Langetermijndoel: echte nettowinst na alle relevante kosten. Deze
          tussenmeting bewijst geen retentie, volledigheid of besteedbaar
          inkomen.
        </p>
      </section>
      <section class="portfolio-experiments">
        <div
          v-for="e in data.summary.experiments"
          :key="e.id"
          class="panel experiment-card"
          :class="{ selected: e.id === selectedId }"
        >
          <div class="experiment-top">
            <span class="soft-badge">{{ e.stage }}</span><span
              class="status-pill"
              :class="
                e.analysis.recommendation === 'pause' ? 'pending' : 'paused'
              "
              >{{ labels[e.analysis.recommendation] }}</span
            >
          </div>
          <h2>{{ e.name }}</h2>
          <p>{{ e.hypothesis }}</p>
          <dl>
            <div>
              <dt>Ontvangen / kosten</dt>
              <dd>
                {{ money(e.analysis.revenueCents) }} /
                {{ money(e.analysis.expenseCents) }}
              </dd>
            </div>
            <div>
              <dt>Actieve tijd / tijdswaarde</dt>
              <dd>
                {{ e.analysis.activeMinutes }} min /
                {{ money(e.analysis.ownTimeCents) }}
              </dd>
            </div>
            <div>
              <dt>Bijdrage na tijdswaarde</dt>
              <dd>{{ money(e.analysis.economicContributionCents) }}</dd>
            </div>
            <div>
              <dt>Signalen / klantreferenties</dt>
              <dd>
                {{ e.analysis.evidenceCount }} /
                {{ e.analysis.confirmedCustomers }}
              </dd>
            </div>
          </dl>
          <p class="experiment-decision">{{ e.analysis.reason }}</p>
          <button class="button secondary" @click="selectExperiment(e.id)">
            Beheer experiment
          </button>
        </div>
      </section>
      <div class="portfolio-two-columns">
        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>Validatie & beslisregels</h2>
              <p>
                {{ selected?.name }} · suggesties voeren geen externe acties uit
              </p>
            </div>
          </div>
          <form class="portfolio-form" @submit.prevent="savePolicy">
            <label
              >Experiment<select
                :value="selectedId"
                @change="selectExperiment($event.target.value)"
              >
                <option v-for="e in data.experiments" :key="e.id" :value="e.id">
                  {{ e.name }}
                </option>
              </select></label
            >
            <div class="form-row">
              <label
                >Fase<select v-model="policy.stage">
                  <option value="proposed">Voorgesteld</option>
                  <option value="validating">
                    Valideren · review na 14 dagen
                  </option>
                  <option value="paused">Gepauzeerd</option>
                  <option value="stopped">Gestopt</option>
                </select></label
              ><label
                >Lokale kostenlimiet (€)<input
                  v-model="policy.budget"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.01"
                  required
              /></label>
            </div>
            <label
              >Eigen tijdswaarde (€/uur, aanname)<input
                v-model="policy.hourly"
                type="number"
                min="0"
                max="1000"
                step="0.01"
                required /></label
            ><label
              >Reden voor menselijke beslissing<input
                v-model="policy.reason"
                required
                maxlength="500"
                placeholder="Waarom starten, pauzeren of limiet aanpassen?"
            /></label>
            <p>
              Een limiet is een lokale blokkaderegel, geen betalingsmachtiging.
              Nieuwe externe acties en uitgaven zijn in deze versie geblokkeerd.
            </p>
            <button class="button primary" :disabled="busy">
              Beslisregel opslaan
            </button>
          </form>
        </section>
        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>Bewijs & actieve tijd</h2>
              <p>Geen signalen omzetten in verzonnen omzet</p>
            </div>
          </div>
          <form class="portfolio-form" @submit.prevent="recordEvidence">
            <label
              >Signaaltype<select v-model="evidence.kind">
                <option value="market-signal">Marktsignaal</option>
                <option value="interview">Eigen interview</option>
                <option value="pilot-request">Pilotverzoek</option>
              </select></label
            ><label
              >Waarneming<textarea
                v-model="evidence.note"
                required
                maxlength="1000"
                rows="2"
                placeholder="Feit, bron en wat dit nog niet bewijst"
              ></textarea></label
            ><label
              >Bronlink (optioneel)<input
                v-model="evidence.sourceUrl"
                type="url"
                placeholder="https://…" /></label
            ><button class="button secondary" :disabled="busy">
              Signaal opslaan
            </button>
          </form>
          <form
            class="portfolio-form divided-form"
            @submit.prevent="recordTime"
          >
            <div class="form-row">
              <label
                >Actieve minuten<input
                  v-model="timeEntry.minutes"
                  type="number"
                  min="1"
                  max="1440"
                  required /></label
              ><label
                >Werksoort<select v-model="timeEntry.category">
                  <option value="sales">Acquisitie</option>
                  <option value="development">Ontwikkeling</option>
                  <option value="delivery">Levering</option>
                  <option value="support">Support</option>
                  <option value="discovery">Onderzoek</option>
                  <option value="survey">Enquête-deelname</option>
                  <option value="admin">Administratie</option>
                </select></label
              >
            </div>
            <label
              >Unieke tijdreferentie<input
                v-model="timeEntry.reference"
                required
                maxlength="120"
                placeholder="sessie-2026-12-08-a" /></label
            ><button class="button secondary" :disabled="busy">
              Tijd registreren
            </button>
          </form>
        </section>
      </div>
      <section class="panel audit-panel">
        <div class="panel-heading">
          <div>
            <h2>Eerste uitvoerbare module: productfeed-audit</h2>
            <p>
              Beperkte lokale CSV-controle · nul externe API-kosten · maximaal
              200 rijen / 12 KB
            </p>
          </div>
          <span class="soft-badge">{{
            data.modules.find((m) => m.id === "feed-audit")?.enabled
              ? "Module aan"
              : "Module uit"
          }}</span>
        </div>
        <form class="portfolio-form" @submit.prevent="runAudit">
          <p>
            Voor bureaus die een export willen laten controleren. Nog geen
            bewezen commerciële dienst. Het rapport controleert basisformaat,
            duplicaten en lege waarden; geen volledige Google-validatie,
            prestatieverbetering of certificering.
          </p>
          <div class="audit-actions">
            <button class="button secondary" type="button" @click="example">
              Laad synthetisch voorbeeld</button
            ><button
              class="button secondary"
              type="button"
              :disabled="busy"
              @click="
                act(
                  '/modules/feed-audit',
                  'PATCH',
                  {
                    enabled: !data.modules.find((m) => m.id === 'feed-audit')
                      .enabled,
                  },
                  'Module-instelling opgeslagen',
                )
              "
            >
              {{
                data.modules.find((m) => m.id === "feed-audit").enabled
                  ? "Module uitschakelen"
                  : "Module inschakelen"
              }}
            </button>
          </div>
          <label
            >Aangeleverde product-CSV<textarea
              v-model="csv"
              rows="7"
              required
              maxlength="12000"
              placeholder="id,title,link,image_link,price,availability"
              @input="
                sample = false;
                report = null;
              "
            ></textarea>
          </label>
          <p v-if="sample" class="sample-label">
            Synthetische testdata; geen klantbewijs of inkomsten.
          </p>
          <label class="consent-label"
            ><input v-model="consent" type="checkbox" required />Ik mag deze
            gegevens lokaal verwerken. Er staan geen credentials of
            persoonsgegevens in.</label
          ><button
            class="button primary"
            :disabled="
              busy ||
              !data.modules.find((m) => m.id === 'feed-audit')?.enabled ||
              ['paused', 'stopped'].includes(
                data.experiments.find((e) => e.id === 'feed-quality').stage,
              )
            "
          >
            <Icon name="play" :size="16" />Audit uitvoeren
          </button>
        </form>
        <div v-if="report" class="audit-result">
          <div class="panel-heading">
            <h2>
              {{ report.rowsChecked }} rijen ·
              {{ report.issueCount }} bevindingen
            </h2>
            <button
              class="button secondary"
              @click="download(report, 'productfeed-audit.json')"
            >
              Rapport downloaden
            </button>
          </div>
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>CSV-rij</th>
                  <th>Veld</th>
                  <th>Herstelstap</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(issue, i) in report.issues" :key="i">
                  <td>{{ issue.row }}</td>
                  <td>
                    {{ issue.field
                    }}<span class="subline">{{ issue.code }}</span>
                  </td>
                  <td class="issue-message">{{ issue.message }}</td>
                </tr>
              </tbody>
            </table>
            <p v-if="!report.issues.length" class="portfolio-footnote">
              Geen bevindingen binnen dit beperkte profiel. Dit bewijst geen
              volledige correctheid.
            </p>
          </div>
          <ul class="audit-limitations">
            <li v-for="limitation in report.limitations" :key="limitation">
              {{ limitation }}
            </li>
          </ul>
        </div>
      </section>
      <div class="portfolio-two-columns">
        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>Werkelijke geldstroom registreren</h2>
              <p>
                Exclusief btw · EUR-bedragen · geen punten, vouchers of
                demo-inkomsten
              </p>
            </div>
          </div>
          <form class="portfolio-form" @submit.prevent="recordEntry">
            <label
              >Experiment<select v-model="ledger.experimentId">
                <option v-for="e in data.experiments" :key="e.id" :value="e.id">
                  {{ e.name }}
                </option>
              </select></label
            >
            <div class="form-row">
              <label
                >Soort<select v-model="ledger.kind">
                  <option value="revenue">Ontvangen/toekomstige omzet</option>
                  <option value="expense">Kosten</option>
                  <option value="refund">Klant terugbetaald</option>
                  <option value="expense_refund">Kosten terugontvangen</option>
                </select></label
              ><label
                >Status<select v-model="ledger.status">
                  <option value="pending">Pending · niet meetellen</option>
                  <option value="confirmed">Werkelijk ontvangen/betaald</option>
                </select></label
              >
            </div>
            <label
              >Bedrag exclusief btw (€)<input
                v-model="ledger.amount"
                type="number"
                min="0.01"
                max="1000000"
                step="0.01"
                required /></label
            ><label
              >Unieke transactiereferentie<input
                v-model="ledger.reference"
                required
                maxlength="120"
                placeholder="betaling-2026-001" /></label
            ><label
              >Bewijsreferentie (geen geheime gegevens)<input
                v-model="ledger.evidenceRef"
                required
                maxlength="200"
                placeholder="eigen dossier / betaalbewijs-ID" /></label
            ><label
              >Klantcode (optioneel, pseudoniem)<input
                v-model="ledger.counterpartyRef"
                maxlength="120"
                placeholder="klant-a"
            /></label>
            <p>
              Deze handeling verplaatst geen geld. Registreer historische kosten
              ook als ze boven budget liggen; de uitvoerder blokkeert dan nieuwe
              gekoppelde runs.
            </p>
            <button class="button primary" :disabled="busy">
              Geldstroom vastleggen
            </button>
          </form>
        </section>
        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>Uitvoering & toezicht</h2>
              <p>
                Alleen lokale modules; externe acties en uitgaven zijn
                geblokkeerd
              </p>
            </div>
          </div>
          <div v-for="m in data.modules" :key="m.id" class="module-row">
            <span class="module-icon"><Icon name="bolt" :size="19" /></span>
            <div>
              <h3>{{ m.name }}</h3>
              <p>
                {{ m.execution }} · {{ money(m.estimatedCostCents) }} per run
              </p>
            </div>
            <button
              class="switch"
              role="switch"
              :aria-checked="m.enabled"
              :aria-label="m.name"
              :class="{ on: m.enabled }"
              :disabled="busy"
              @click="
                act(
                  `/modules/${m.id}`,
                  'PATCH',
                  { enabled: !m.enabled },
                  'Module-instelling opgeslagen',
                )
              "
            >
              <span></span>
            </button>
          </div>
          <div class="portfolio-form">
            <button
              class="button secondary"
              :disabled="
                busy ||
                !data.modules.find((m) => m.id === 'portfolio-review')?.enabled
              "
              @click="
                act(
                  '/modules/portfolio-review/run',
                  'POST',
                  {},
                  'Portfolio beoordeeld. Adviezen staan bij de experimenten.',
                )
              "
            >
              Beslisregels evalueren
            </button>
          </div>
          <div
            v-for="r in data.runs.slice(0, 6)"
            :key="r.id"
            class="activity-row"
          >
            <span
              class="activity-symbol"
              :class="r.status === 'succeeded' ? 'success' : 'error'"
              ><Icon
                :name="r.status === 'succeeded' ? 'check' : 'info'"
                :size="15"
            /></span>
            <div>
              <p>{{ r.moduleId }} · {{ r.status }}</p>
              <small
                >{{ date(r.startedAt) }} · {{ r.durationMs }} ms ·
                {{ money(r.costCents) }}</small
              >
            </div>
          </div>
          <p v-if="!data.runs.length" class="portfolio-footnote">
            Nog geen modules uitgevoerd. Geen fictieve activiteit.
          </p>
        </section>
      </div>
      <section class="panel ledger-panel">
        <div class="panel-heading">
          <div>
            <h2>Controleerbaar grootboek</h2>
            <p>
              Handmatige bronregistratie; correcties worden als tegenboeking
              toegevoegd via de API.
            </p>
          </div>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Referentie</th>
                <th>Experiment</th>
                <th>Soort / status</th>
                <th>Bedrag</th>
                <th>Bewijs</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="entry in data.entries.slice().reverse()"
                :key="entry.id"
              >
                <td>
                  {{ entry.reference
                  }}<span class="subline">{{ date(entry.occurredAt) }}</span>
                </td>
                <td>
                  {{
                    data.experiments.find((e) => e.id === entry.experimentId)
                      ?.name
                  }}
                </td>
                <td>
                  {{ kinds[entry.kind]
                  }}<span class="subline">{{ entry.status }}</span>
                </td>
                <td class="money">{{ money(entry.amountCents) }}</td>
                <td>{{ entry.evidenceRef }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="!data.entries.length" class="empty-state">
            <Icon name="wallet" :size="30" /><strong
              >Nog geen echte geldstromen geregistreerd</strong
            ><span>De survey-demo draagt niets bij aan dit grootboek.</span>
          </div>
        </div>
      </section>
      <p class="portfolio-footnote">
        Persoonlijk lokaal systeem, geen publieke betaalde dienst. Schaal- en
        stopadviezen blijven voorstellen; klantcontact, uitgaven en belangrijke
        externe beslissingen vragen menselijke goedkeuring.
      </p>
    </template>
    <div v-else-if="!error" class="page-loading">Portfolio laden…</div>
  </div>
</template>
