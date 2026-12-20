# Automatyzacja testów z `test_cases.md` przez Chrome DevTools MCP

Notatki dla agenta: jak szybko uruchomić testy interfejsu bez ponownego poznawania frontu.
Pliki pomocnicze w tym katalogu: `test-helper.js`, `test-reset-backend.sh`, `test-api-smoke.sh`.

## 1. Środowisko (izolowane, nie ruszaj cudzych procesów)
- Na `3000`/`5173` (a często też `3100`) mogą działać serwery użytkownika z jego danymi. **Nie zatrzymuj ich i nie nadpisuj ich bazy.**
- Uruchom własną kopię na wolnych portach i z osobnym plikiem bazy (sprawdź `ss -ltnp`):
  ```bash
  PORT=3417 DB_FILE=<tmp>/test.sqlite node backend/dist/main.js &
  (cd frontend && API_URL=http://localhost:3417 npx vite --port 5417 --strictPort &)
  ```
  Backend czyta `PORT` i `DB_FILE`, a proxy Vite czyta `API_URL`. Aplikacja: `http://localhost:5417`.
- „Reset bazy do pustej” = ubić **swój** backend (po PID z `ss -ltnp | grep :3417`), usunąć plik bazy, uruchomić ponownie (`test-reset-backend.sh`). Po resecie backendu wystarczy `reload` strony.
- `backend/dist` musi być zbudowany (`npm run build -w backend`).
- Testy API (rozdz. 11) szybciej przez `curl` – patrz `test-api-smoke.sh` (zmień port `B=` jeśli trzeba).

## 2. Sterowanie UI
- `take_snapshot` jest bardzo długi (cały formularz); do testów masowych użyj `evaluate_script` z helperem.
- Helper: `evaluate_script` z `sourcePath` = `docs/test-helper.js` instaluje `window.H`. **Po każdym reload/navigate trzeba zainstalować go ponownie** (osobne wywołanie), potem wykonuj testy w kolejnych wywołaniach.
- React ma pola kontrolowane: wartość ustawia się natywnym setterem + zdarzenie `input`/`change` (`H.set`, `H.sel`). Samo `el.value = …` nie działa.
- Metody `H`: `set/sel`, `click('Tekst przycisku')`, `fill(adresy, paczki, parametry)`, `addAddr`, `addParcel`, `setParams([cena,spalanie,czas,pojemność,prędkość,doręczenie])` (`null` = bez zmiany), `algo('exact'|'greedy'|'annealing'|'all')`, `sim()` (klik „Symuluj” i czekanie na koniec), `R()` (zwięzłe odczytanie kafelków, planu i niedostarczonych), `err(el)` (komunikat pod polem).
- `H.fill([[x,y],…], [[nrAdresu1based, premia],…], [params])` czyści tabele i wypełnia od zera; `window.confirm` jest podmieniony na `true`.

## 3. Struktura DOM (stabilne selektory)
- Sekcje: `section.card` (kolejno: Adresy, Paczki), parametry: `section.card.params`; wynik: sekcja z tekstem „Wynik symulacji”.
- Adresy: `input[aria-label="X adresu N"]`, `"Y adresu N"` (N = Lp.), usuwanie: `button.icon-btn` (✕).
- Paczki: `select[aria-label="Adres paczki N"]` (value = Lp. adresu, `""` = „— wybierz —”), `input[aria-label="Premia paczki N"]`.
- Błędy pól: `.field-error` w tej samej komórce; pole ma `aria-invalid="true"`.
- Parametry: `.params input[type=number]` w kolejności: cena paliwa, spalanie, czas pracy, pojemność, prędkość, czas doręczenia. Algorytmy: `input[type=radio]` o `value` = `exact|greedy|annealing|all`.
- Przyciski po tekście: „Dane przykładowe”, „Generuj” (panel „Losowe dane” jest w `<details>`), „+ Dodaj adres”, „+ Dodaj paczkę”, „Symuluj”, „Zapisz”/„Zapisano”, „SVG”, „PNG”.
- Podczas obliczeń przycisk ma napis „Liczenie…”.

## 4. Pułapki
- Gdy formularz ma błąd walidacji, „Zapisz” jest nieaktywny (tak jak „Symuluj”); komunikat „Popraw błędy w formularzu (N).”.
- Klucze obiektów JS o postaci liczby są sortowane rosnąco – przy raportowaniu wyników używaj kluczy tekstowych z prefiksem.
- Dialogi `confirm` blokują `evaluate_script`; podmień `window.confirm = () => true` albo użyj `handle_dialog`.
- Konsola pokazuje 404 przy starcie (brak favicony) – dopuszczalne wg TC-NFR-02.
- Nie wykonuj testów jako cudzy proces: backend na 3100 w tym środowisku należał do kogoś innego.
- Testy wymagające restartu backendu (TC-DB-07, TC-DB-08) wykonuj tylko na własnej instancji.
- Komunikaty API dla `workHours > 24` i `x > 100000` są po angielsku (walidatory domyślne) – to obserwacja, test wymaga tylko kodu 400.

## 5. Kolejność wykonywania (sprawdzona)
API (curl) → TC-DB-01, PRM-01, ALG-01 na pustej bazie → ADR → PAR → PRM-02 → DB-02/06 → SIM-01 → dalej według rozdziałów. Wyniki zapisuj w tabeli z rozdz. 14 `test_cases.md`.
