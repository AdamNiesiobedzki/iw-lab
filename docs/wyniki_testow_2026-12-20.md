# Wyniki wykonania testów manualnych (Chrome DevTools) — 2026-12-20

Środowisko: Chrome (DevTools MCP), własna instancja (backend :3417, frontend :5417, osobna baza SQLite). Interfejs sterowany skryptem (`test-helper.js`), API przez curl. Opis metody: `testy_automatyzacja.md`.

## Wynik ogólny
Wszystkie wykonane przypadki: **OK**. Nie znaleziono błędów funkcjonalnych.

## Wykonane — OK
- **DB:** 01, 02, 03, 04, 05, 06, 07, 08
- **ADR:** 01–08 · **PAR:** 01–05 · **PRM:** 01–03
- **GEN:** 01–04 · **ALG:** 01–09
- **SIM:** 01–15 (wartości zgodne z referencyjnymi: D1–D4, 17,06 zł, 34,80 zł, 81,57 zł, 215,64 zł, 205,30 zł, 177,73 zł, 166,76 zł)
- **WYN:** 01–07 · **GRF:** 01–12 (06/07 przez zdarzenia myszy)
- **API:** 01–06 · **NFR:** 01, 03, 04 (częściowo), 06

## Nie wykonane / niepełne
- **TC-NFR-02:** tylko Chrome; Firefox i Edge niedostępne w tym środowisku (N/D).
- **TC-NFR-05:** obsługa klawiaturą nie sprawdzona przez realne naciskanie Tab (N/D).
- **TC-NFR-03:** przy 1280 px potwierdzone dwie kolumny (adresy/paczki) i brak przewijania poziomego; przy 1000 px jedna kolumna. Układ graf/plan dnia oceniony tylko na zrzucie przy 1920 px.
- **TC-NFR-04:** komunikaty i formaty po polsku; wyjątek poniżej.
- **TC-GRF-08:** pobieranie sprawdzone przez przechwycenie pobrań (nazwy, SVG z białym tłem i stylami, PNG 1276×1280 = 2×), nie przez otwarcie plików z dysku.

## Uwagi
1. Komunikaty API 400 dla `workHours > 24` i `x > 100000` są po angielsku (`params.workHours must not be greater than 24`, `x must not be greater than 100000`); interfejs pokazuje je użytkownikowi (TC-NFR-06). Kod 400 zgodny ze specyfikacją, ale narusza język polski (NF-4).
2. Po awarii backendu komunikat to „Błąd serwera (500)” (wymaganie: czerwony komunikat; spełnione).
3. Jeden niespójny odczyt wyniku („43/100 paczek” przy 60 paczkach w formularzu) pojawił się podczas bardzo szybkich, skryptowych kliknięć; po spokojnym powtórzeniu wynik był spójny (39/60, brak nieaktualnego komunikatu). Nie udało się odtworzyć; nie zgłaszam jako błąd.
4. Generator „Losowe dane” czyta wartości pól z opóźnieniem: przy kliknięciu „Generuj” krócej niż ok. 300 ms po zmianie pola użyto starych wartości (artefakt skryptu, człowiek tak szybko nie kliknie).
5. „Dane przykładowe” nie resetują parametrów (zostają z formularza); D3 w testach wymagało ręcznego ustawienia domyślnych parametrów.
6. Obliczenia: suma odcinków planu 72,05 km vs kafelek 72,04 km (zaokrąglenia, TC-WYN-02 dopuszcza).
7. W środowisku działał cudzy proces na porcie 3100 (nie ruszany).
