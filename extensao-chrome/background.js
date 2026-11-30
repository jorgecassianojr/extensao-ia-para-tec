// src/state/repository.js
var emptyDraft = () => ({ revision: 0, captureId: null, source: { html: "", text: "", format: "auto" }, resultHtml: "", edited: false, sourceChanged: false });
function createRepository(storage) {
  let queue = Promise.resolve();
  const read = async () => ({ ...{ draft: emptyDraft(), preferences: { theme: "system", previewTheme: "follow", split: 45 }, pending: null, lastOrder: 0, notice: "" }, ...await storage.get() });
  function change(fn) {
    const job = queue.then(async () => {
      const state = await read();
      const result = fn(state);
      if (result?.ok === false) return { ...result, state };
      await storage.set(state);
      return { ok: true, state };
    });
    queue = job.catch(() => {
    });
    return job;
  }
  return {
    read: () => queue.then(read),
    stage: (capture) => change((s) => {
      if (capture.order <= Math.max(s.lastOrder, s.pending?.order || 0)) return { ok: false };
      s.pending = capture;
      s.notice = "";
    }),
    importCapture: (id, draft) => change((s) => {
      if (s.pending?.id !== id) return { ok: false };
      s.lastOrder = s.pending.order;
      s.draft = { ...emptyDraft(), ...draft, revision: s.draft.revision + 1, captureId: id };
      s.pending = null;
      s.notice = "";
    }),
    rejectCapture: (id, notice) => change((s) => {
      if (s.pending?.id !== id) return { ok: false };
      s.pending = null;
      s.notice = notice;
    }),
    saveDraft: (revision, draft) => change((s) => {
      if (s.draft.revision !== revision) return { ok: false, reason: "conflict" };
      s.draft = { ...draft, revision: revision + 1 };
    }),
    preferences: (p) => change((s) => {
      s.preferences = { ...s.preferences, ...p };
    }),
    notice: (text) => change((s) => {
      s.notice = text;
    }),
    empty: (notice) => change((s) => {
      s.draft = { ...emptyDraft(), revision: s.draft.revision + 1 };
      s.pending = null;
      s.notice = notice;
    }),
    clear: (revision) => change((s) => {
      if (s.draft.revision !== revision) return { ok: false, reason: "conflict" };
      s.draft = { ...emptyDraft(), revision: revision + 1 };
      s.pending = null;
      s.notice = "";
    })
  };
}

// src/state/tabs.js
function createTabManager(api, url) {
  let queue = Promise.resolve(), createdId = null;
  return () => {
    const job = queue.then(async () => {
      let tab;
      if (api.runtime?.getContexts) {
        const contexts = await api.runtime.getContexts({ contextTypes: ["TAB"], documentUrls: [url] });
        const c = contexts.find((c2) => c2.tabId >= 0);
        if (c) {
          tab = { id: c.tabId, windowId: c.windowId };
          createdId = null;
        }
        if (!tab && createdId !== null) {
          try {
            const candidate = await api.tabs.get(createdId);
            if (candidate.status === "loading" || candidate.pendingUrl === url || candidate.url === url) tab = candidate;
          } catch {
          }
        }
      } else {
        const tabs = await api.tabs.query({});
        tab = tabs.find((t) => t.url === url || t.pendingUrl === url);
      }
      if (!tab) {
        tab = await api.tabs.create({ url, active: true });
        createdId = tab.id;
      } else tab = await api.tabs.update(tab.id, { active: true });
      if (tab.windowId != null) await api.windows.update(tab.windowId, { focused: true });
      return tab.id;
    });
    queue = job.catch(() => {
    });
    return job;
  };
}

// src/images/geometry.js
function imageSize(width, height, ratio = 1) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) throw Error("A resposta n\xE3o possui uma \xE1rea vis\xEDvel para capturar.");
  if (height > 6e4 || width > 1e4) throw Error("A resposta \xE9 grande demais para um PNG \xFAnico. Baixe um trecho pelo conversor.");
  const scale = Math.min(ratio, 3e4 / height, 3e4 / width, Math.sqrt(48e6 / (width * height)));
  return { width: Math.ceil(width * scale), height: Math.ceil(height * scale), scale, reduced: scale < ratio };
}
function imageFilename(provider, sequence2) {
  if (!Number.isSafeInteger(sequence2) || sequence2 < 1) throw Error("N\xFAmero de imagem inv\xE1lido.");
  const source = provider === "claude" ? " claude" : provider === "chatgpt" ? " gpt" : provider === "gemini" ? " gemini" : "";
  return `resposta${source} ${String(sequence2).padStart(2, "0")}.png`;
}

// src/images/original.js
var lastCaptureAt = 0;
function dataUrlBlob(url) {
  const bytes = Uint8Array.from(atob(url.split(",")[1]), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: "image/png" });
}
async function captureOriginal(api, tab, onProgress = () => {
}) {
  const unwrap = (result) => {
    if (result[0]?.error) throw Error(result[0].error.message);
    const reply = result[0]?.result;
    if (reply?.ok === false) throw Error(reply.error);
    return reply?.value;
  };
  const command = async (method, arg) => unwrap(await api.scripting.executeScript({ target: { tabId: tab.id }, func: async (method2, arg2) => {
    try {
      const controller = globalThis.__iaTecShot;
      if (!controller && method2 !== "cleanup") throw Error("A p\xE1gina foi recarregada.");
      return { ok: true, value: await controller?.[method2](arg2) };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }, args: [method, arg ?? null] }));
  let canvas, context, aborted = false;
  const switched = (info) => {
    if (info.windowId === tab.windowId && info.tabId !== tab.id) aborted = true;
  };
  api.tabs.onActivated.addListener(switched);
  async function active() {
    const current = (await api.tabs.query({ active: true, windowId: tab.windowId }))[0];
    if (aborted || current?.id !== tab.id || current.url !== tab.url) throw Error("A aba ativa mudou. A convers\xE3o foi preservada; volte \xE0 IA para capturar a imagem.");
  }
  try {
    await active();
    const setup = await api.scripting.executeScript({ target: { tabId: tab.id }, files: ["screenshot-page.js"] });
    const info = unwrap(setup);
    if (!info?.height) throw Error("N\xE3o foi poss\xEDvel preparar a imagem original.");
    const renderScale = info.renderScale || 1;
    const size = imageSize(info.width / renderScale, info.height / renderScale, info.ratio * renderScale), screenScale = size.scale / renderScale;
    canvas = new OffscreenCanvas(size.width, size.height);
    context = canvas.getContext("2d");
    if (!context) throw Error("N\xE3o foi poss\xEDvel reservar mem\xF3ria para a imagem.");
    context.imageSmoothingQuality = "high";
    let offset = 0;
    const started = Date.now();
    while (offset < info.height - 1e-6) {
      if (Date.now() - started > 9e4) throw Error("A resposta demorou demais para capturar. Aumente a janela do Chrome e tente novamente.");
      let offsetX = 0, rowHeight = Infinity;
      while (offsetX < info.width - 1e-6) {
        await active();
        const tile = await command("step", { y: offset, x: offsetX });
        if (!tile?.height) throw Error("N\xE3o foi poss\xEDvel capturar um trecho da resposta.");
        await new Promise((resolve) => setTimeout(resolve, Math.max(80, 650 - (Date.now() - lastCaptureAt))));
        await active();
        await command("check", tile);
        lastCaptureAt = Date.now();
        const url = await api.tabs.captureVisibleTab(tab.windowId, { format: "png" });
        await active();
        await command("check", tile);
        const bitmap = await createImageBitmap(dataUrlBlob(url));
        try {
          const ratioX = bitmap.width / tile.viewport.width, ratioY = bitmap.height / tile.viewport.height;
          const start = Math.round(offset * screenScale), end = offset + tile.height >= info.height - 1e-6 ? size.height : Math.min(size.height, Math.round((offset + tile.height) * screenScale));
          const left = Math.round(offsetX * screenScale), right = offsetX + tile.width >= info.width - 1e-6 ? size.width : Math.min(size.width, Math.round((offsetX + tile.width) * screenScale));
          context.drawImage(bitmap, tile.x * ratioX, tile.y * ratioY, tile.width * ratioX, tile.height * ratioY, left, start, right - left, end - start);
        } finally {
          bitmap.close();
        }
        offsetX += tile.width;
        rowHeight = Math.min(rowHeight, tile.height);
      }
      offset += rowHeight;
      await onProgress(Math.min(99, Math.round(offset / info.height * 100)));
    }
    const blob = await canvas.convertToBlob({ type: "image/png" });
    return { blob, ...size };
  } finally {
    api.tabs.onActivated.removeListener(switched);
    try {
      await command("cleanup");
    } catch {
    }
    if (canvas) {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
}

// src/images/database.js
var opening;
function database() {
  return opening ||= new Promise((resolve, reject) => {
    const request = indexedDB.open("ia-tec-images", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("items");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function imageData(action, key, value) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("items", action === "get" ? "readonly" : "readwrite");
    const store = transaction.objectStore("items");
    const request = action === "get" ? store.get(key) : action === "delete" ? store.delete(key) : store.put(value, key);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || Error("Armazenamento interrompido."));
  });
}

// src/images/save.js
var FOLDER_TIMEOUT_MS = 5e3;
var PROVIDERS = ["claude", "chatgpt", "gemini"];
function folderPermission(directory, ms = FOLDER_TIMEOUT_MS) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error("A pasta escolhida n\xE3o respondeu (o Chrome pode ter sido atualizado). Clique em \u201CEscolher pasta\u201D e selecione a pasta de novo.")), ms);
  });
  return Promise.race([directory.queryPermission({ mode: "readwrite" }), late]).finally(() => clearTimeout(timer));
}
async function saveResponseImage(blob, provider, options = {}) {
  const source = PROVIDERS.includes(provider) ? provider : "manual";
  return navigator.locks.request(`ia-tec-image-sequence-${source}`, async () => {
    const directory = options.directory === void 0 ? await imageData("get", "directory") : options.directory;
    if (directory && await folderPermission(directory, options.folderTimeoutMs) !== "granted") throw Error("Renove o acesso \xE0 pasta em \u201CPermitir acesso\u201D e baixe a imagem novamente.");
    const key = `image-sequence-${source}`;
    let sequence2 = (await imageData("get", key) || 0) + 1, filename;
    while (true) {
      filename = imageFilename(source, sequence2);
      if (!directory) break;
      try {
        await directory.getFileHandle(filename);
        sequence2++;
      } catch (error) {
        if (error.name === "NotFoundError") break;
        throw error;
      }
    }
    const result = await saveImage(blob, filename, { ...options, directory });
    await imageData("put", key, sequence2);
    return { ...result, filename };
  });
}
async function saveImage(blob, filename, { directory, downloads = globalThis.chrome?.downloads, folderTimeoutMs } = {}) {
  if (directory === void 0) directory = await imageData("get", "directory");
  if (directory) {
    if (await folderPermission(directory, folderTimeoutMs) !== "granted") throw Error("Renove o acesso \xE0 pasta em \u201CPermitir acesso\u201D e baixe a imagem novamente.");
    const file = await directory.getFileHandle(filename, { create: true });
    const writer = await file.createWritable();
    try {
      await writer.write(blob);
      await writer.close();
    } catch (error) {
      try {
        await writer.abort();
      } catch {
      }
      throw error;
    }
    return { destination: directory.name, message: `Imagem salva em ${directory.name}.` };
  }
  if (downloads) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    const downloadId = await downloads.download({ url: `data:image/png;base64,${btoa(binary)}`, filename: `IA para TEC/${filename}`, saveAs: false, conflictAction: "uniquify" });
    return { downloadId, destination: "Downloads/IA para TEC", message: "Download iniciado em Downloads/IA para TEC. Confira a conclus\xE3o nos downloads do Chrome." };
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
  return { destination: "Downloads", message: "Download da imagem iniciado." };
}

// src/capture/source-tab.js
function isConversation(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "claude.ai" && /^\/chat\/[^/]+/.test(u.pathname) || u.hostname === "chatgpt.com" && /\/c\/[^/]+/.test(u.pathname) || u.hostname === "gemini.google.com" && /^(\/u\/\d+)?\/(app|gem\/[^/]+)\/[^/]+/.test(u.pathname));
  } catch {
    return false;
  }
}
function selectSourceTab(clicked, tabs) {
  if (isConversation(clicked?.url)) return clicked;
  return tabs.filter((tab) => isConversation(tab.url)).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0) || b.id - a.id)[0] || null;
}
async function resolveSourceTab(api, clicked) {
  const tabs = await api.tabs.query({ url: ["https://claude.ai/*", "https://chatgpt.com/*", "https://gemini.google.com/*"] });
  const chosen = selectSourceTab(clicked, tabs);
  if (!chosen) return null;
  if (chosen.id !== clicked?.id) {
    await api.windows.update(chosen.windowId, { focused: true });
    await api.tabs.update(chosen.id, { active: true });
  }
  const deadline = Date.now() + 15e3;
  while (Date.now() < deadline) {
    const current = await api.tabs.get(chosen.id);
    if (current.status !== "loading") return isConversation(current.url) ? current : null;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw Error("A conversa ainda est\xE1 carregando. Aguarde e tente novamente.");
}

// src/alerts/claude-usage.js
var USAGE_THRESHOLD = 90;
var BEFORE_RESET_MS = 60 * 60 * 1e3;
var SAME_WINDOW_MS = 10 * 60 * 1e3;
var POLL_ALARM = "claude-uso-5h";
var WAKE_ALARM = "claude-reset-1h";
var POLL_MINUTES = 3;
var STORE = "claudeUsageAlerts";
function sessionLimit(usage) {
  const hasList = Array.isArray(usage?.limits) && usage.limits.length > 0;
  const entry = hasList ? usage.limits.find((limit) => limit.kind === "session") : null;
  const raw = hasList ? entry && { percent: entry.percent, resetsAt: entry.resets_at } : usage?.five_hour && { percent: usage.five_hour.utilization, resetsAt: usage.five_hour.resets_at };
  const resetsAt = raw?.resetsAt ? Date.parse(raw.resetsAt) : NaN;
  if (!Number.isFinite(resetsAt) || typeof raw.percent !== "number") return null;
  return { percent: raw.percent, resetsAt };
}
function checkSession(limit, sent, now) {
  if (!limit || limit.resetsAt <= now) return { alerts: [], sent, wakeAt: null };
  const sameWindow = Boolean(sent) && Math.abs(sent.resetsAt - limit.resetsAt) < SAME_WINDOW_MS;
  const warnAt = limit.resetsAt - BEFORE_RESET_MS;
  const usage = limit.percent >= USAGE_THRESHOLD && !(sameWindow && sent.usage);
  const reset = now >= warnAt && !(sameWindow && sent.reset);
  const alerts = [...usage ? ["usage"] : [], ...reset ? ["reset"] : []];
  const next = { resetsAt: limit.resetsAt, usage: usage || sameWindow && sent.usage === true, reset: reset || sameWindow && sent.reset === true };
  return { alerts, sent: next, wakeAt: next.reset ? null : warnAt };
}
function alertText(kind, limit, now) {
  const at = new Date(limit.resetsAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (kind === "usage") return { title: `Claude: ${USAGE_THRESHOLD}% do limite de 5 horas`, message: `Voc\xEA j\xE1 usou ${limit.percent}% do limite de 5 horas. Ele reseta \xE0s ${at}.` };
  const minutes = Math.max(1, Math.round((limit.resetsAt - now) / 6e4));
  return { title: "Claude: limite de 5 horas reseta em 1 hora", message: `Faltam ${minutes} min para o reset (\xE0s ${at}). Uso atual: ${limit.percent}%.` };
}
function createUsageWatcher(api, fetchImpl = fetch, now = Date.now, onAlert = async () => {
}) {
  async function check() {
    try {
      const org = (await api.cookies.get({ url: "https://claude.ai", name: "lastActiveOrg" }))?.value;
      if (!org) return;
      const response = await fetchImpl(`https://claude.ai/api/organizations/${encodeURIComponent(org)}/usage`, { credentials: "include" });
      if (!response.ok) {
        console.warn("Alertas do Claude: /usage respondeu", response.status);
        return;
      }
      const limit = sessionLimit(await response.json());
      const { [STORE]: previous } = await api.storage.local.get(STORE);
      const time = now(), result = checkSession(limit, previous, time);
      if (result.sent !== previous) await api.storage.local.set({ [STORE]: result.sent });
      for (const kind of result.alerts) {
        const { title, message } = alertText(kind, limit, time);
        await onAlert({ id: `${kind}-${limit.resetsAt}`, title, message });
        await api.notifications.create(`${STORE}-${kind}-${limit.resetsAt}`, { type: "basic", iconUrl: "icons/128.png", title, message, priority: 2 });
      }
      if (result.wakeAt) await api.alarms.create(WAKE_ALARM, { when: result.wakeAt });
    } catch (error) {
      console.warn("Alertas do Claude: verifica\xE7\xE3o falhou", error);
    }
  }
  async function start() {
    api.alarms.onAlarm.addListener((alarm) => alarm.name === POLL_ALARM || alarm.name === WAKE_ALARM ? check() : void 0);
    if (!await api.alarms.get(POLL_ALARM)) {
      await api.alarms.create(POLL_ALARM, { periodInMinutes: POLL_MINUTES });
      await check();
    }
  }
  return { check, start };
}

// src/alerts/claude-banner.js
var BANNERS_KEY = "claudeUsageBanners";
var CLAUDE_TABS = "https://claude.ai/*";
function renderBanners(banners, doc = document, api = chrome) {
  const KEY = "claudeUsageBanners", HOST = "ia-tec-claude-alerts";
  const style = `
  .stack{position:fixed;top:16px;right:16px;z-index:2147483647;display:flex;flex-direction:column;gap:10px;width:min(360px,calc(100vw - 32px));font-family:"Source Sans Pro","Trebuchet MS",Tahoma,sans-serif}
  .card{position:relative;box-sizing:border-box;padding:12px 44px 12px 14px;background:#fff;color:#333;border:1px solid #d5d5d5;border-left:5px solid #256b87;border-radius:5px;box-shadow:0 6px 24px rgba(0,0,0,.28)}
  strong{display:block;font-size:16px;font-weight:600;line-height:1.25}
  p{margin:4px 0 0;font-size:14px;line-height:1.4;color:#444}
  button{position:absolute;top:8px;right:8px;width:30px;height:30px;border:0;border-radius:5px;background:transparent;color:#333;font-size:22px;line-height:1;cursor:pointer}
  button:hover{background:#e9eff1}
  button:focus-visible{outline:2px solid #1879ab;outline-offset:1px}`;
  const sync = (list) => {
    let host = doc.getElementById(HOST);
    if (!list.length) {
      host?.remove();
      return;
    }
    if (!host) {
      host = doc.createElement("div");
      host.id = HOST;
      const root = host.attachShadow({ mode: "open" });
      const sheet = doc.createElement("style");
      sheet.textContent = style;
      const stack2 = doc.createElement("div");
      stack2.className = "stack";
      stack2.setAttribute("role", "region");
      stack2.setAttribute("aria-label", "Avisos do limite do Claude");
      root.append(sheet, stack2);
      doc.documentElement.append(host);
    }
    const stack = host.shadowRoot.querySelector(".stack"), ids = new Set(list.map((banner) => banner.id));
    for (const card of [...stack.children]) if (!ids.has(card.dataset.id)) card.remove();
    const shown = new Set([...stack.children].map((card) => card.dataset.id));
    for (const banner of list.filter((item) => !shown.has(item.id))) {
      const card = doc.createElement("div");
      card.className = "card";
      card.dataset.id = banner.id;
      card.setAttribute("role", "alert");
      const title = doc.createElement("strong");
      title.textContent = banner.title;
      const message = doc.createElement("p");
      message.textContent = banner.message;
      const close = doc.createElement("button");
      close.type = "button";
      close.textContent = "\xD7";
      close.title = "Fechar";
      close.setAttribute("aria-label", "Fechar aviso");
      close.addEventListener("click", async () => {
        card.remove();
        const { [KEY]: current = [] } = await api.storage.local.get(KEY);
        await api.storage.local.set({ [KEY]: current.filter((item) => item.id !== banner.id) });
      });
      card.append(title, message, close);
      stack.append(card);
    }
  };
  sync(banners);
  const view = doc.defaultView;
  if (view && !view.__iaTecClaudeAlerts) {
    view.__iaTecClaudeAlerts = true;
    api.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes[KEY]) sync(changes[KEY].newValue || []);
    });
  }
}
function createBannerManager(api) {
  async function pending() {
    return (await api.storage.local.get(BANNERS_KEY))[BANNERS_KEY] || [];
  }
  async function show(tabs) {
    const banners = await pending();
    if (!banners.length) return;
    await Promise.all(tabs.map((tab) => api.scripting.executeScript({ target: { tabId: tab.id }, func: renderBanners, args: [banners] }).catch((error) => console.warn("Alertas do Claude: n\xE3o foi poss\xEDvel mostrar o aviso na aba", error))));
  }
  async function add(banner) {
    const banners = await pending();
    if (!banners.some((item) => item.id === banner.id)) await api.storage.local.set({ [BANNERS_KEY]: [...banners, banner] });
    await show(await api.tabs.query({ url: CLAUDE_TABS }));
  }
  function start() {
    api.tabs.onUpdated.addListener((tabId, change, tab) => change.status === "complete" && tab.url?.startsWith("https://claude.ai/") ? show([{ id: tabId }]) : void 0);
  }
  return { add, start };
}

// extension/background.js
var repo = createRepository({ get: async () => (await chrome.storage.local.get("workspace")).workspace, set: async (workspace) => chrome.storage.local.set({ workspace }) });
var ensureTab = createTabManager(chrome, chrome.runtime.getURL("index.html"));
var sequence = Date.now() * 1e3;
var capturing = false;
var reasons = { unsupported: "Abra uma conversa no Claude, ChatGPT ou Gemini e clique no \xEDcone para capturar.", streaming: "A resposta ainda est\xE1 sendo gerada. Aguarde terminar e clique novamente.", empty: "N\xE3o foi encontrada uma resposta com texto. Voc\xEA pode colar manualmente.", "unknown-layout": "N\xE3o reconheci a resposta nesta p\xE1gina. Voc\xEA pode copiar e colar manualmente.", failed: "N\xE3o foi poss\xEDvel capturar. Recarregue a conversa e tente novamente." };
async function notify() {
  try {
    await chrome.runtime.sendMessage({ type: "STATE_CHANGED" });
  } catch {
  }
}
async function handleAction(tab) {
  if (capturing) return;
  capturing = true;
  const order = ++sequence;
  try {
    tab = await resolveSourceTab(chrome, tab);
    if (!tab) {
      await repo.empty("Nenhuma conversa do Claude, ChatGPT ou Gemini est\xE1 aberta. Abra uma conversa ou cole uma resposta.");
      await imageData("delete", "original");
      await ensureTab();
      await notify();
      return;
    }
    const sourceId = tab.id, sourceUrl = tab.url;
    const results = await chrome.scripting.executeScript({ target: { tabId: sourceId }, files: ["capture.js"] });
    const result = results[0]?.result;
    if (result?.ok) {
      const capture = { ...result.capture, id: crypto.randomUUID(), order, sourceUrl };
      await repo.stage(capture);
      const state = await repo.read();
      if (state.preferences.autoImage !== false) {
        await chrome.action.setBadgeBackgroundColor({ color: "#256b87" });
        await chrome.action.setBadgeText({ text: "PNG" });
        try {
          const image = await captureOriginal(chrome, tab, (percent) => chrome.action.setBadgeText({ text: `${percent}%` }));
          const record = { ...image, captureId: capture.id, provider: capture.provider, status: "ready", message: "Imagem original pronta para baixar." };
          await imageData("put", "original", record);
          try {
            const saved = await saveResponseImage(record.blob, capture.provider);
            record.status = "sent";
            record.filename = saved.filename;
            record.message = saved.message + (record.reduced ? " A resolu\xE7\xE3o foi ajustada para manter toda a resposta em um \xFAnico PNG." : "");
          } catch (error) {
            record.message = `A imagem foi capturada, mas n\xE3o foi salva na pasta. ${error.message}`;
          }
          await imageData("put", "original", record);
        } catch (error) {
          await imageData("put", "original", { captureId: capture.id, status: "failed", message: `O texto foi convertido, mas o PNG original n\xE3o foi gerado. ${error.message || "Tente novamente na aba da IA."}` });
        }
      } else await imageData("put", "original", { captureId: capture.id, status: "off", message: "Captura autom\xE1tica de imagem desativada." });
    } else await repo.notice(reasons[result?.reason] || reasons.failed);
    await ensureTab();
    await notify();
  } catch {
    await chrome.action.setBadgeText({ text: "!" });
    await chrome.action.setBadgeBackgroundColor({ color: "#ad3b2f" });
    try {
      await repo.notice(reasons.failed);
      await ensureTab();
      await notify();
    } catch {
    }
  } finally {
    capturing = false;
    await chrome.action.setBadgeText({ text: "" });
  }
}
chrome.action.onClicked.addListener(handleAction);
var claudeBanners = createBannerManager(chrome);
claudeBanners.start();
createUsageWatcher(chrome, fetch, Date.now, claudeBanners.add).start();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL("index.html")) return;
  const run = async () => {
    switch (message.type) {
      case "GET_STATE":
        return { ok: true, state: await repo.read() };
      case "IMPORT_CAPTURE":
        await chrome.action.setBadgeText({ text: "" });
        return repo.importCapture(message.id, message.draft);
      case "REJECT_CAPTURE":
        return repo.rejectCapture(message.id, message.notice);
      case "SAVE_DRAFT":
        return repo.saveDraft(message.expectedRevision, message.draft);
      case "SAVE_PREFERENCES":
        return repo.preferences(message.preferences);
      case "CLEAR_DRAFT":
        return repo.clear(message.expectedRevision);
      default:
        return { ok: false, reason: "unknown-message" };
    }
  };
  run().then(respond).catch(() => respond({ ok: false, reason: "storage", error: "N\xE3o foi poss\xEDvel salvar localmente. Mantenha esta aba aberta e copie seu texto." }));
  return true;
});
export {
  handleAction
};
