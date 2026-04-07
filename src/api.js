// ═══════════════════════════════════════════════════════════
// MULA PRETA CRM - API CLIENT
// ═══════════════════════════════════════════════════════════
const BASE = "/api";

async function req(method, path, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const r = await fetch(BASE + path, opts);
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err.error || ("HTTP " + r.status));
  }
  return await r.json();
}

// ═══════ AUTH ═══════
export const apiLogin = (email, pw) => req("POST", "/login", { email, pw });

// ═══════ SETTINGS ═══════
export const apiGetSettings = () => req("GET", "/settings");
export const apiUpdateSetting = (key, value) => req("PUT", "/settings/" + key, { value });

// ═══════ STORES ═══════
export const apiGetStores = () => req("GET", "/stores");
export const apiCreateStore = (data) => req("POST", "/stores", data);
export const apiUpdateStore = (id, data) => req("PUT", "/stores/" + id, data);
export const apiDeleteStore = (id) => req("DELETE", "/stores/" + id);

// ═══════ USERS (Team) ═══════
export const apiGetUsers = () => req("GET", "/users");
export const apiCreateUser = (data) => req("POST", "/users", data);
export const apiUpdateUser = (id, data) => req("PUT", "/users/" + id, data);
export const apiDeleteUser = (id) => req("DELETE", "/users/" + id);

// ═══════ ARCHITECTS ═══════
export const apiGetArchs = () => req("GET", "/architects");
export const apiCreateArch = (data) => req("POST", "/architects", data);
export const apiBulkCreateArchs = (data) => req("POST", "/architects/bulk", data);
export const apiUpdateArch = (id, data) => req("PUT", "/architects/" + id, data);
export const apiDeleteArch = (id) => req("DELETE", "/architects/" + id);

// ═══════ EVENTS ═══════
export const apiGetEvents = () => req("GET", "/events");
export const apiCreateEvent = (data) => req("POST", "/events", data);
export const apiUpdateEvent = (id, data) => req("PUT", "/events/" + id, data);
export const apiDeleteEvent = (id) => req("DELETE", "/events/" + id);

// ═══════ SALES ═══════
export const apiGetSales = () => req("GET", "/sales");
export const apiCreateSale = (data) => req("POST", "/sales", data);
export const apiCreateSalesBulk = (data) => req("POST", "/sales", data);
export const apiUpdateSale = (id, data) => req("PUT", "/sales/" + id, data);
export const apiDeleteSale = (id) => req("DELETE", "/sales/" + id);

// ═══════ PIPELINE ═══════
export const apiGetPipeline = () => req("GET", "/pipeline");
export const apiUpdatePipeline = (id, data) => req("PUT", "/pipeline/" + id, data);

// ═══════ SEASONS ═══════
export const apiGetSeasons = () => req("GET", "/seasons");
export const apiCreateSeason = (data) => req("POST", "/seasons", data);
export const apiUpdateSeason = (id, data) => req("PUT", "/seasons/" + id, data);
export const apiDeleteSeason = (id) => req("DELETE", "/seasons/" + id);

// ═══════ ARCH POINTS ═══════
function ptsFromApi(p) { return { id:p.id, a:p.archId, s:p.seasonId, sales:p.sales || [], b:p.bonus || 0 }; }
function ptsToApi(p) { return { archId:p.a, seasonId:p.s, sales:p.sales || [], bonus:p.b || 0 }; }
export const apiGetArchPoints = () => req("GET", "/archpoints").then(function(rows) { return rows.map(ptsFromApi); });
export const apiCreateArchPoint = (data) => req("POST", "/archpoints", ptsToApi(data)).then(ptsFromApi);
export const apiUpdateArchPoint = (id, data) => req("PUT", "/archpoints/" + id, ptsToApi(data)).then(ptsFromApi);
export const apiDeleteArchPoint = (id) => req("DELETE", "/archpoints/" + id);

// ═══════ INTERACTIONS ═══════
function interFromApi(i) { return { id:i.id, archId:i.archId, type:i.type, date:i.date, time:i.time, user:i.userId, title:i.title, notes:i.notes }; }
function interToApi(i) { return { archId:i.archId, type:i.type, date:i.date, time:i.time, userId:i.user, title:i.title, notes:i.notes }; }
export const apiGetInteractions = () => req("GET", "/interactions").then(function(rows) { return rows.map(interFromApi); });
export const apiCreateInteraction = (data) => req("POST", "/interactions", interToApi(data)).then(interFromApi);
export const apiUpdateInteraction = (id, data) => req("PUT", "/interactions/" + id, interToApi(data)).then(interFromApi);
export const apiDeleteInteraction = (id) => req("DELETE", "/interactions/" + id);

// ═══════ TASKS ═══════
export const apiGetTasks = () => req("GET", "/tasks");
export const apiCreateTask = (data) => req("POST", "/tasks", data);
export const apiUpdateTask = (id, data) => req("PUT", "/tasks/" + id, data);
export const apiDeleteTask = (id) => req("DELETE", "/tasks/" + id);

// ═══════ DEALS ═══════
export const apiGetDeals = () => req("GET", "/deals");
export const apiCreateDeal = (data) => req("POST", "/deals", data);
export const apiUpdateDeal = (id, data) => req("PUT", "/deals/" + id, data);
export const apiDeleteDeal = (id) => req("DELETE", "/deals/" + id);

// ═══════ GOALS ═══════
export const apiGetGoals = () => req("GET", "/goals");
export const apiCreateGoal = (data) => req("POST", "/goals", data);
export const apiUpdateGoal = (id, data) => req("PUT", "/goals/" + id, data);
export const apiDeleteGoal = (id) => req("DELETE", "/goals/" + id);

// ═══════ COMMENTS ═══════
export const apiGetComments = () => req("GET", "/comments");
export const apiCreateComment = (data) => req("POST", "/comments", data);
export const apiDeleteComment = (id) => req("DELETE", "/comments/" + id);

// ═══════ BULK FETCH ═══════
export async function apiFetchAll() {
  const [archs, users, events, sales, pipeline, seasons, archpoints, interactions, tasks, deals, goals, comments, stores, settings] = await Promise.all([
    apiGetArchs(),
    apiGetUsers(),
    apiGetEvents(),
    apiGetSales(),
    apiGetPipeline(),
    apiGetSeasons(),
    apiGetArchPoints(),
    apiGetInteractions(),
    apiGetTasks(),
    apiGetDeals(),
    apiGetGoals(),
    apiGetComments(),
    apiGetStores(),
    apiGetSettings()
  ]);
  return { archs, users, events, sales, pipeline, seasons, archpoints, interactions, tasks, deals, goals, comments, stores, settings };
}
