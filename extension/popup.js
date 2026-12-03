"use strict";
const $ = (id) => document.getElementById(id);
let suggestion = null;
let activeTabPromise;

function webUrl(raw) {
  const input = raw.trim();
  if (input.length > 2048 || !/^https?:\/\//i.test(input) || /[\s\\\u0000-\u001f\u007f]/.test(input)) return null;
  try {
    const url = new URL(input);
    return url.hostname && !url.username && !url.password && ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch { return null; }
}

function capturePage() {
  // Nur Hauptframe, keine Inputs, Formularinhalte, Cookies oder Screenshots.
  const protectedPage = document.querySelector(
    'input[type="password"], input[autocomplete="one-time-code"], input[autocomplete="username"], input[autocomplete="current-password"], input[autocomplete="new-password"]'
  );
  if (protectedPage) return { blocked: true };
  const lines = [];
  for (const el of document.querySelectorAll('h1,h2,h3,button,[role="button"]')) {
    if (el.closest('form,[contenteditable],[hidden],[aria-hidden="true"]')) continue;
    if (!el.getClientRects().length || getComputedStyle(el).visibility !== "visible") continue;
    const text = (el.getAttribute("aria-label") || el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 160);
    if (text) lines.push(`${el.matches('h1,h2,h3') ? "Überschrift" : "Button"}: ${text}`);
    if (lines.length >= 20) break;
  }
  return { text: lines.join("\n") };
}

function status(text) { $("status").textContent = text; }
let pendingUrl = null;
function clearNavigation() {
  pendingUrl = null;
  $("confirm-box").hidden = true;
  $("confirm-url").textContent = "";
}
function reviewUrl(raw) {
  clearNavigation();
  const url = webUrl(raw);
  if (!url) return status("Bitte eine vollständige HTTP(S)-Adresse ohne eingebettete Zugangsdaten eingeben.");
  pendingUrl = url.href;
  $("confirm-url").textContent = url.href;
  $("confirm-box").hidden = false;
  status("Adresse prüfen, dann Öffnen bestätigen.");
}
$("url").addEventListener("input", clearNavigation);
$("open").addEventListener("click", () => reviewUrl($("url").value));
$("suggestion").addEventListener("click", () => { if (suggestion) reviewUrl(suggestion.href); });
$("cancel-open").addEventListener("click", clearNavigation);
$("confirm-open").addEventListener("click", async () => {
  const url = pendingUrl;
  clearNavigation();
  if (!url) return;
  try { await chrome.tabs.create({url, active: true}); window.close(); }
  catch { status("Chrome konnte die Adresse nicht öffnen."); }
});
$("handoff").addEventListener("click", () => {
  $("snapshot").value = "";
  window.close();
});

$("read").addEventListener("click", async () => {
  $("snapshot").value = "";
  try {
    const [tab] = await (activeTabPromise ??= chrome.tabs.query({active: true, currentWindow: true}));
    if (!tab?.id || !tab.url || !webUrl(tab.url)) {
      return status("Diesen Tab kann die Erweiterung nicht lesen. Öffne sie auf einer HTTP(S)-Seite erneut.");
    }
    const [{result}] = await chrome.scripting.executeScript({target: {tabId: tab.id}, func: capturePage});
    if (result?.blocked) return status("Mögliche Anmeldeseite erkannt. Melde dich direkt im Tab an. Die Seite wurde nicht als Vorschau übernommen.");
    $("snapshot").value = result?.text || "";
    status(result?.text ? "Vorschau prüfen. Es wurde noch nichts gesendet." : "Keine passenden Überschriften oder Buttons gefunden.");
  } catch { status("Kein Lesezugriff. Öffne die Erweiterung im gewünschten Tab erneut."); }
});

$("send").addEventListener("click", async () => {
  const question = $("question").value.trim();
  const pairing = $("pairing").value.trim();
  if (!question || !pairing) return status("Frage und lokalen Kopplungscode eingeben.");
  suggestion = null;
  $("suggestion").hidden = true;
  $("answer").textContent = "";
  $("send").disabled = true;
  status("Warte auf Foundry …");
  try {
    await chrome.storage.session.set({pairing});
    const response = await fetch("http://127.0.0.1:8765/api/tab-assist", {
      method: "POST", headers: {"Content-Type": "application/json", "Authorization": `Bearer ${pairing}`},
      body: JSON.stringify({question, snapshot: $("snapshot").value.trim()}),
      redirect: "error", credentials: "omit", signal: AbortSignal.timeout(50000),
    });
    if (!response.ok) return status(response.status === 401 ? "Kopplungscode aus dem aktuellen Terminal neu eingeben." : `Backend-Fehler (HTTP ${response.status}).`);
    const data = await response.json();
    $("answer").textContent = typeof data.text === "string" ? data.text : "";
    suggestion = typeof data.proposed_url === "string" ? webUrl(data.proposed_url) : null;
    $("suggestion").hidden = !suggestion;
    if (suggestion) $("suggestion").textContent = `Öffnen: ${suggestion.origin}`;
    status(suggestion ? "Die vorgeschlagene Adresse wurde nicht geöffnet." : "");
  } catch { status("Lokales Backend nicht erreichbar oder Anfrage hat zu lange gedauert."); }
  finally { $("send").disabled = false; }
});

chrome.storage.session.get("pairing").then(({pairing}) => { if (pairing && !$("pairing").value) $("pairing").value = pairing; }).catch(() => {});
