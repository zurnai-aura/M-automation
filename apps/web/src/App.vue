<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import Icon from "./components/Icon.vue";
import PortfolioView from "./components/PortfolioView.vue";
import AIManagement from "./components/AIManagement.vue";
import AIRuntime from "./components/AIRuntime.vue";
import ProductionView from "./components/ProductionView.vue";
import AcquisitionView from "./components/AcquisitionView.vue";
import PlatformMark from "./components/PlatformMark.vue";
import EarningsChart from "./components/EarningsChart.vue";
import OpportunityTable from "./components/OpportunityTable.vue";
import { request } from "./api.js";
const nav = [
  { id: "infrastructure", name: "AI-infrastructuur", icon: "bolt" },
  { id: "production", name: "Productie", icon: "bolt" },
  { id: "acquisition", name: "Klantacquisitie", icon: "search" },
  { id: "portfolio", name: "Inkomstenportfolio", icon: "layers" },
  { id: "ai", name: "AI-beheer", icon: "bolt" },
  { id: "overview", name: "Survey demo", icon: "grid" },
  { id: "opportunities", name: "Opportunities", icon: "surveys" },
  { id: "history", name: "Survey history", icon: "history" },
  { id: "platforms", name: "Platforms", icon: "layers" },
  { id: "automations", name: "Automations", icon: "bolt" },
  { id: "settings", name: "Settings", icon: "settings" },
];
const readPage = () =>
  nav.some((n) => n.id === location.hash.slice(1))
    ? location.hash.slice(1)
    : "production";
const page = ref(readPage());
const workspace = ref(null),
  loading = ref(true),
  busy = ref(false),
  error = ref(""),
  toast = ref("");
const search = ref(""),
  selectedPlatform = ref("all"),
  maxDuration = ref("all"),
  onlyTarget = ref(false),
  chartDays = ref(30);
const selected = ref(null),
  modal = ref(null),
  historyStatus = ref("all"),
  notificationOpen = ref(false),
  mobileMenu = ref(false),
  target = ref(8);
let toastTimer;
const money = (cents) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
const time = (value) =>
  new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
const platform = (id) => workspace.value?.platforms.find((p) => p.id === id);
const summary = computed(() => workspace.value?.summary);
const currentNav = computed(() => nav.find((n) => n.id === page.value));
const available = computed(() =>
  (summary.value?.available || []).filter(
    (s) =>
      (selectedPlatform.value === "all" ||
        s.platformId === selectedPlatform.value) &&
      (maxDuration.value === "all" ||
        s.durationMinutes <= Number(maxDuration.value)) &&
      (!onlyTarget.value ||
        s.hourlyCents >= workspace.value.settings.minHourlyCents) &&
      `${s.title} ${platform(s.platformId)?.name}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
);
const history = computed(() =>
  (workspace.value?.opportunities || [])
    .filter((o) => o.status === "completed")
    .map((o) => ({
      ...o,
      payment: workspace.value.payments.find((p) => p.opportunityId === o.id),
    }))
    .filter(
      (o) =>
        historyStatus.value === "all" ||
        o.payment?.status === historyStatus.value,
    )
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)),
);
const performance = computed(() =>
  (workspace.value?.platforms || [])
    .map((p) => ({
      ...p,
      total: workspace.value.payments
        .filter((x) => x.platformId === p.id && x.status === "paid")
        .reduce((sum, x) => sum + x.amountCents, 0),
    }))
    .sort((a, b) => b.total - a.total),
);
const modules = [
  {
    id: "discovery",
    icon: "search",
    name: "Opportunity discovery",
    description: "Scan enabled mock adapters and skip duplicate opportunities.",
  },
  {
    id: "ranking",
    icon: "trend",
    name: "Profitability ranking",
    description: "Put the highest estimated hourly earnings at the top.",
  },
  {
    id: "notifications",
    icon: "bell",
    name: "In-app notifications",
    description:
      "Add an activity notification when a scan finds new opportunities.",
  },
];
function navigate(id) {
  page.value = id;
  location.hash = id;
  mobileMenu.value = false;
  notificationOpen.value = false;
}
function syncHash() {
  page.value = readPage();
}
function notify(message) {
  toast.value = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = "";
  }, 4500);
}
async function load() {
  try {
    workspace.value = await request("/workspace");
    target.value = workspace.value.settings.minHourlyCents / 100;
    error.value = "";
  } catch (e) {
    error.value =
      e.name === "TimeoutError"
        ? "The API took too long to respond. Please retry."
        : e.message === "Failed to fetch"
          ? "Cannot reach the API. Start the backend and retry."
          : e.message;
  } finally {
    loading.value = false;
  }
}
async function act(path, method, body, message) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const result = await request(path, method, body);
    await load();
    if (message)
      notify(typeof message === "function" ? message(result) : message);
    return true;
  } catch (e) {
    error.value = e.message;
    return false;
  } finally {
    busy.value = false;
  }
}
const scan = () =>
  act(
    "/automation/run",
    "POST",
    {},
    (r) =>
      `Mock scan complete · ${r.added} new · ${r.duplicates} duplicates skipped`,
  );
const togglePlatform = (p) =>
  act(
    `/platforms/${p.id}`,
    "PATCH",
    { enabled: !p.enabled },
    `${p.name} mock adapter ${p.enabled ? "paused" : "enabled"}`,
  );
const toggleModule = (id) =>
  act(
    "/settings",
    "PATCH",
    { modules: { [id]: !workspace.value.settings.modules[id] } },
    "Automation preference saved",
  );
function review(survey) {
  selected.value = survey;
  modal.value.showModal();
}
async function complete() {
  if (
    await act(
      `/opportunities/${selected.value.id}/complete`,
      "POST",
      {},
      "Demo completion recorded. Payment is pending.",
    )
  )
    modal.value.close();
}
function closeOnBackdrop(event) {
  if (event.target === modal.value) modal.value.close();
}
onMounted(() => {
  load();
  window.addEventListener("hashchange", syncHash);
});
onUnmounted(() => {
  window.removeEventListener("hashchange", syncHash);
  clearTimeout(toastTimer);
});
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar" :class="{ 'mobile-open': mobileMenu }">
      <a class="brand" href="#portfolio" @click.prevent="navigate('portfolio')"
        ><span class="brand-icon"><i></i><i></i><i></i></span
        ><span
          >income<span class="brand-light">hub</span
          ><small>MAKE ROOM FOR MORE.</small></span
        ></a
      >
      <div class="workspace-switch">
        <span class="workspace-avatar">S</span>
        <div>
          <strong>Personal workspace</strong><small>Starter plan</small>
        </div>
        <span class="plan-badge">FREE</span>
      </div>
      <p class="nav-label">WORKSPACE</p>
      <nav aria-label="Main navigation">
        <a
          v-for="item in nav"
          :key="item.id"
          :href="`#${item.id}`"
          :class="{ active: page === item.id }"
          :aria-current="page === item.id ? 'page' : undefined"
          @click.prevent="navigate(item.id)"
          ><Icon :name="item.icon" :size="19" /><span>{{ item.name }}</span
          ><span
            v-if="item.id === 'opportunities' && summary"
            class="nav-count"
            >{{ summary.availableSurveys }}</span
          ><span v-if="item.id === 'automations'" class="nav-new">MVP</span></a
        >
      </nav>
      <div class="sidebar-bottom">
        <div class="sidebar-note">
          <span class="note-icon"><Icon name="shield" :size="22" /></span
          ><strong>Bewijs vóór opschalen.</strong>
          <p>Valideer kleine experimenten.<br />Schaal wat werkelijk werkt.</p>
          <button @click="navigate('automations')">
            Explore automations <Icon name="chevron" :size="15" />
          </button>
        </div>
        <div class="sidebar-profile">
          <span class="profile-avatar">S</span>
          <div>
            <strong>Your workspace</strong><small>Local workspace</small>
          </div>
          <button
            class="sidebar-settings"
            aria-label="Open settings"
            @click="navigate('settings')"
          >
            <Icon name="settings" :size="18" />
          </button>
        </div>
      </div>
    </aside>
    <button
      v-if="mobileMenu"
      class="mobile-overlay"
      aria-label="Close navigation"
      @click="mobileMenu = false"
    ></button>
    <div class="main-shell">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="icon-button mobile-nav"
            aria-label="Toggle navigation"
            @click="mobileMenu = !mobileMenu"
          >
            <Icon name="layers" /></button
          ><span>Workspace</span><Icon name="chevron" :size="14" /><strong>{{
            currentNav.name
          }}</strong>
        </div>
        <div class="topbar-actions">
          <label class="global-search"
            ><Icon name="search" :size="17" /><input
              v-model="search"
              aria-label="Search opportunities"
              placeholder="Search opportunities…"
              @input="navigate('opportunities')" /></label
          ><span class="demo-tag"
            ><span></span
            >{{
              [
                "portfolio",
                "ai",
                "acquisition",
                "production",
                "infrastructure",
              ].includes(page)
                ? "Private workspace"
                : "Survey demo"
            }}</span
          >
          <div class="notification-container">
            <button
              class="icon-button notification-button"
              aria-label="Show activity notifications"
              :aria-expanded="notificationOpen"
              @click="notificationOpen = !notificationOpen"
            >
              <Icon name="bell" /><i
                v-if="
                  workspace?.activities.some(
                    (a) => a.module === 'notifications',
                  )
                "
              ></i>
            </button>
            <div v-if="notificationOpen" class="notification-popover">
              <strong>Workspace activity</strong>
              <p
                v-for="activity in (workspace?.activities || []).slice(0, 4)"
                :key="activity.id"
              >
                {{ activity.message
                }}<small>{{ time(activity.createdAt) }}</small>
              </p>
              <button class="text-button" @click="navigate('automations')">
                View activity log
              </button>
            </div>
          </div>
          <span class="header-avatar" aria-label="Personal workspace">S</span>
        </div>
      </header>
      <main>
        <div v-if="error" class="error-banner" role="alert">
          <Icon name="info" /><span>{{ error }}</span
          ><button :disabled="busy" @click="load">Retry</button
          ><button aria-label="Dismiss error" @click="error = ''">
            <Icon name="close" :size="16" />
          </button>
        </div>
        <div v-if="loading" class="page-loading">
          <span class="spinner"></span>Loading your workspace…
        </div>
        <PortfolioView v-else-if="page === 'portfolio'" />
        <AIManagement v-else-if="page === 'ai'" />
        <AIRuntime v-else-if="page === 'infrastructure'" />
        <ProductionView v-else-if="page === 'production'" />
        <AcquisitionView v-else-if="page === 'acquisition'" />
        <template v-else-if="workspace">
          <div class="page-heading">
            <div>
              <p class="eyebrow">A LITTLE CLARITY. MORE OPPORTUNITY.</p>
              <h1>
                {{
                  page === "overview"
                    ? "Your income, in focus."
                    : currentNav.name
                }}
              </h1>
              <p class="page-description">
                {{
                  {
                    overview:
                      "A clear picture of your earnings and what’s worth your time.",
                    opportunities:
                      "Find the right opportunity. Make your time count.",
                    history:
                      "Every completed survey and payment, in one place.",
                    platforms: "One workspace. All your survey platforms.",
                    automations:
                      "Small automations that keep your workspace organized.",
                    settings: "Make this workspace work for you.",
                  }[page]
                }}
              </p>
            </div>
            <button
              class="button primary"
              :disabled="busy || !workspace.settings.modules.discovery"
              @click="scan"
            >
              <Icon name="refresh" :size="17" :class="{ spinning: busy }" />{{
                busy ? "Working…" : "Run mock scan"
              }}
            </button>
          </div>
          <div class="demo-banner">
            <span class="demo-banner-icon"><Icon name="info" :size="17" /></span
            ><span
              ><strong>You’re exploring a demo workspace.</strong> All surveys,
              connections and earnings are sample data.</span
            ><span class="banner-end">No live platform access</span>
          </div>

          <template v-if="page === 'overview'">
            <section class="stats-grid" aria-label="Earnings overview">
              <article class="stat-card">
                <div class="stat-label">
                  Total earnings<span class="stat-icon green"
                    ><Icon name="wallet" :size="18"
                  /></span>
                </div>
                <strong>{{ money(summary.totalEarningsCents) }}</strong>
                <p>
                  <span class="stat-caption positive"
                    ><Icon name="check" :size="13" />Received</span
                  ><span>All-time sample payments</span>
                </p>
              </article>
              <article class="stat-card">
                <div class="stat-label">
                  Pending earnings<span class="stat-icon amber"
                    ><Icon name="clock" :size="18"
                  /></span>
                </div>
                <strong>{{ money(summary.pendingEarningsCents) }}</strong>
                <p>
                  <span class="tiny-dot amber-dot"></span
                  ><span>Awaiting payment confirmation</span>
                </p>
              </article>
              <article class="stat-card">
                <div class="stat-label">
                  Available surveys<span class="stat-icon blue"
                    ><Icon name="surveys" :size="18"
                  /></span>
                </div>
                <strong
                  >{{ summary.availableSurveys
                  }}<small>opportunities</small></strong
                >
                <p>
                  <span class="stat-caption positive"
                    >{{ summary.connectedPlatforms }} platforms</span
                  ><span>enabled in demo</span>
                </p>
              </article>
              <article class="stat-card">
                <div class="stat-label">
                  Estimated earnings / hr<span class="stat-icon purple"
                    ><Icon name="trend" :size="18"
                  /></span>
                </div>
                <strong>{{ money(summary.estimatedHourlyCents) }}</strong>
                <p>
                  <span class="stat-caption neutral">Estimate</span
                  ><span>Time-weighted available surveys</span>
                </p>
              </article>
            </section>
            <div class="overview-columns">
              <section class="panel earnings-panel">
                <div class="panel-heading">
                  <div>
                    <h2>Earnings overview</h2>
                    <p>A little progress, day by day.</p>
                  </div>
                  <label class="select-wrap compact"
                    ><select
                      v-model.number="chartDays"
                      aria-label="Earnings date range"
                    >
                      <option :value="30">Last 30 days</option>
                      <option :value="7">Last 7 days</option></select
                    ><Icon name="down" :size="14"
                  /></label>
                </div>
                <EarningsChart
                  :payments="workspace.payments"
                  :days="chartDays"
                />
              </section>
              <section class="panel performance-panel">
                <div class="panel-heading">
                  <div>
                    <h2>Top platforms</h2>
                    <p>By received sample earnings</p>
                  </div>
                  <span class="icon-muted"
                    ><Icon name="layers" :size="18"
                  /></span>
                </div>
                <div class="performance-list">
                  <div
                    v-for="p in performance.slice(0, 4)"
                    :key="p.id"
                    class="performance-row"
                  >
                    <PlatformMark :platform="p" small />
                    <div class="performance-info">
                      <div>
                        <strong>{{ p.name }}</strong><span>{{
                          money(p.total)
                        }}</span>
                      </div>
                      <div class="progress-track">
                        <span
                          :style="{
                            width: `${performance[0]?.total ? (p.total / performance[0].total) * 100 : 0}%`,
                            background: p.color,
                          }"
                        ></span>
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  class="panel-footer-link"
                  @click="navigate('platforms')"
                >
                  Manage all {{ workspace.platforms.length }} platforms<Icon
                    name="chevron"
                    :size="15"
                  />
                </button>
              </section>
            </div>
            <section class="panel opportunities-panel">
              <div class="panel-heading">
                <div class="title-inline">
                  <h2>Worth your time</h2>
                  <span class="count-badge"
                    >{{ summary.availableSurveys }} available</span
                  >
                </div>
                <button class="text-button" @click="navigate('opportunities')">
                  View all opportunities <Icon name="chevron" :size="15" />
                </button>
              </div>
              <OpportunityTable
                :opportunities="summary.available.slice(0, 4)"
                :platforms="workspace.platforms"
                :threshold="workspace.settings.minHourlyCents"
                @select="review"
              />
              <div class="table-footnote">
                <Icon name="shield" :size="14" />Discovery is automated. Your
                responses always stay personal.<span
                  >All rewards shown in EUR · demo estimates</span
                >
              </div>
            </section>
            <div class="bottom-grid">
              <section class="panel recent-activity">
                <div class="panel-heading">
                  <h2>Recent activity</h2>
                  <button class="text-button" @click="navigate('automations')">
                    View log<Icon name="chevron" :size="14" />
                  </button>
                </div>
                <div
                  v-for="a in workspace.activities.slice(0, 2)"
                  :key="a.id"
                  class="activity-row"
                >
                  <span class="activity-symbol" :class="a.level"
                    ><Icon
                      :name="a.level === 'success' ? 'check' : 'info'"
                      :size="15"
                  /></span>
                  <div>
                    <p>{{ a.message }}</p>
                    <small>{{ time(a.createdAt) }}</small>
                  </div>
                </div>
              </section>
              <section class="target-card">
                <span class="target-icon"
                  ><Icon name="trend" :size="24"
                /></span>
                <div>
                  <h2>Set a standard for your time.</h2>
                  <p>
                    Your hourly target is
                    <strong>{{
                      money(workspace.settings.minHourlyCents)
                    }}</strong>. Find surveys that make it worthwhile.
                  </p>
                  <button class="text-button" @click="navigate('settings')">
                    Adjust your target<Icon name="chevron" :size="14" />
                  </button>
                </div>
              </section>
            </div>
          </template>

          <template v-else-if="page === 'opportunities'">
            <section class="panel">
              <div class="filters">
                <label class="filter-search"
                  ><Icon name="search" :size="17" /><input
                    v-model="search"
                    placeholder="Search surveys or platforms"
                    aria-label="Filter surveys" /></label
                ><label class="select-wrap"
                  ><select
                    v-model="selectedPlatform"
                    aria-label="Filter by platform"
                  >
                    <option value="all">All platforms</option>
                    <option
                      v-for="p in workspace.platforms"
                      :key="p.id"
                      :value="p.id"
                    >
                      {{ p.name }}
                    </option></select
                  ><Icon name="down" :size="14" /></label
                ><label class="select-wrap"
                  ><select
                    v-model="maxDuration"
                    aria-label="Maximum survey duration"
                  >
                    <option value="all">Any duration</option>
                    <option value="10">Up to 10 min</option>
                    <option value="15">Up to 15 min</option></select
                  ><Icon name="down" :size="14" /></label
                ><label class="checkbox-label"
                  ><input v-model="onlyTarget" type="checkbox" />Above my
                  target</label
                >
              </div>
              <div class="results-label">
                {{ available.length }} opportunities ·
                {{
                  workspace.settings.modules.ranking
                    ? "Ranked by estimated hourly earnings"
                    : "Discovery order · ranking paused"
                }}
              </div>
              <OpportunityTable
                :opportunities="available"
                :platforms="workspace.platforms"
                :threshold="workspace.settings.minHourlyCents"
                @select="review"
              />
            </section>
            <p class="help-text">
              <Icon name="info" :size="15" />Pausing an adapter stops future
              scans; previously discovered surveys remain visible until expiry.
            </p>
          </template>

          <template v-else-if="page === 'history'">
            <section class="stats-grid three">
              <article class="stat-card">
                <div class="stat-label">
                  Surveys completed<Icon name="check" :size="18" />
                </div>
                <strong>{{ summary.completedSurveys }}</strong>
                <p>Manually recorded sample completions</p>
              </article>
              <article class="stat-card">
                <div class="stat-label">
                  Received payments<Icon name="wallet" :size="18" />
                </div>
                <strong>{{ money(summary.totalEarningsCents) }}</strong>
                <p>Recorded as received</p>
              </article>
              <article class="stat-card">
                <div class="stat-label">
                  Awaiting payment<Icon name="clock" :size="18" />
                </div>
                <strong>{{ money(summary.pendingEarningsCents) }}</strong>
                <p>Record receipt when a payment arrives</p>
              </article>
            </section>
            <section class="panel">
              <div class="panel-heading">
                <h2>Survey & payment history</h2>
                <label class="select-wrap compact"
                  ><select
                    v-model="historyStatus"
                    aria-label="Filter payment status"
                  >
                    <option value="all">All statuses</option>
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option></select
                  ><Icon name="down" :size="14"
                /></label>
              </div>
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Survey</th>
                      <th>Completed</th>
                      <th>Reward</th>
                      <th>Payment</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="s in history" :key="s.id">
                      <td>
                        <div class="survey-name">
                          <PlatformMark
                            :platform="platform(s.platformId)"
                            small
                          />
                          <div>
                            <strong>{{ s.title }}</strong><span
                              class="subline"
                              >{{ platform(s.platformId)?.name }}</span
                            >
                          </div>
                        </div>
                      </td>
                      <td>{{ date(s.completedAt) }}</td>
                      <td class="money">{{ money(s.rewardCents) }}</td>
                      <td>
                        <span class="status-pill" :class="s.payment?.status">{{
                          s.payment?.status === "paid" ? "Paid" : "Pending"
                        }}</span>
                      </td>
                      <td>
                        <button
                          v-if="s.payment?.status === 'pending'"
                          class="button small-button secondary"
                          :disabled="busy"
                          @click="
                            act(
                              `/payments/${s.payment.id}`,
                              'PATCH',
                              { status: 'paid' },
                              'Demo payment marked as received',
                            )
                          "
                        >
                          Mark paid</button
                        ><span v-else class="muted">{{
                          date(s.payment?.paidAt)
                        }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div v-if="!history.length" class="empty-state">
                  No surveys with this payment status.
                </div>
              </div>
            </section>
          </template>

          <template v-else-if="page === 'platforms'">
            <div class="section-intro">
              <span class="soft-badge"
                >{{ summary.connectedPlatforms }} /
                {{ workspace.platforms.length }} mock adapters enabled</span
              ><span
                >Live connections require a separate permissions review.</span
              >
            </div>
            <div class="platform-grid">
              <article
                v-for="p in workspace.platforms"
                :key="p.id"
                class="panel platform-card"
              >
                <div class="platform-card-top">
                  <PlatformMark :platform="p" /><span
                    class="status-pill"
                    :class="p.enabled ? 'paid' : 'paused'"
                    >{{ p.enabled ? "Mock enabled" : "Paused" }}</span
                  >
                </div>
                <h2>{{ p.name }}</h2>
                <p class="platform-route">{{ p.route }}</p>
                <dl>
                  <div>
                    <dt>Participant API</dt>
                    <dd>Not verified</dd>
                  </div>
                  <div>
                    <dt>Email invitations</dt>
                    <dd>{{ p.email }}</dd>
                  </div>
                  <div>
                    <dt>Last mock sync</dt>
                    <dd>{{ time(p.lastSyncedAt) }}</dd>
                  </div>
                </dl>
                <div class="platform-actions">
                  <button
                    class="button secondary small-button"
                    :disabled="busy"
                    @click="togglePlatform(p)"
                  >
                    <Icon :name="p.enabled ? 'pause' : 'play'" :size="14" />{{
                      p.enabled ? "Pause adapter" : "Enable mock"
                    }}</button
                  ><a
                    :href="p.researchUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-button"
                    >Official source<Icon name="external" :size="13"
                  /></a>
                </div>
              </article>
            </div>
          </template>

          <template v-else-if="page === 'automations'">
            <section class="panel module-panel">
              <div class="panel-heading">
                <div>
                  <h2>Your automation toolkit</h2>
                  <p>Independent modules. Simple controls.</p>
                </div>
                <span class="soft-badge">Mock mode</span>
              </div>
              <div v-for="m in modules" :key="m.id" class="module-row">
                <span class="module-icon"
                  ><Icon :name="m.icon" :size="21"
                /></span>
                <div>
                  <h3>{{ m.name }}</h3>
                  <p>{{ m.description }}</p>
                </div>
                <button
                  class="switch"
                  role="switch"
                  :aria-checked="workspace.settings.modules[m.id]"
                  :aria-label="m.name"
                  :class="{ on: workspace.settings.modules[m.id] }"
                  :disabled="busy"
                  @click="toggleModule(m.id)"
                >
                  <span></span>
                </button>
              </div>
              <div class="scheduler-note">
                <Icon name="clock" :size="17" /><span
                  >Scheduled scans are
                  <strong>{{
                    workspace.meta.schedulerEnabled
                      ? `enabled, every ${workspace.meta.scanIntervalMinutes} minutes`
                      : "off"
                  }}</strong>.
                  {{
                    workspace.meta.schedulerEnabled
                      ? "Only enabled mock adapters are scanned."
                      : "Use Run mock scan to test discovery."
                  }}</span
                >
              </div>
            </section>
            <section class="panel log-panel">
              <div class="panel-heading">
                <div>
                  <h2>Activity log</h2>
                  <p>
                    The latest {{ workspace.activities.length }} events ·
                    retains up to 200
                  </p>
                </div>
                <Icon name="history" :size="18" />
              </div>
              <div
                v-for="a in workspace.activities"
                :key="a.id"
                class="activity-row"
              >
                <span class="activity-symbol" :class="a.level"
                  ><Icon
                    :name="a.level === 'success' ? 'check' : 'info'"
                    :size="16"
                /></span>
                <div>
                  <p>{{ a.message }}</p>
                  <small
                    >{{ date(a.createdAt) }} at {{ time(a.createdAt) }} ·
                    {{ a.module }}</small
                  >
                </div>
                <span class="log-level" :class="a.level">{{ a.level }}</span>
              </div>
            </section>
          </template>

          <template v-else-if="page === 'settings'">
            <div class="settings-grid">
              <section class="panel settings-panel">
                <div class="panel-heading">
                  <div>
                    <h2>Your earning preferences</h2>
                    <p>Highlight opportunities that meet your goals.</p>
                  </div>
                </div>
                <form
                  class="settings-form"
                  @submit.prevent="
                    act(
                      '/settings',
                      'PATCH',
                      { minHourlyCents: Math.round(Number(target) * 100) },
                      'Hourly target saved',
                    )
                  "
                >
                  <label for="hourly-target">Minimum hourly target</label>
                  <div class="currency-input">
                    <span>€</span
                    ><input
                      id="hourly-target"
                      v-model="target"
                      type="number"
                      min="0"
                      max="1000"
                      step="0.01"
                      required
                    /><span>/ hour</span>
                  </div>
                  <p>
                    Qualifying surveys get a green earnings badge. This is an
                    estimate based on reward and stated duration.
                  </p>
                  <button class="button primary" :disabled="busy">
                    Save preferences
                  </button>
                </form>
              </section>
              <section class="panel settings-panel">
                <div class="panel-heading"><h2>Workspace details</h2></div>
                <dl class="workspace-details">
                  <div>
                    <dt>Data mode</dt>
                    <dd>Mock data only</dd>
                  </div>
                  <div>
                    <dt>Storage</dt>
                    <dd>
                      {{
                        workspace.meta.storage === "memory"
                          ? "In memory · resets on restart"
                          : "MongoDB · persistent demo"
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt>Currency</dt>
                    <dd>EUR · sample values</dd>
                  </div>
                  <div>
                    <dt>Live connections</dt>
                    <dd>Disabled</dd>
                  </div>
                  <div>
                    <dt>Scheduled scans</dt>
                    <dd>
                      {{
                        workspace.meta.schedulerEnabled ? "Enabled" : "Disabled"
                      }}
                    </dd>
                  </div>
                </dl>
              </section>
              <section class="panel settings-panel">
                <div class="panel-heading">
                  <div>
                    <h2>AI & API usage</h2>
                    <p>Keep operating costs in view.</p>
                  </div>
                  <span class="status-pill paused">Not enabled</span>
                </div>
                <div class="usage-metrics">
                  <div>
                    <strong>{{ workspace.usage.calls }}</strong><span
                      >AI API calls</span
                    >
                  </div>
                  <div>
                    <strong>{{ money(workspace.usage.costCents) }}</strong><span
                      >API cost</span
                    >
                  </div>
                </div>
                <p class="settings-note">
                  These counters belong to the legacy survey demo. Open
                  AI-beheer for OpenRouter usage. This version makes no OpenAI
                  requests. An AI integration, budget enforcement and
                  token-based cost tracking are planned for a later phase. Mock
                  scans are limited to
                  {{ workspace.usage.limitCallsPerHour }} per hour.
                </p>
              </section>
              <section class="panel settings-panel">
                <div class="panel-heading"><h2>Automation preferences</h2></div>
                <div
                  v-for="m in modules"
                  :key="m.id"
                  class="module-row compact-module"
                >
                  <div>
                    <h3>{{ m.name }}</h3>
                  </div>
                  <button
                    class="switch"
                    role="switch"
                    :aria-checked="workspace.settings.modules[m.id]"
                    :aria-label="m.name"
                    :class="{ on: workspace.settings.modules[m.id] }"
                    :disabled="busy"
                    @click="toggleModule(m.id)"
                  >
                    <span></span>
                  </button>
                </div>
              </section>
            </div>
          </template>
          <footer class="page-footer">
            <span
              >Income Hub <span class="separator">·</span> A calmer way to
              manage opportunities.</span
            ><span
              ><Icon name="shield" :size="13" /> Built for responsible
              automation</span
            >
          </footer>
        </template>
        <div v-else class="empty-state">
          <Icon name="layers" :size="32" /><strong
            >Your workspace couldn’t load</strong
          ><span>Start the API with npm run dev, then retry.</span
          ><button class="button primary" @click="load">
            Retry connection
          </button>
        </div>
      </main>
    </div>
    <div v-if="toast" class="toast" role="status">
      <Icon name="check" :size="18" />{{ toast
      }}<button aria-label="Dismiss notification" @click="toast = ''">
        <Icon name="close" :size="15" />
      </button>
    </div>
    <dialog ref="modal" class="survey-dialog" @click="closeOnBackdrop">
      <template v-if="selected"
        ><div class="dialog-header">
          <PlatformMark :platform="platform(selected.platformId)" /><button
            class="icon-button"
            aria-label="Close survey details"
            @click="modal.close()"
          >
            <Icon name="close" />
          </button>
        </div>
        <span class="eyebrow"
          >MOCK OPPORTUNITY · {{ platform(selected.platformId)?.name }}</span
        >
        <h2>{{ selected.title }}</h2>
        <div class="dialog-metrics">
          <div>
            <span>Reward</span
            ><strong>{{ money(selected.rewardCents) }}</strong>
          </div>
          <div>
            <span>Duration</span
            ><strong>{{ selected.durationMinutes }} min</strong>
          </div>
          <div>
            <span>Est. / hour</span
            ><strong>{{ money(selected.hourlyCents) }}</strong>
          </div>
        </div>
        <p>
          This is sample data. The platform link opens the official homepage,
          not a real survey. Recording a demo completion only updates your local
          bookkeeping.
        </p>
        <div class="dialog-actions">
          <a
            class="button secondary"
            :href="selected.url"
            target="_blank"
            rel="noopener noreferrer"
            >Visit platform<Icon name="external" :size="15" /></a
          ><button class="button primary" :disabled="busy" @click="complete">
            Record demo completion
          </button>
        </div>
        <p v-if="error" class="dialog-error" role="alert">
          {{ error }}
        </p></template
      >
    </dialog>
  </div>
</template>
