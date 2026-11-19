var IATecScreenshot = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/images/page-capture.js
  var page_capture_exports = {};
  __export(page_capture_exports, {
    prepareOriginal: () => prepareOriginal
  });

  // src/capture/shared.js
  function visible(element) {
    for (let node = element; node?.nodeType === 1; node = node.parentElement) {
      if (node.hidden || node.getAttribute("aria-hidden") === "true") return false;
      const style = node.ownerDocument.defaultView.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
    return true;
  }
  function stopping(document2) {
    return Array.from(document2.querySelectorAll("button")).some((e) => visible(e) && (/stop-button|stop-response/.test(e.getAttribute("data-testid") || "") || /^(stop generating|stop response|parar de gerar|interromper resposta|parar resposta)$/i.test(e.getAttribute("aria-label") || e.textContent.trim())));
  }

  // src/capture/claude.js
  function locateClaude(document2) {
    const messages = Array.from(document2.querySelectorAll('[data-testid="assistant-message"]')).filter(visible);
    const latest = messages.at(-1);
    if (stopping(document2) || latest?.getAttribute("data-is-streaming") === "true") return { ok: false, reason: "streaming" };
    if (!latest) return { ok: false, reason: "unknown-layout" };
    const blocks = Array.from(latest.querySelectorAll("[data-perf-reply-text]")).filter(visible);
    if (!blocks.length) return { ok: false, reason: "unknown-layout" };
    return { ok: true, blocks, root: latest, provider: "claude" };
  }

  // src/capture/chatgpt.js
  function locateChatGPT(document2) {
    if (stopping(document2)) return { ok: false, reason: "streaming" };
    let messages = Array.from(document2.querySelectorAll('[data-local-conversation-final-assistant="true"]')).filter(visible);
    let blockSelector = '[data-markdown-text-style="assistant-message"]';
    if (!messages.length) {
      messages = Array.from(document2.querySelectorAll('[data-message-author-role="assistant"]')).filter(visible);
      blockSelector = ".markdown";
    }
    const latest = messages.at(-1);
    if (!latest) return { ok: false, reason: "unknown-layout" };
    if (latest.matches('[data-is-streaming="true"]') || latest.querySelector('[data-is-streaming="true"],.result-streaming')) return { ok: false, reason: "streaming" };
    const blocks = Array.from(latest.querySelectorAll(blockSelector)).filter(visible);
    if (!blocks.length) return { ok: false, reason: "unknown-layout" };
    return { ok: true, blocks, root: latest, provider: "chatgpt" };
  }

  // src/capture/gemini.js
  function locateGemini(document2) {
    const latest = Array.from(document2.querySelectorAll("model-response")).filter(visible).at(-1);
    const busy = latest?.querySelector('.markdown[aria-busy="true"],.model-response-label-announcer[aria-busy="true"]');
    if (stopping(document2) || busy || Array.from(document2.querySelectorAll("button.send-button.stop")).some(visible)) return { ok: false, reason: "streaming" };
    if (!latest) return { ok: false, reason: "unknown-layout" };
    const blocks = Array.from(latest.querySelectorAll("message-content .markdown")).filter(visible);
    if (!blocks.length) return { ok: false, reason: "unknown-layout" };
    const parts = blocks.flatMap(columnParts);
    return { ok: true, blocks, root: latest, provider: "gemini", parts: parts.length ? parts : blocks, unclip: true };
  }
  function columnParts(block) {
    const width = block.getBoundingClientRect().width, parts = [], style = (node) => node.ownerDocument.defaultView.getComputedStyle(node);
    const wrapper = (node) => (node.tagName === "DIV" || node.tagName.includes("-")) && node.children.length && !Array.from(node.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
    const painted = (style2) => style2.backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(style2.borderTopWidth) || parseFloat(style2.borderLeftWidth);
    (function walk(node) {
      for (const child of node.children) {
        if (style(child).display === "contents") {
          walk(child);
          continue;
        }
        const box = child.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        if (box.width >= width - 1 && wrapper(child) && !painted(style(child))) walk(child);
        else parts.push(child);
      }
    })(block);
    return parts;
  }

  // src/images/page-capture.js
  async function prepareOriginal() {
    const found = location.hostname === "claude.ai" ? locateClaude(document) : location.hostname === "chatgpt.com" ? locateChatGPT(document) : location.hostname === "gemini.google.com" ? locateGemini(document) : { ok: false };
    if (!found.ok) throw Error("A resposta mudou ou ainda est\xE1 sendo gerada.");
    globalThis.__iaTecShot?.cleanup();
    const { root, blocks } = found, changes = [], scrolls = [], selection = getSelection(), ranges = [];
    for (let i = 0; i < selection.rangeCount; i++) ranges.push(selection.getRangeAt(i).cloneRange());
    selection.removeAllRanges();
    let scroller = root.parentElement;
    while (scroller !== document.scrollingElement && scroller && !(scroller.clientHeight > 0 && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    scroller ||= document.scrollingElement;
    for (let n = root.parentElement; n; n = n.parentElement) scrolls.push([n, n.scrollLeft, n.scrollTop]);
    function set(node, property, value) {
      changes.push([node, property, node.style.getPropertyValue(property), node.style.getPropertyPriority(property)]);
      node.style.setProperty(property, value, "important");
    }
    const renderScale = 1;
    for (let node = root.parentElement; node && node !== scroller; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/hidden|clip|auto|scroll/.test(style.overflowX + " " + style.overflowY)) set(node, "overflow", "visible");
    }
    set(scroller, "overflow-x", "hidden");
    for (const [node] of scrolls) {
      set(node, "scroll-behavior", "auto");
      set(node, "overflow-anchor", "none");
      set(node, "scroll-snap-type", "none");
    }
    const spacer = document.createElement("div");
    spacer.setAttribute("aria-hidden", "true");
    spacer.style.cssText = `height:${innerHeight}px;min-height:${innerHeight}px;flex-shrink:0;pointer-events:none;`;
    const spacerHost = scroller === document.scrollingElement ? document.body : scroller;
    if (getComputedStyle(spacerHost).flexDirection === "column-reverse") spacerHost.prepend(spacer);
    else spacerHost.append(spacer);
    for (const node of document.querySelectorAll("body *")) {
      if (node === spacer || root.contains(node) || node.contains(root)) continue;
      if (getComputedStyle(node).visibility !== "hidden") set(node, "visibility", "hidden");
    }
    const badge = document.createElement("div");
    badge.textContent = "Capturando a resposta\u2026 mantenha esta aba ativa.";
    badge.style.cssText = "position:fixed!important;top:8px!important;right:16px!important;z-index:2147483647!important;background:#242525!important;color:#fff!important;padding:9px 14px!important;font:14px system-ui!important;border-radius:5px!important;pointer-events:none!important";
    document.body.append(badge);
    let cancelled = false, cleaned = false, timer;
    const cancel = () => {
      cancelled = true;
    };
    const key = (e) => {
      if (["Escape", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) cancel();
    };
    document.addEventListener("wheel", cancel, { capture: true, passive: true });
    document.addEventListener("touchmove", cancel, { capture: true, passive: true });
    document.addEventListener("keydown", key, true);
    const mute = (e) => e.stopImmediatePropagation();
    addEventListener("scroll", mute, true);
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(timer);
      spacer.remove();
      badge.remove();
      for (const [node, property, value, priority] of changes.reverse()) {
        if (value) node.style.setProperty(property, value, priority);
        else node.style.removeProperty(property);
      }
      for (const [node, left, top] of scrolls) node.scrollTo({ left, top, behavior: "instant" });
      selection.removeAllRanges();
      for (const range of ranges) {
        try {
          selection.addRange(range);
        } catch {
        }
      }
      document.removeEventListener("wheel", cancel, true);
      document.removeEventListener("touchmove", cancel, true);
      document.removeEventListener("keydown", key, true);
      removeEventListener("scroll", mute, true);
      delete globalThis.__iaTecShot;
    }
    timer = setTimeout(cleanup, 12e4);
    const parts = [...found.parts || blocks];
    function bounds() {
      const rects = parts.map((b) => b.getBoundingClientRect());
      const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
      return { left, top, width: Math.max(...rects.map((r) => r.right)) - left, height: Math.max(...rects.map((r) => r.bottom)) - top };
    }
    const viewport = { width: innerWidth, height: innerHeight };
    let initial;
    const settle = () => new Promise((resolve) => {
      const timeout = setTimeout(resolve, 200);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        clearTimeout(timeout);
        resolve();
      }));
    });
    function assertStable() {
      if (cleaned || cancelled || document.hidden) throw Error("Captura interrompida. Mantenha a aba da IA ativa, sem rolar, e tente novamente.");
      if (!root.isConnected || blocks.some((b2) => !b2.isConnected) || innerWidth !== viewport.width || innerHeight !== viewport.height) throw Error("A p\xE1gina mudou durante a captura. Tente novamente.");
      const b = bounds();
      if (initial && (Math.abs(b.width - initial.width) > 1 || Math.abs(b.height - initial.height) > 1)) throw Error("O tamanho da resposta mudou durante a captura. Aguarde o carregamento e tente novamente.");
      return b;
    }
    try {
      let check = function(tile) {
        const b = assertStable();
        if (Math.abs(b.top + tile.offset - tile.y) > 1 || Math.abs(b.left + tile.offsetX - tile.x) > 1) throw Error("A p\xE1gina rolou durante a captura. Tente novamente.");
        for (let y = tile.y + 2; y < tile.y + tile.height; y += 32) for (const fraction of [0.03, 0.5, 0.97]) {
          const node = document.elementFromPoint(tile.x + tile.width * fraction, y);
          if (node && !root.contains(node) && !node.contains(root) && !blocks.some((block) => node.contains(block))) throw Error("Uma janela ou controle est\xE1 cobrindo a resposta. Feche-o e tente novamente.");
        }
        return true;
      };
      for (const block of blocks) for (const el of block.querySelectorAll("*")) {
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3 && /auto|scroll/.test(getComputedStyle(el).overflowX)) {
          set(el, "overflow", "visible");
          set(el, "contain", "none");
          parts.push(...el.children);
          if (found.unclip) {
            for (let up = el.parentElement; up && up !== root; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible") set(up, "overflow", "visible");
          }
        }
      }
      await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1800))]);
      await settle();
      initial = bounds();
      spacer.style.height = spacer.style.minHeight = `${Math.ceil(initial.height + innerHeight)}px`;
      spacer.style.width = `${Math.ceil(initial.width + innerWidth)}px`;
      blocks[0].scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
      await settle();
      initial = bounds();
      async function step({ y: offset, x: offsetX = 0 }) {
        let b = assertStable();
        const clip = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight, left: 0, right: innerWidth } : scroller.getBoundingClientRect();
        const safeTop = Math.max(0, clip.top + scroller.clientTop) + 72, safeBottom = Math.min(innerHeight, clip.bottom) - 160;
        const safeLeft = Math.max(0, clip.left + scroller.clientLeft) + 8, safeRight = Math.min(innerWidth, clip.left + scroller.clientLeft + scroller.clientWidth) - 8;
        if (safeBottom - safeTop < 120) throw Error("Aumente a altura da janela do Chrome para capturar a resposta.");
        for (let attempt = 0; attempt < 4; attempt++) {
          b = assertStable();
          scroller.scrollTo({ top: scroller.scrollTop + b.top + offset - safeTop, left: scroller.scrollLeft + b.left + offsetX - safeLeft, behavior: "instant" });
          await settle();
          b = assertStable();
          const x = b.left + offsetX, y = b.top + offset;
          const remainingHeight = initial.height - offset, remainingWidth = initial.width - offsetX;
          let height = Math.min(remainingHeight, safeBottom - y), width = Math.min(remainingWidth, safeRight - x);
          if (height > 0 && remainingHeight - height > 0 && remainingHeight - height < 1) height = remainingHeight;
          if (width > 0 && remainingWidth - width > 0 && remainingWidth - width < 1) width = remainingWidth;
          if (y < safeTop - 2 || height <= 0 || x < safeLeft - 2 || width <= 0) continue;
          await settle();
          const settled = assertStable();
          if (Math.abs(settled.top - b.top) > 1 || Math.abs(settled.left - b.left) > 1) continue;
          const tile = { x, y, width, height, offset, offsetX, viewport };
          check(tile);
          return tile;
        }
        throw Error("A p\xE1gina n\xE3o manteve a posi\xE7\xE3o necess\xE1ria para capturar a resposta. Aguarde a rolagem parar e tente novamente.");
      }
      globalThis.__iaTecShot = { step, check, cleanup };
      return { ...initial, viewport, ratio: devicePixelRatio, renderScale };
    } catch (error) {
      cleanup();
      throw error;
    }
  }
  return __toCommonJS(page_capture_exports);
})();
IATecScreenshot.prepareOriginal().then(value=>({ok:true,value}),error=>({ok:false,error:error.message}));
