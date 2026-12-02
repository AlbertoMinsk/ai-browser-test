# Navigation für den Browser-Starter

Im bestehenden Browser-Starter `browser_tools.py` ersetzen und `browser_start.html` daneben legen. Die vorhandene `browser_demo.html` bleibt bestehen und ist der Testshop. `server.py`, `frontend/`, `.env` und `ai_client.py` bleiben unverändert. Keine neuen Pakete, sofern dein bisheriger Browser-Starter läuft.

Server neu starten:

```powershell
python -m uvicorn server:app --host 127.0.0.1 --port 8000 --reload
```

## Testnachrichten

- „Öffne die lokale Startseite und nenne die Überschrift.“ → `Startseite`.
- „Öffne den Testshop, klicke auf Filter und sag mir, welche Option erscheint.“ → `Nur verfügbare Produkte`.
- „Öffne den Testshop und klicke auf Details.“ → mehrdeutig, kein Klick.
- „Öffne https://example.com.“ → nicht unterstützt.

Der Browser bleibt unsichtbar (headless). Teste Öffnen, Klicken und Lesen in **derselben Nachricht**: Bei der nächsten beginnt ein neuer Browserkontext.

## Wie die Navigation abgesichert ist

Der Tool-Aufruf `browser_open({"target":"testshop"})` akzeptiert nur Namen aus `TARGETS` (`start`, `testshop`). Python prüft das unabhängig vom Toolschema. Die URL bestimmt ausschließlich das Backend. Die `.invalid`-Adressen sind virtuell: Playwright beantwortet genau den erwarteten Hauptdokument-Request einmalig mit dem lokalen HTML und HTTP 200. Sonstige abgefangene Requests werden abgebrochen; es gibt keine Weiterleitung ins Netzwerk. Vor dem Snapshot prüft das Backend zudem Antwortstatus, Redirect-Historie und erwartete Dokument-URL. Das Muster ist für lokale Demos gedacht, nicht als Sicherheitsfreigabe für externe Websites. Die HTML-Dateien sind vertrauenswürdiger Projektcode. Inhalte im Snapshot werden weiterhin an Azure übergeben.
