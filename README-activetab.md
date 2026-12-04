# Mein AI: ActiveTab-Prototyp

Diese Dateien zum bestehenden Projekt kopieren: `tab_backend.py` und `extension/` liegen neben `ai_client.py`. In der bisherigen virtuellen Umgebung ausführen:

```powershell
python tab_backend.py
```

Der Prozess lauscht nur auf `127.0.0.1:8765` und zeigt einen neuen lokalen Kopplungscode an. Die vorhandene `.env` und `ai_client.py` bleiben unverändert. Die üblichen Pakete aus `requirements-web.txt` genügen; die Erweiterung braucht kein Playwright. Der alte Webchat kann parallel laufen, ist mit diesem Popup aber nicht verbunden.

In Chrome `chrome://extensions` öffnen, Entwicklermodus einschalten und „Entpackte Erweiterung laden“ wählen. Den entpackten Ordner `extension/` auswählen. Falls das Firmengerät dies durch Richtlinien untersagt, die Sortimo-IT um Freigabe bitten.

1. Erweiterung öffnen und z. B. `https://example.com/` eingeben. „Adresse prüfen“, dann „In neuem Tab öffnen“. Es gibt keine Domain-Allowlist; zulässig sind HTTP(S)-Adressen ohne eingebettete Zugangsdaten. Das Backend lädt keine Zielseiten. Weiterleitungen behandelt der Browser normal; die Bestätigung zeigt die ursprüngliche Zieladresse.
2. Erweiterung auf der geöffneten Seite erneut öffnen, „Aktiven Tab lesen“ wählen. Die Vorschau zeigt maximal 20 ausgewählte Überschriften und Button-Beschriftungen. Erst nach dem Prüfen die Vorschau zusammen mit einer Frage senden. Nur Frage und Vorschau gehen an Foundry; der Kopplungscode dient ausschließlich der Anmeldung beim lokalen Backend.
3. Für Modellvorschläge die Vorschau leer lassen und z. B. „Öffne die Python-Dokumentation“ senden. Falls das Modell `propose_url` aufruft, „Öffnen: …“ und danach „In neuem Tab öffnen“ anklicken. Das Modell kann nicht selbst navigieren oder klicken.
4. Auf einer Loginseite „Im Tab übernehmen“ wählen, direkt auf der Originalseite die Domain prüfen und anmelden. Anschließend die Erweiterung auf der Zielseite erneut öffnen. Keine Passwörter oder Einmalcodes in das Popup eingeben. Die Erkennung typischer Loginfelder ist nur eine zusätzliche Schutzmaßnahme, keine Garantie: auch Überschriften und Buttontexte können vertrauliche Daten enthalten. Die Vorschau vor dem Versand prüfen und nur dafür freigegebene Seiteninhalte senden.

Der Kopplungscode gilt bis zum nächsten Backend-Start und wird im Sitzungsspeicher der Erweiterung gehalten. Der Foundry-Key bleibt ausschließlich in der bestehenden Backend-Konfiguration. Das Popup hat in dieser Version keinen Chatverlauf und steuert keine Klicks auf der Seite. Das Modell-Deployment muss Function Calling mit der Responses API unterstützen, um strukturierte URL-Vorschläge zu erzeugen.
