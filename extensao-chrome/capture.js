var IATecCapture = (() => {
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

  // src/capture/extract.js
  var extract_exports = {};
  __export(extract_exports, {
    extractActiveResponse: () => extractActiveResponse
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
  function collect(blocks, provider, document) {
    const host = document.createElement("div");
    for (const block of blocks) {
      const clone = block.cloneNode(true);
      const originals = Array.from(block.querySelectorAll("*")), copies = Array.from(clone.querySelectorAll("*"));
      originals.forEach((node, index) => {
        if (!visible(node)) copies[index].remove();
      });
      clone.querySelectorAll('button,[role="button"],script,style,nav,[aria-hidden="true"],[hidden]').forEach((e) => e.remove());
      host.append(clone);
    }
    const text = host.textContent.trim();
    if (!text) return { ok: false, reason: "empty" };
    return { ok: true, capture: { provider, html: host.innerHTML, text, warnings: [] } };
  }
  function stopping(document) {
    return Array.from(document.querySelectorAll("button")).some((e) => visible(e) && (/stop-button|stop-response/.test(e.getAttribute("data-testid") || "") || /^(stop generating|stop response|parar de gerar|interromper resposta|parar resposta)$/i.test(e.getAttribute("aria-label") || e.textContent.trim())));
  }

  // src/capture/claude.js
  function locateClaude(document) {
    const messages = Array.from(document.querySelectorAll('[data-testid="assistant-message"]')).filter(visible);
    const latest = messages.at(-1);
    if (stopping(document) || latest?.getAttribute("data-is-streaming") === "true") return { ok: false, reason: "streaming" };
    if (!latest) return { ok: false, reason: "unknown-layout" };
    const blocks = Array.from(latest.querySelectorAll("[data-perf-reply-text]")).filter(visible);
    if (!blocks.length) return { ok: false, reason: "unknown-layout" };
    return { ok: true, blocks, root: latest, provider: "claude" };
  }
  function extractClaude(document) {
    const r = locateClaude(document);
    return r.ok ? collect(r.blocks, r.provider, document) : r;
  }

  // src/capture/chatgpt.js
  function locateChatGPT(document) {
    if (stopping(document)) return { ok: false, reason: "streaming" };
    let messages = Array.from(document.querySelectorAll('[data-local-conversation-final-assistant="true"]')).filter(visible);
    let blockSelector = '[data-markdown-text-style="assistant-message"]';
    if (!messages.length) {
      messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]')).filter(visible);
      blockSelector = ".markdown";
    }
    const latest = messages.at(-1);
    if (!latest) return { ok: false, reason: "unknown-layout" };
    if (latest.matches('[data-is-streaming="true"]') || latest.querySelector('[data-is-streaming="true"],.result-streaming')) return { ok: false, reason: "streaming" };
    const blocks = Array.from(latest.querySelectorAll(blockSelector)).filter(visible);
    if (!blocks.length) return { ok: false, reason: "unknown-layout" };
    return { ok: true, blocks, root: latest, provider: "chatgpt" };
  }
  function extractChatGPT(document) {
    const r = locateChatGPT(document);
    return r.ok ? collect(r.blocks, r.provider, document) : r;
  }

  // src/capture/gemini.js
  function locateGemini(document) {
    const latest = Array.from(document.querySelectorAll("model-response")).filter(visible).at(-1);
    const busy = latest?.querySelector('.markdown[aria-busy="true"],.model-response-label-announcer[aria-busy="true"]');
    if (stopping(document) || busy || Array.from(document.querySelectorAll("button.send-button.stop")).some(visible)) return { ok: false, reason: "streaming" };
    if (!latest) return { ok: false, reason: "unknown-layout" };
    const blocks = Array.from(latest.querySelectorAll("message-content .markdown")).filter(visible);
    if (!blocks.length) return { ok: false, reason: "unknown-layout" };
    const parts = blocks.flatMap(columnParts);
    return { ok: true, blocks, root: latest, provider: "gemini", parts: parts.length ? parts : blocks, unclip: true };
  }
  function extractGemini(document) {
    const r = locateGemini(document);
    return r.ok ? collect(r.blocks, r.provider, document) : r;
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

  // src/capture/extract.js
  function extractActiveResponse(document, url) {
    let host;
    try {
      host = new URL(url).hostname;
    } catch {
      return { ok: false, reason: "unsupported" };
    }
    const result = host === "claude.ai" ? extractClaude(document) : host === "chatgpt.com" ? extractChatGPT(document) : host === "gemini.google.com" ? extractGemini(document) : { ok: false, reason: "unsupported" };
    if (result.ok) Object.assign(result.capture, { sourceUrl: url, capturedAt: Date.now() });
    return result;
  }
  return __toCommonJS(extract_exports);
})();
IATecCapture.extractActiveResponse(document, location.href);
