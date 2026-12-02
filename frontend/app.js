"use strict";
const $ = (id) => document.getElementById(id);
const chats = []; // Nur RAM: kein localStorage, keine dauerhafte Speicherung.
let currentChat;
let busy = false;
let ready = false;
const suggestions = [
  {title: "Etwas verstehen", label: "Komplexes einfach erklären lassen", prompt: "Erkläre mir den Unterschied zwischen einem Frontend und einem Backend anhand eines einfachen Beispiels."},
  {title: "Text verbessern", label: "Klarer und verständlicher schreiben", prompt: "Hilf mir, einen Text verständlicher zu formulieren. Frage mich zuerst nach dem Text."},
  {title: "Ideen entwickeln", label: "Einen guten Anfang finden", prompt: "Nenne mir drei kleine Python-Projekte, mit denen ich Webentwicklung lernen kann."}
];

function createChat() {
  if (busy) return;
  currentChat = {id: crypto.randomUUID(), title: "Neuer Chat", messages: [], previousId: null};
  chats.unshift(currentChat);
  $("message").value = "";
  $("error").hidden = true;
  render();
  $("message").focus();
}

function syncControls() {
  $("send").disabled = busy || !ready || !$("message").value.trim();
  $("message").disabled = busy;
  $("new-chat").disabled = busy;
  $("busy").hidden = !busy;
  $("messages").setAttribute("aria-busy", String(busy));
  document.querySelectorAll(".chat-item, .suggestion").forEach(el => el.disabled = busy);
}

function renderSidebar() {
  $("chat-list").replaceChildren();
  for (const chat of chats) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-item" + (chat === currentChat ? " active" : "");
    button.textContent = chat.title;
    button.title = chat.title;
    button.setAttribute("aria-current", chat === currentChat ? "true" : "false");
    button.addEventListener("click", () => {
      if (busy || chat === currentChat) return;
      currentChat = chat;
      $("message").value = "";
      $("error").hidden = true;
      render();
      $("message").focus();
    });
    $("chat-list").append(button);
  }
}

function renderWelcome() {
  const welcome = document.createElement("div");
  welcome.className = "welcome";
  const symbol = document.createElement("div");
  symbol.className = "welcome-symbol";
  symbol.textContent = "✦";
  symbol.setAttribute("aria-hidden", "true");
  const heading = document.createElement("h2");
  heading.textContent = "Womit kann ich dir helfen?";
  const info = document.createElement("p");
  info.textContent = "Ein Platz für deine Fragen, Texte und Ideen. Starte ein Gespräch – ganz in deinem Tempo.";
  const cards = document.createElement("div");
  cards.className = "suggestions";
  for (const item of suggestions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "suggestion";
    const title = document.createElement("strong");
    title.textContent = item.title;
    const label = document.createElement("span");
    label.textContent = item.label;
    button.append(title, label);
    button.addEventListener("click", () => {
      $("message").value = item.prompt;
      syncControls();
      $("message").focus();
    });
    cards.append(button);
  }
  welcome.append(symbol, heading, info, cards);
  $("messages").append(welcome);
}

function render() {
  renderSidebar();
  $("chat-title").textContent = currentChat.title;
  $("messages").replaceChildren();
  if (!currentChat.messages.length) renderWelcome();
  for (const message of currentChat.messages) {
    const turn = document.createElement("article");
    turn.className = "turn " + message.role;
    const label = document.createElement("div");
    label.className = "turn-label";
    label.textContent = message.role === "user" ? "Du" : "Assistent";
    const body = document.createElement("div");
    body.className = "turn-text";
    // Kein innerHTML für Modellantworten oder Benutzereingaben: XSS vermeiden.
    body.textContent = message.text;
    turn.append(label, body);
    if (message.role === "assistant") {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "copy";
      copy.textContent = "Kopieren";
      copy.setAttribute("aria-label", "Antwort kopieren");
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(message.text);
          copy.textContent = "Kopiert ✓";
        } catch {
          copy.textContent = "Bitte Text markieren und kopieren";
        }
      });
      turn.append(copy);
    }
    $("messages").append(turn);
  }
  syncControls();
  $("messages").scrollTop = $("messages").scrollHeight;
}

async function send(event) {
  event.preventDefault();
  const text = $("message").value.trim();
  if (!text || busy || !ready) return;
  busy = true;
  $("error").hidden = true;
  const chat = currentChat;
  chat.messages.push({role: "user", text});
  $("message").value = "";
  render();
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({message: text, previous_response_id: chat.previousId})
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(typeof data.detail === "string" ? data.detail : "Die Anfrage ist ungültig. Bitte Eingabe prüfen.");
    }
    if (typeof data.text !== "string" || typeof data.response_id !== "string") {
      throw new Error("Der Server hat eine unerwartete Antwort geliefert.");
    }
    chat.messages.push({role: "assistant", text: data.text});
    chat.previousId = data.response_id;
    if (chat.title === "Neuer Chat") chat.title = text.slice(0, 42) + (text.length > 42 ? "…" : "");
  } catch (error) {
    // Letzte erfolgreiche Gesprächs-ID bleibt erhalten; keine automatische Wiederholung.
    chat.messages.pop();
    $("message").value = text;
    $("error").textContent = error instanceof TypeError ? "Der lokale Server ist nicht erreichbar. Prüfe das Terminal und deine Verbindung." : error.message;
    $("error").hidden = false;
  } finally {
    busy = false;
    render();
    $("message").focus();
  }
}

$("chat-form").addEventListener("submit", send);
$("new-chat").addEventListener("click", createChat);
$("message").addEventListener("input", syncControls);
$("message").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $("chat-form").requestSubmit();
  }
});
createChat();
fetch("/api/health").then(response => {
  if (!response.ok) throw new Error();
  ready = true;
  $("connection").textContent = "Server bereit";
  syncControls();
}).catch(() => {
  $("connection").textContent = "Server nicht erreichbar";
  $("error").textContent = "Bitte den FastAPI-Server starten und die Seite neu laden.";
  $("error").hidden = false;
});
