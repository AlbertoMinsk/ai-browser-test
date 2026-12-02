# Browser-Tools für den lokalen Chat (ohne RAG)

Vor dem Kopieren den aktuellen Projektstand committen. Diese Dateien neben `ai_client.py`, `requirements-web.txt` und `frontend/` entpacken. Die mitgelieferte `server.py` ersetzt die RAG-Serverdatei durch die ursprüngliche Chat-API mit Browser-Tools. `frontend/`, `.env` und `ai_client.py` bleiben unverändert. RAG-Dateien können liegen bleiben: Der Server importiert sie nicht.

```powershell
python -m pip install -r requirements-browser.txt
python -m playwright install chromium
python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
```

Startseite: `http://127.0.0.1:8000`. Das Azure-Deployment muss Function Calling über die Responses API unterstützen.

## Testnachrichten

1. „Welche Buttons gibt es auf der lokalen Testseite?“ → Filter und zweimal Details.
2. „Klicke auf der lokalen Testseite den Button Filter. Welche Option erscheint?“ → Nur verfügbare Produkte.
3. „Klicke auf der lokalen Testseite den Button Details.“ → Meldung über zwei Treffer, kein Klick.
4. „Was ist eine Python-Liste?“ → normaler Chat, kein Browser nötig.

## Ablauf

`server.py` startet die Tool-Schleife in `browser_tools.py`. Das Modell schlägt einen Tool-Aufruf vor; Python validiert ihn und führt ihn aus. Das Ergebnis geht über `function_call_output` mit derselben `call_id` ans Modell zurück. Erst die fertige Textantwort geht an die Oberfläche. Die `previous_response_id` für den normalen Chat wird weitergereicht.

`browser_snapshot` liest den Accessibility-Baum als Text, kein Screenshot. `browser_click` verlangt einen vorherigen Snapshot derselben Nachricht und sucht exakt nach Rolle `button` und zugänglichem Namen. Nur ein eindeutiger Treffer wird geklickt; anschließend wird die geänderte Seite erneut gelesen.

Die Browserinstanz ist headless und pro HTTP-Anfrage isoliert; die feste Demo-HTML wird lokal ohne URL geladen. Kein Zugriff auf deinen geöffneten Browser, keine Logins, keine Navigation zu frei wählbaren Seiten. Der lokale Seitenzustand wird zwischen Nachrichten verworfen. Tool-Ergebnisse (Demo-Inhalte) werden als Teil der Modellanfrage an Azure übertragen. Der Prototyp ist nicht für öffentliche Bereitstellung vorgesehen.
