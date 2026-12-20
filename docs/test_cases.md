# Przypadki testowe — testy manualne

> Wersja: 1.0 · Data: 2026-12-20 · Dotyczy: System optymalizacji zysków kuriera
> Powiązany dokument: [`specyfikacja.md`](specyfikacja.md) (identyfikatory wymagań F-…, NF-…, T1–T9)

## 1. Zasady i przygotowanie

### 1.1. Środowisko
| Element | Wartość |
|---|---|
| Uruchomienie | `npm install`, potem `npm run dev` w katalogu głównym (instrukcja w `README.md`) |
| Aplikacja | http://localhost:5173 |
| API | http://localhost:3000/api (w przykładach `curl` zapisane jako `$B`: `B=http://localhost:3000/api`) |
| Przeglądarki | Chrome, Firefox, Edge (aktualne wersje); domyślnie testuj w jednej, TC-NFR-02 dotyczy pozostałych |
| Okno | szerokość ≥ 1280 px |

### 1.2. Reset bazy do stanu pustego
Zatrzymaj backend, usuń plik `backend/data/courier.sqlite`, uruchom backend ponownie. Po resecie baza jest pusta, a aplikacja startuje z domyślnymi parametrami.

> **Uwaga:** testy z rozdz. 2–7 oraz 11 zapisują dane w bazie (zapis przyciskiem lub automatycznie przed symulacją). Wykonuj je na bazie testowej, nie na danych, które chcesz zachować.

### 1.3. Konwencje
- Wartości liczbowe w oczekiwanych wynikach są w formacie polskim (`14,80 zł`, `10,00 km`). Czas pracy jest zaokrąglany do pełnych minut (`17 min`, `2 h 26 min`).
- **Priorytet** odpowiada priorytetom ze specyfikacji: **M** (konieczne), **S** (ważne), **C** (opcjonalne).
- Jeśli nie napisano inaczej, parametry są **domyślne**: cena paliwa 6,5 zł/l · spalanie 8 l/100 km · czas pracy 8 h · pojemność 10 paczek · prędkość 50 km/h · czas doręczenia 5 min · algorytm „Symulowane wyżarzanie”.
- „Wprowadź dane D1” oznacza wpisanie zestawu z rozdz. 1.4 przez interfejs (przyciski „+ Dodaj adres” i „+ Dodaj paczkę”).
- Wyniki zapisuj w rejestrze z rozdz. 14.

### 1.4. Zestawy danych
| Zestaw | Adresy | Paczki | Parametry | Wynik referencyjny |
|---|---|---|---|---|
| **D1** — minimalny | #1 (3, 4) | paczka 1 → #1, premia 20 | domyślne | dystans 10,00 km · paliwo 5,20 zł · czas pracy 17 min (jazda 12 + doręczenie 5) · premie 20,00 zł · **zysk 14,80 zł** · 1 kurs |
| **D2** — przykład z zadania | #1 (6, 8) | paczki 1, 2, 3 → #1, premia 20 każda | prędkość **60** km/h, reszta domyślna | dystans 20,00 km · paliwo 10,40 zł · czas pracy **35 min** (10 + 3·5 + 10) · premie 60,00 zł · **zysk 49,60 zł** · 1 kurs |
| **D3** — dane przykładowe | przycisk „Dane przykładowe”: 8 adresów: #1 (3,4), #2 (8,2), #3 (12,9), #4 (5,11), #5 (15,3), #6 (2,15), #7 (10,14), #8 (18,12) | 12 paczek, premie razem 248,00 zł | domyślne | patrz TC-ALG-04 |
| **D4** — wiele paczek pod adresem | #1 (3, 4) | 7 paczek → #1, premia 30 każda | pojemność **3**, reszta domyślna | 3 kursy (3 + 3 + 1 paczek) · dystans 30,00 km · paliwo 15,60 zł · czas pracy 1 h 11 min · premie 210,00 zł · **zysk 194,40 zł** |

---

## 2. Start aplikacji i trwałość danych (F-D1, F-D1a, F-D1b, Z10, NF-8)

### TC-DB-01 · Pierwsze uruchomienie na pustej bazie
**Wymagania:** F-D1b · **Priorytet:** M
**Warunki wstępne:** baza zresetowana (1.2).
**Kroki:**
1. Otwórz http://localhost:5173.

**Oczekiwany rezultat:**
- Brak ekranu logowania; od razu widać formularz.
- Tabela adresów: „Brak adresów – dodaj pierwszy adres.”, nagłówek „0 adresów”. Tabela paczek: „Brak paczek.”
- Parametry mają wartości domyślne (6.5 / 8 / 8 / 10 / 50 / 5), zaznaczony algorytm „Symulowane wyżarzanie”.
- Przycisk „Symuluj” jest nieaktywny, obok podpowiedź „Dodaj co najmniej jedną paczkę.” Przycisk „Zapisano” jest nieaktywny.
- Sekcja „Wynik symulacji” nie jest widoczna.

### TC-DB-02 · Ręczny zapis i wczytanie po odświeżeniu
**Wymagania:** F-D1, F-D1a · **Priorytet:** M
**Kroki:**
1. Wprowadź dane D1. Zmień czas pracy na 7.
2. Zauważ, że przycisk „Zapisz” jest aktywny, a obok widać „Niezapisane zmiany – zostaną zapisane przy symulacji.”
3. Kliknij „Zapisz”.
4. Odśwież stronę (F5).

**Oczekiwany rezultat:**
- Po kroku 3: zielony komunikat „Zapisano dane w bazie.”, przycisk zmienia się na nieaktywny „Zapisano”, podpowiedź znika.
- Po kroku 4: adres #1 (3, 4), paczka 1 (premia 20) i czas pracy 7 są w formularzu bez żadnej akcji użytkownika.

### TC-DB-03 · Automatyczny zapis przed symulacją
**Wymagania:** F-D1a · **Priorytet:** M
**Kroki:**
1. Wprowadź dane D1 (nie klikaj „Zapisz”).
2. Kliknij „Symuluj”.
3. Odśwież stronę.

**Oczekiwany rezultat:** symulacja wykonuje się bez dodatkowych pytań. Po odświeżeniu dane D1 są wczytane, a przycisk pokazuje „Zapisano”. Wynik symulacji znika, bo nie jest przechowywany.

### TC-DB-04 · Zapis nadpisuje całą definicję (jedna definicja w bazie)
**Wymagania:** F-D1a, Z10 · **Priorytet:** M
**Warunki wstępne:** w bazie zapisane D3.
**Kroki:**
1. Wczytaj stronę, usuń 3 dowolne paczki i dodaj nowy adres (9, 9).
2. Kliknij „Zapisz”, odśwież stronę.

**Oczekiwany rezultat:** po odświeżeniu widać 9 adresów (8 dawnych i nowy (9, 9)) oraz 9 paczek. Usunięte paczki nie wracają, a żadne dane z poprzedniego zapisu nie zostają dodane do nowych.

### TC-DB-05 · Brak użytkowników — te same dane w innej przeglądarce / oknie prywatnym
**Wymagania:** Z10, NF-8 · **Priorytet:** M
**Warunki wstępne:** w bazie zapisane D1.
**Kroki:**
1. Otwórz http://localhost:5173 w innej przeglądarce albo w oknie prywatnym.

**Oczekiwany rezultat:** brak logowania i brak prośby o dane; widać dokładnie te same adresy, paczki i parametry (D1).

### TC-DB-06 · Zapamiętanie parametrów i algorytmu
**Wymagania:** F-D1 · **Priorytet:** M
**Kroki:**
1. Ustaw: cena paliwa 7.25, spalanie 9.5, czas pracy 6, pojemność 4, prędkość 40, czas doręczenia 3, algorytm „Zachłanny + lokalna poprawa”. Dodaj dowolny adres i paczkę.
2. Kliknij „Zapisz”, odśwież stronę.

**Oczekiwany rezultat:** wszystkie sześć parametrów i wybrany algorytm są zachowane.

### TC-DB-07 · Dane przetrwają restart serwera
**Wymagania:** F-D1 · **Priorytet:** M
**Warunki wstępne:** w bazie zapisane D3.
**Kroki:**
1. Zatrzymaj backend i uruchom go ponownie.
2. Odśwież stronę.

**Oczekiwany rezultat:** wszystkie dane D3 są wczytane.

### TC-DB-08 · Backend niedostępny
**Wymagania:** NF-4 · **Priorytet:** S
**Kroki:**
1. Zatrzymaj backend.
2. Odśwież stronę.
3. Uruchom backend, odśwież stronę, wprowadź D1, zatrzymaj backend i kliknij „Symuluj”.

**Oczekiwany rezultat:**
- Krok 2: czerwony komunikat zaczynający się od „Nie udało się wczytać danych z serwera”; aplikacja się nie zawiesza i nie wyświetla pustego ekranu.
- Krok 3: czerwony komunikat o błędzie (zapisu lub symulacji); formularz zachowuje wpisane dane; przycisk „Symuluj” po błędzie jest znowu aktywny.

---

## 3. Tabela adresów (F-A1…F-A5)

### TC-ADR-01 · Dodanie adresu
**Wymagania:** F-A1, F-A2 · **Priorytet:** M
**Kroki:**
1. Na pustej bazie kliknij „+ Dodaj adres” trzykrotnie.

**Oczekiwany rezultat:** powstają wiersze z Lp. `#1`, `#2`, `#3`; Lp. jest tylko do odczytu (nie da się jej edytować). Pola X i Y są puste i podświetlone na czerwono z komunikatem „X musi być liczbą całkowitą” / „Y musi być liczbą całkowitą”. W nagłówku widać „3 adresów”.

### TC-ADR-02 · Lp. jest stabilna po usunięciu
**Wymagania:** F-A4 · **Priorytet:** S
**Kroki:**
1. Dodaj trzy adresy z poprawnymi współrzędnymi: (1,1), (2,2), (3,3).
2. Usuń adres #2 przyciskiem ✕.
3. Kliknij „+ Dodaj adres”.

**Oczekiwany rezultat:** po kroku 2 zostają `#1` i `#3` (bez zmiany numeracji). Po kroku 3 nowy wiersz ma Lp. `#4`.

### TC-ADR-03 · Walidacja współrzędnych
**Wymagania:** F-A5 · **Priorytet:** M
**Kroki:** w jednym wierszu wpisuj kolejno poniższe wartości w pole X (Y ustaw na 5) i obserwuj pole.

| Wartość X | Oczekiwany rezultat |
|---|---|
| `7` | brak błędu |
| `0` | brak błędu (Y = 5, więc to nie magazyn) |
| `-1` | „X nie może być ujemne” |
| `2.5` | „X musi być liczbą całkowitą” |
| *(puste)* | „X musi być liczbą całkowitą” |
| `100000` | brak błędu po stronie interfejsu |

To samo powtórz dla pola Y (X ustaw na 5). Gdy w formularzu jest błąd, „Symuluj” jest nieaktywny, a obok widać „Popraw błędy w formularzu (liczba)”.

### TC-ADR-04 · Punkt (0, 0) jest zabroniony
**Wymagania:** F-A5, Z6 · **Priorytet:** M
**Kroki:**
1. Dodaj adres z X = 0 i Y = 0.
2. Zmień Y na 3.
3. Zmień X na 4 i Y na 0.

**Oczekiwany rezultat:** w kroku 1 wiersz jest podświetlony, pod polem Y komunikat „Punkt (0,0) to magazyn”. W krokach 2 i 3 błąd znika (punkty (0,3) i (4,0) są poprawne).

### TC-ADR-05 · Usunięcie adresu bez paczek
**Wymagania:** F-A3 · **Priorytet:** M
**Kroki:**
1. Dodaj adres (1,1) bez paczek i kliknij ✕.

**Oczekiwany rezultat:** adres znika od razu, bez pytania o potwierdzenie.

### TC-ADR-06 · Usunięcie adresu z paczkami
**Wymagania:** F-A3 · **Priorytet:** M
**Warunki wstępne:** dane D3 (adres #1 ma 2 paczki).
**Kroki:**
1. Kliknij ✕ przy adresie #1 i w oknie potwierdzenia wybierz „Anuluj”.
2. Kliknij ✕ przy adresie #1 ponownie i wybierz „OK”.

**Oczekiwany rezultat:** komunikat „Pod adresem #1 jest 2 paczek. Usunąć adres razem z nimi?”. Po „Anuluj” nic się nie zmienia. Po „OK” znikają adres #1 oraz jego 2 paczki (w tabeli paczek zostaje 10; paczki innych adresów są nietknięte, ich adresy w selectach pozostają poprawne).

### TC-ADR-07 · Licznik paczek przy adresie
**Wymagania:** F-A1 · **Priorytet:** C
**Warunki wstępne:** dane D3.
**Oczekiwany rezultat:** kolumna „Paczek” pokazuje 2, 2, 2, 1, 1, 1, 2, 1 dla adresów #1…#8 (tak jak w D3). Po zmianie adresu w select paczki licznik aktualizuje się na bieżąco.

### TC-ADR-08 · Adresy o identycznych współrzędnych
**Wymagania:** (F-A6, niezaimplementowane) · **Priorytet:** C
**Kroki:**
1. Dodaj dwa adresy (5, 5) i po jednej paczce (premia 20) dla każdego. Kliknij „Symuluj”.

**Oczekiwany rezultat:** brak błędu walidacji i brak ostrzeżenia (ostrzeżenie F-A6 nie jest zaimplementowane). Symulacja kończy się bez błędu; plan dostarcza obie paczki.

---

## 4. Tabela paczek (F-P1…F-P5)

### TC-PAR-01 · Dodanie paczki
**Wymagania:** F-P1, F-P2 · **Priorytet:** M
**Kroki:**
1. Na pustej bazie sprawdź przycisk „+ Dodaj paczkę”.
2. Dodaj jeden adres (3,4), kliknij „+ Dodaj paczkę”.
3. Dodaj drugi adres (6,2), kliknij „+ Dodaj paczkę”.

**Oczekiwany rezultat:**
- Krok 1: przycisk nieaktywny, obok „Najpierw dodaj adres.”
- Krok 2: nowy wiersz z ID 1, adres jest już wybrany („#1 (3, 4)”), premia pusta (błąd „Podaj premię”).
- Krok 3: wiersz z ID 2, select ustawiony na „— wybierz —” i błąd „Wybierz adres”.

### TC-PAR-02 · Select adresów aktualizuje się na bieżąco
**Wymagania:** F-P5 · **Priorytet:** M
**Kroki:**
1. Przygotuj dwa adresy i jedną paczkę przypisaną do adresu #2. Otwórz select paczki i zapamiętaj opisy opcji.
2. Zmień współrzędne adresu #2 na (9, 9).
3. Dodaj trzeci adres.
4. Usuń adres #1 (który nie ma paczek).

**Oczekiwany rezultat:** opis opcji natychmiast pokazuje „#2 (9, 9)”; nowy adres pojawia się na liście; usunięty znika. Wybrany adres paczki nie zmienia się, gdy zmieniają się jego współrzędne.

### TC-PAR-03 · Walidacja premii
**Wymagania:** F-P4 · **Priorytet:** M
**Kroki:** w polu premii pierwszej paczki wpisuj wartości:

| Wartość | Oczekiwany rezultat |
|---|---|
| `20` | brak błędu |
| `12.5` | brak błędu |
| `12.34` | brak błędu |
| `0` | brak błędu |
| `12.345` | „Maks. 2 miejsca po przecinku” |
| `-5` | „Premia nie może być ujemna” |
| *(puste)* | „Podaj premię” |

Gdy select adresu jest na „— wybierz —”: komunikat „Wybierz adres”. W obu przypadkach „Symuluj” jest nieaktywny.

### TC-PAR-04 · Wiele paczek pod jednym adresem
**Wymagania:** F-P3 · **Priorytet:** M
**Kroki:**
1. Dodaj jeden adres i trzy paczki wskazujące na niego (premie 10, 20, 30).

**Oczekiwany rezultat:** brak błędów; nagłówek tabeli paczek: „3 paczek · premie razem 60,00 zł”; w tabeli adresów kolumna „Paczek” pokazuje 3.

### TC-PAR-05 · Usunięcie paczki
**Wymagania:** F-P2 · **Priorytet:** M
**Kroki:** kliknij ✕ przy paczce.
**Oczekiwany rezultat:** paczka znika bez pytania, pozostałe zachowują swoje ID, suma premii w nagłówku i licznik przy adresie aktualizują się.

---

## 5. Parametry symulacji (F-S1, F-S2)

### TC-PRM-01 · Wartości domyślne i etykiety
**Wymagania:** F-S1 · **Priorytet:** M
**Warunki wstępne:** baza pusta.
**Oczekiwany rezultat:** pola z etykietami i jednostkami: Cena paliwa (b) 6.5 zł/l · Spalanie (c) 8 l/100 km · Czas pracy (g) 8 h · Pojemność auta (m) 10 paczek · Prędkość (v) 50 km/h · Czas doręczenia paczki (d) 5 min.

### TC-PRM-02 · Walidacja parametrów
**Wymagania:** F-S2 · **Priorytet:** M
**Kroki:** wpisuj wartości do pól i sprawdzaj komunikat pod polem.

| Pole | Wartość | Oczekiwany rezultat |
|---|---|---|
| Cena paliwa | `0` | „Musi być > 0” |
| Cena paliwa | `-1` | „Musi być > 0” |
| Spalanie | `0` | „Musi być > 0” |
| Czas pracy | `0` | „Musi być > 0” |
| Czas pracy | `24` | brak błędu |
| Czas pracy | `25` | „Maks. 24 h” |
| Pojemność | `0` | „Musi być ≥ 1” |
| Pojemność | `2.5` | „Liczba całkowita” |
| Pojemność | `1` | brak błędu |
| Prędkość | `0` | „Musi być > 0” |
| Czas doręczenia | `0` | brak błędu |
| Czas doręczenia | `-1` | „Musi być ≥ 0” |
| dowolne | *(puste)* | „Podaj liczbę” |

Gdy jakiekolwiek pole ma błąd, „Symuluj” jest nieaktywny.

### TC-PRM-03 · Wpływ parametrów na wynik
**Wymagania:** 2.2 specyfikacji · **Priorytet:** M
**Warunki wstępne:** dane D1, algorytm dowolny. Przed każdą zmianą wróć do wartości domyślnych.
**Kroki:** zmień jeden parametr, kliknij „Symuluj”, odczytaj wynik.

| Zmiana | Oczekiwany wynik |
|---|---|
| cena paliwa = 13 | paliwo **10,40 zł**, zysk **9,60 zł**, czas bez zmian (17 min) |
| spalanie = 16 | paliwo **10,40 zł**, zysk **9,60 zł** |
| prędkość = 100 | czas pracy **11 min** (jazda 6 + doręczenie 5), paliwo i zysk bez zmian (5,20 zł / 14,80 zł) |
| czas doręczenia = 0 | czas pracy **12 min** (sama jazda), reszta bez zmian |
| czas doręczenia = 10 | czas pracy **22 min** |

---

## 6. Dane przykładowe i losowe (F-S5)

### TC-GEN-01 · Dane przykładowe
**Wymagania:** F-S5 · **Priorytet:** C
**Kroki:** na pustej bazie kliknij „Dane przykładowe”.
**Oczekiwany rezultat:** 8 adresów i 12 paczek zgodnie z D3, nagłówek „12 paczek · premie razem 248,00 zł”, brak błędów walidacji, „Symuluj” aktywny.

### TC-GEN-02 · Potwierdzenie zastąpienia danych
**Wymagania:** F-S5 · **Priorytet:** C
**Warunki wstępne:** w formularzu są jakiekolwiek adresy lub paczki.
**Kroki:**
1. Kliknij „Dane przykładowe”, w oknie wybierz „Anuluj”.
2. Powtórz i wybierz „OK”.
3. Na pustym formularzu kliknij „Dane przykładowe” ponownie.

**Oczekiwany rezultat:** okno „Zastąpić obecne adresy i paczki?”. Po „Anuluj” dane bez zmian; po „OK” zastąpione danymi przykładowymi; przy pustym formularzu okna nie ma. To samo dotyczy przycisku „Generuj” w panelu „Losowe dane”.

### TC-GEN-03 · Generator danych losowych
**Wymagania:** F-S5 · **Priorytet:** C
**Kroki:**
1. Kliknij „Losowe dane”. Sprawdź wartości domyślne panelu.
2. Ustaw: Adresów 15, Paczek 30, Maks. X/Y 10, Premia od 5, do 20. Kliknij „Generuj”.

**Oczekiwany rezultat:**
- Panel domyślnie: Adresów 8, Paczek 12, Maks. X/Y 20, Premia od 5, do 50.
- Po generowaniu: 15 adresów i 30 paczek; każda współrzędna X i Y w zakresie 0…10; żaden adres nie leży w (0, 0); żadne dwa adresy nie mają tych samych współrzędnych; premie od 5 do 20 zł z maksymalnie 2 miejscami po przecinku; każda paczka ma wybrany adres; brak błędów walidacji.
- Kolejne kliknięcie „Generuj” daje inny zestaw.

### TC-GEN-04 · Walidacja panelu generatora
**Wymagania:** F-S5 · **Priorytet:** C
**Kroki:** w panelu „Losowe dane” ustaw kolejno: Adresów = 0; Maks. X/Y = 0; Premia od 30 i do 10.
**Oczekiwany rezultat:** w każdym z tych trzech przypadków przycisk „Generuj” jest nieaktywny.

---

## 7. Wybór algorytmu (F-S3, rozdz. 5 specyfikacji)

### TC-ALG-01 · Radio buttony algorytmów
**Wymagania:** F-S3 · **Priorytet:** M
**Oczekiwany rezultat:** cztery opcje w jednej grupie radio: „Dokładny”, „Zachłanny + lokalna poprawa”, „Symulowane wyżarzanie”, „Porównaj wszystkie” (każda z opisem). Zawsze zaznaczona jest dokładnie jedna. Domyślnie „Symulowane wyżarzanie”.

### TC-ALG-02 · Algorytm dokładny niedostępny powyżej limitu
**Wymagania:** ALG-1 · **Priorytet:** M
**Kroki:**
1. Kliknij „Dane przykładowe” (12 paczek, 8 adresów) i zaznacz „Dokładny”. Opcja jest dostępna.
2. Dodaj 13. paczkę (dowolna premia i adres).
3. Najedź kursorem na opcję „Dokładny”.

**Oczekiwany rezultat:** po kroku 2 opcja „Dokładny” staje się nieaktywna i pokazuje „Niedostępny: maks. 10 adresów z paczkami i 12 paczek”. Ponieważ była zaznaczona, wybór **automatycznie przełącza się** na „Porównaj wszystkie”. Po usunięciu 13. paczki opcja znów jest dostępna.

### TC-ALG-03 · Granica limitu adresów
**Wymagania:** ALG-1 · **Priorytet:** S
**Kroki:**
1. „Losowe dane”: Adresów 11, Paczek 1, Maks. X/Y 20 → „Generuj” (powstaje 11 adresów i 1 paczka).
2. Dodaj 9 paczek (premia 10 każda) i przypisz paczki tak, by adresy #1…#10 miały po jednej paczce. Adres #11 zostaje bez paczek.
3. Sprawdź opcję „Dokładny”.
4. Dodaj 11. paczkę (premia 10) i przypisz ją do adresu #11. Sprawdź opcję „Dokładny”.

**Oczekiwany rezultat:** po kroku 3 (10 adresów z paczkami, 11 adresów łącznie) opcja jest dostępna. Po kroku 4 (11 adresów z paczkami, 11 paczek) opcja jest nieaktywna z komunikatem o limicie. Liczy się liczba adresów **z paczkami**, nie wszystkich adresów.

### TC-ALG-04 · Porównanie algorytmów na danych przykładowych
**Wymagania:** F-W4, ALG-1…3 · **Priorytet:** M
**Kroki:** wczytaj D3, wybierz „Porównaj wszystkie”, kliknij „Symuluj”.
**Oczekiwany rezultat:** tabela „Porównanie algorytmów” z trzema wierszami (wartości referencyjne):

| Algorytm | Zysk | Premie | Paliwo | Czas pracy | Dystans | Kursy | Doręczone |
|---|---|---|---|---|---|---|---|
| Dokładny | **210,54 zł** | 248,00 zł | 37,46 zł | 2 h 26 min | 72,04 km | 2 | 12/12 |
| Zachłanny + lokalna poprawa | 201,33 zł | 225,00 zł | 23,67 zł | 1 h 45 min | 45,52 km | 1 | 10/12 |
| Symulowane wyżarzanie | **210,54 zł** | 248,00 zł | 37,46 zł | 2 h 26 min | 72,04 km | 2 | 12/12 |

- Przy wierszu „Dokładny” widać znaczniki „najlepszy” i „optimum” (przy remisie „najlepszy” dostaje wiersz wyżej na liście, czyli dokładny).
- Kolumna „Obliczenia” pokazuje czas w ms; algorytm dokładny trwa najdłużej (kilka sekund), zachłanny najkrócej.
- Domyślnie wyświetlony jest wynik z tagiem „najlepszy”.

### TC-ALG-05 · Algorytm dokładny nigdy nie jest gorszy od heurystyk
**Wymagania:** ALG-1, A-4 · **Priorytet:** M
**Kroki:** pięć razy: „Losowe dane” (Adresów 8, Paczek 12, Maks. X/Y 20, Premia 5–50) → „Generuj” → „Porównaj wszystkie” → „Symuluj”. Zapisz zyski trzech algorytmów.
**Oczekiwany rezultat:** w każdym zestawie zysk algorytmu dokładnego jest **≥** zysków obu heurystyk (heurystyki mogą być równe optimum lub nieco gorsze); algorytm dokładny ma znacznik „optimum”. Wynik żadnej heurystyki nie przekracza optimum.

### TC-ALG-06 · Znane ograniczenie heurystyk — bardzo drogie paliwo
**Wymagania:** ALG-2, ALG-3 · **Priorytet:** S
**Kroki:** wczytaj D3, ustaw cenę paliwa **60**, wybierz „Porównaj wszystkie”, kliknij „Symuluj”.
**Oczekiwany rezultat (wartości referencyjne):**
- Dokładny: zysk **6,50 zł**, 1 kurs, 10 z 12 paczek, optimum.
- Zachłanny i wyżarzanie: zysk **0,00 zł**, pusty plan, wszystkie paczki „Nieopłacalna”.

> To **znane ograniczenie** heurystyk: pojedynczy dojazd jest tu nieopłacalny, a dopiero połączenie wielu adresów w jeden kurs daje zysk. Wynik dokładnego algorytmu jest poprawny. Test sprawdza, że różnica jest widoczna w tabeli porównawczej, a heurystyki nie zwracają planu o ujemnym zysku. Nie zgłaszaj tego jako błędu bez uzgodnienia.

### TC-ALG-07 · Każdy algorytm osobno daje ten sam wynik na prostych danych
**Wymagania:** ALG-1…3, A-1 · **Priorytet:** M
**Kroki:** wprowadź D2. Dla każdej z opcji „Dokładny”, „Zachłanny…”, „Symulowane wyżarzanie” kliknij „Symuluj”.
**Oczekiwany rezultat:** w każdym przypadku wynik jak w D2 (zysk 49,60 zł, 35 min, 1 kurs). Przy wyborze pojedynczego algorytmu tabela porównania **nie** jest wyświetlana. Przy algorytmie dokładnym kafelek zysku pokazuje „· optimum”.

### TC-ALG-08 · Powtarzalność wyniku
**Wymagania:** NF-3 · **Priorytet:** M
**Kroki:**
1. Wczytaj D3, wybierz „Symulowane wyżarzanie”, kliknij „Symuluj”. Zapisz zysk i kolejność adresów z tabeli „Plan dnia”.
2. Kliknij „Symuluj” jeszcze dwa razy.

**Oczekiwany rezultat:** za każdym razem identyczny zysk, identyczna kolejność przejazdów i identyczne wartości czasów (czas obliczeń w ms może się różnić).

### TC-ALG-09 · Porównanie dla dużych danych (algorytm dokładny pominięty)
**Wymagania:** F-W4, ALG-1 · **Priorytet:** S
**Kroki:** „Losowe dane”: Adresów 25, Paczek 60, Maks. X/Y 30 → „Generuj”. Wybierz „Porównaj wszystkie”, kliknij „Symuluj”.
**Oczekiwany rezultat:** w tabeli porównawczej tylko dwa wiersze (zachłanny i wyżarzanie); pod tabelą: „Pominięto algorytm dokładny: Za dużo danych dla algorytmu dokładnego (limit: 10 adresów z paczkami i 12 paczek).” Wyżarzanie ma zysk ≥ zachłannego.

---

## 8. Symulacja — poprawność obliczeń (rozdz. 2, 8 specyfikacji)

### TC-SIM-01 · Jedna paczka (T8)
**Wymagania:** T8, 2.2 · **Priorytet:** M
**Kroki:** wprowadź D1, uruchom symulację dla każdego algorytmu.
**Oczekiwany rezultat:** wynik jak w D1: 1 kurs „magazyn → #1 → magazyn”; w tabeli planu krok 1 to adres `#1 (3, 4)` z paczką 1, odcinek 5,00 km, przyjazd 0:06; krok 2 „Powrót do magazynu”, 5,00 km, 0:17. Czas pracy 17 min, w tym „jazda 12 min · doręczenia 5 min”.

### TC-SIM-02 · Przykład z treści zadania (T9)
**Wymagania:** T9 · **Priorytet:** M
**Kroki:** wprowadź D2, uruchom symulację (dowolny algorytm).
**Oczekiwany rezultat:** wynik jak w D2. Czas pracy **35 min**: dojazd 10 min + 3·5 min + powrót 10 min. Wszystkie 3 paczki w jednym postoju przy adresie #1 (kolumna „Paczki”: `1, 2, 3`), w planie jeden przystanek.

### TC-SIM-03 · Czas doręczenia równy 0 (T7)
**Wymagania:** T7 · **Priorytet:** M
**Kroki:** D1 z czasem doręczenia 0.
**Oczekiwany rezultat:** czas pracy 12 min = sam czas jazdy; kafelek pokazuje „doręczenia 0 min”.

### TC-SIM-04 · Brak opłacalnych paczek (T2)
**Wymagania:** T2, Z8 · **Priorytet:** M
**Kroki:** wprowadź adres (50, 50) i paczkę o premii 1. Uruchom symulację dla każdego algorytmu.
**Oczekiwany rezultat:** brak kursów, zysk **0,00 zł**, paliwo 0,00 zł, czas 0 min, „0 z 1 paczek”. Graf pokazuje samo wyszarzone punkty i magazyn oraz komunikat „Plan jest pusty – żadna paczka się nie opłaca lub nie mieści w czasie.”; w planie „Brak kursów.”. Paczka jest na liście niedostarczonych z powodem „Nieopłacalna – premia nie pokrywa kosztu paliwa”.

### TC-SIM-05 · Premia równa kosztowi paliwa (granica opłacalności)
**Wymagania:** 2.2 · **Priorytet:** S
**Warunki wstępne:** D1, ale z premią **5,2** (koszt paliwa dojazdu wynosi 5,20 zł).
**Kroki:**
1. Uruchom symulację.
2. Zmień premię na 5.21 i uruchom ponownie.
3. Zmień premię na 0 i uruchom ponownie.

**Oczekiwany rezultat:** krok 1 — pusty plan, zysk 0,00 zł (zerowy zysk nie jest wystarczającym powodem do jazdy). Krok 2 — paczka dostarczona, zysk 0,01 zł. Krok 3 — pusty plan, paczka „Nieopłacalna”.

### TC-SIM-06 · Adres poza zasięgiem czasowym (T3)
**Wymagania:** T3 · **Priorytet:** M
**Kroki:** wprowadź adresy #1 (300, 300) i #2 (2, 2); paczka 1 → #1, premia 10000; paczka 2 → #2, premia 20. Uruchom symulację.
**Oczekiwany rezultat:** dostarczona tylko paczka 2 (1 z 2 paczek), zysk **17,06 zł**, dystans 5,66 km, paliwo 2,94 zł, czas pracy 12 min. Paczka 1 jest na liście niedostarczonych z powodem „Poza zasięgiem – nawet osobny kurs przekracza czas pracy”, mimo bardzo wysokiej premii.

### TC-SIM-07 · Limit czasu pracy
**Wymagania:** 2.2 (ograniczenie 4) · **Priorytet:** M
**Kroki:** adres #1 (3, 4), trzy paczki do niego z premiami 20, 30 i 40; czas pracy **0.3** h (18 min). Uruchom symulację dla każdego algorytmu.
**Oczekiwany rezultat:** dostarczona jedna paczka — ta z premią **40** (1 z 3). Zysk **34,80 zł**, czas pracy 17 min (≤ 18 min). Pozostałe dwie z powodem „Brak czasu lub miejsca w aucie”. Pasek wykorzystania czasu pokazuje „94% z limitu 18 min” (17 z 18 minut).

### TC-SIM-08 · Limit czasu — zmniejszenie limitu zmniejsza liczbę dostaw
**Wymagania:** 2.2 · **Priorytet:** M
**Kroki:** D3, algorytm „Dokładny”. Uruchom symulację dla czasu pracy 8 h, potem 1 h.
**Oczekiwany rezultat:** przy 8 h zysk 210,54 zł (12/12). Przy 1 h (wartości referencyjne): zysk **81,57 zł**, 1 kurs, **4 z 12** paczek, czas pracy 57,9 min ≈ „58 min” (nie więcej niż 1 h), pozostałe z powodem „Brak czasu lub miejsca w aucie”.

### TC-SIM-09 · Pojemność — kilka kursów (T4)
**Wymagania:** T4 · **Priorytet:** M
**Kroki:** wprowadź D4, uruchom symulację dla każdego algorytmu.
**Oczekiwany rezultat:** wynik jak w D4: 3 kursy, w żadnym więcej niż 3 paczki (kolumna z liczbą paczek w wierszach „Kurs N · … · K paczek”: 3, 3, 1 w dowolnej kolejności), po każdym kursie wiersz „Powrót do magazynu”. W planie 6 przejazdów (po 2 na kurs). Czas pracy 1 h 11 min, zysk 194,40 zł, 7/7 doręczonych.

### TC-SIM-10 · Duża pojemność — jeden kurs (T5)
**Wymagania:** T5 · **Priorytet:** M
**Kroki:** D3, pojemność **100**, czas pracy **24**, uruchom symulację dla każdego algorytmu.
**Oczekiwany rezultat:** w każdym algorytmie 1 kurs, 12/12 paczek, zysk **215,64 zł**, dystans 62,24 km, paliwo 32,36 zł. Wszystkie trzy wyniki identyczne.

### TC-SIM-11 · Duży czas pracy (T6) i opłacalność
**Wymagania:** T6 · **Priorytet:** S
**Kroki:** D3, czas pracy 24, pojemność 10, algorytm „Dokładny”.
**Oczekiwany rezultat:** doręczone zostają wszystkie opłacalne paczki; czas pracy w kafelku jest dużo poniżej limitu (pasek wykorzystania niski).

### TC-SIM-12 · Wolny samochód — ograniczenie czasem
**Wymagania:** 2.2 · **Priorytet:** S
**Kroki:** D3, prędkość **10** km/h, algorytm „Porównaj wszystkie”.
**Oczekiwany rezultat (referencyjnie):** dokładny i wyżarzanie: zysk **205,30 zł**, 2 kursy, 11/12 paczek, czas pracy 7 h 24 min (443,9 min, ≤ 8 h). Zachłanny: 201,33 zł, 1 kurs, 10/12. Żaden wynik nie przekracza 8 h.

### TC-SIM-13 · Ograniczona pojemność, wiele adresów
**Wymagania:** T4 · **Priorytet:** S
**Kroki:** D3, pojemność **3**, „Porównaj wszystkie”.
**Oczekiwany rezultat (referencyjnie):** 4 kursy dla każdego algorytmu, 12/12 paczek; zysk dokładnego i wyżarzania **177,73 zł**, zachłannego 170,26 zł. W żadnym kursie nie więcej niż 3 paczki.

### TC-SIM-14 · Przypadek z 9 kursami
**Wymagania:** F-W1 · **Priorytet:** S
**Kroki:** jeden adres (1, 1), 9 paczek po 20 zł do niego, pojemność **1**. Wybierz „Zachłanny…”.
**Oczekiwany rezultat:** 9 kursów po 1 paczce, dystans 25,46 km, paliwo 13,24 zł, czas pracy 1 h 16 min, zysk 166,76 zł, 9/9. Widok grafu: patrz TC-GRF-10.

### TC-SIM-15 · Wszystkie paczki rozliczone
**Wymagania:** F-W2, F-W3 · **Priorytet:** M
**Kroki:** wykonaj dla trzech różnych wyników (np. TC-SIM-06, TC-SIM-07, TC-SIM-08): zsumuj paczki z kolumny „Paczki” planu oraz paczki z listy „Paczki niedostarczone”.
**Oczekiwany rezultat:** suma jest równa liczbie wszystkich paczek; żadna paczka nie występuje dwa razy ani nie jest pominięta; ID paczek w planie należą do adresów podanych w tej samej linii planu.

---

## 9. Prezentacja wyników (F-W1…F-W4)

### TC-WYN-01 · Podsumowanie
**Wymagania:** F-W1 · **Priorytet:** M
**Kroki:** D3, „Symulowane wyżarzanie”, „Symuluj”.
**Oczekiwany rezultat:** pięć kafelków: **Zysk kuriera** (210,54 zł; podpis z nazwą algorytmu), **Suma premii** (248,00 zł · „12 z 12 paczek”), **Koszt paliwa** (37,46 zł · 72,04 km), **Czas pracy** (2 h 26 min · „jazda 1 h 26 min · doręczenia 1 h 00 min”, pasek i „31% z limitu 8 h 00 min”), **Kursy** (2). Formaty: złote z przecinkiem i „zł”, dystans z „km”.

### TC-WYN-02 · Kontrola arytmetyczna wyniku
**Wymagania:** 2.2 · **Priorytet:** M
**Kroki:** na wyniku z TC-WYN-01 sprawdź ręcznie (kalkulator):
1. suma kolumny „Premia” w planie = „Suma premii”;
2. suma kolumn „Odcinek” (z wierszami „Powrót…”) = dystans w kafelku „Koszt paliwa”;
3. dystans × spalanie / 100 × cena paliwa = koszt paliwa;
4. suma premii − koszt paliwa = zysk;
5. jazda (dystans / prędkość × 60) + liczba doręczonych × 5 min = czas pracy;
6. godzina w ostatnim wierszu „Powrót do magazynu” = czas pracy (z dokładnością do minuty).

**Oczekiwany rezultat:** wszystkie równości zachodzą (z zaokrągleniem do grosza i minuty).

### TC-WYN-03 · Plan dnia
**Wymagania:** F-W2 · **Priorytet:** M
**Kroki:** D4, „Symuluj”. Obejrzyj tabelę „Plan dnia”.
**Oczekiwany rezultat:** każdy kurs ma wiersz nagłówkowy w kolorze kursu („Kurs N · start H:MM · K paczek · X km”). Pod nim przystanki z kolumnami: przejazd (numer), adres `#Lp (X, Y)`, ID paczek, premia, długość odcinka, godzina przyjazdu; na końcu wiersz „Powrót do magazynu”. Numeracja przejazdów jest ciągła w całym dniu (1…6), godziny rosną. Start kolejnego kursu = godzina powrotu poprzedniego. Pod tabelą: „Godziny liczone od startu dnia pracy…”.

### TC-WYN-04 · Wybór wyniku w tabeli porównawczej
**Wymagania:** F-W4 · **Priorytet:** S
**Kroki:** D3, „Porównaj wszystkie”, „Symuluj”. Kliknij wiersz „Zachłanny…”, potem „Symulowane wyżarzanie”.
**Oczekiwany rezultat:** wybrany wiersz jest podświetlony, a kafelki, graf, plan i lista niedostarczonych natychmiast pokazują wynik tego algorytmu (dla zachłannego: 201,33 zł, 1 kurs, 10/12 i dwie paczki niedostarczone).

### TC-WYN-05 · Powody niedostarczenia paczki
**Wymagania:** F-W3 · **Priorytet:** S
**Kroki:** zbierz trzy powody w wynikach testów TC-SIM-04, TC-SIM-06, TC-SIM-07.
**Oczekiwany rezultat:** teksty w kolumnie „Powód”: „Nieopłacalna – premia nie pokrywa kosztu paliwa”, „Poza zasięgiem – nawet osobny kurs przekracza czas pracy”, „Brak czasu lub miejsca w aucie”. Tabela ma kolumny: paczka, adres, premia, powód. Gdy wszystkie paczki są dostarczone, sekcji nie ma.

### TC-WYN-06 · Informacja o nieaktualnym wyniku
**Wymagania:** NF-4 · **Priorytet:** S
**Kroki:**
1. Wykonaj symulację na D1.
2. Zmień premię paczki na 25.
3. Kliknij „Symuluj”.

**Oczekiwany rezultat:** po kroku 2 nad wynikiem żółty komunikat „Dane zmieniły się od ostatniej symulacji – kliknij „Symuluj”, aby przeliczyć.” (wynik i graf pozostają tak jak poprzednio). Po kroku 3 komunikat znika, zysk wynosi 19,80 zł.

### TC-WYN-07 · Stan w trakcie obliczeń
**Wymagania:** NF-4 · **Priorytet:** C
**Kroki:** „Losowe dane” (Adresów 50, Paczek 100, Maks. X/Y 30), „Symulowane wyżarzanie”, „Symuluj”.
**Oczekiwany rezultat:** w trakcie obliczeń (kilka sekund) przycisk ma napis „Liczenie…” i jest nieaktywny; wyświetla się komunikat „Liczenie…”. Po zakończeniu komunikat znika i pojawia się wynik.

---

## 10. Graf skierowany (F-G1…F-G7)

Dla testów TC-GRF-01…08 użyj D3 i opcji „Porównaj wszystkie” (wynik dokładnego algorytmu, 2 kursy), chyba że opisano inaczej.

### TC-GRF-01 · Osie, skala, siatka
**Wymagania:** F-G1 · **Priorytet:** M
**Oczekiwany rezultat:** wykres w układzie współrzędnych z osiami X i Y, podpisami „X [km]” i „Y [km]”, podziałką liczb całkowitych (dla D3: 0…20), delikatną siatką. Wykres jest **kwadratowy**: 1 km ma tę samą długość na obu osiach (np. odległość punktów (0,0)–(10,0) wygląda jak (0,0)–(0,10)).

### TC-GRF-02 · Magazyn
**Wymagania:** F-G2 · **Priorytet:** M
**Oczekiwany rezultat:** w punkcie (0, 0) czarny kwadrat z literą „M”, w legendzie „Magazyn (0, 0)”. Każdy kurs zaczyna się i kończy w nim.

### TC-GRF-03 · Węzły adresów
**Wymagania:** F-G3 · **Priorytet:** M
**Oczekiwany rezultat:** każdy adres to koło z numerem Lp. w środku, w pozycji (X, Y). Adresy odwiedzone mają obrys w kolorze pierwszego kursu, który je odwiedza, oraz czarną plakietkę z liczbą dostarczonych tam paczek (zgodną z tabelą planu). Adresy nieodwiedzone są szare, przerywane, bez plakietki (legenda: „Adres nieodwiedzony”). Sprawdź to na wyniku TC-SIM-06 (adres #1 jest nieodwiedzony) i TC-ALG-04 (wiersz „Zachłanny”).

### TC-GRF-04 · Krawędzie, strzałki i numeracja
**Wymagania:** F-G4 · **Priorytet:** M
**Oczekiwany rezultat:** krawędzie to krzywe ze strzałkami wskazującymi kierunek jazdy. Na każdej krawędzi biała etykieta z numerem przejazdu (1, 2, 3…). Numery są takie same jak w kolumnie „Przejazd” tabeli planu: pierwszy przejazd wychodzi z magazynu, ostatni w kursie wraca do magazynu. Strzałki nie są zasłonięte przez węzły. Krzywe różnych kursów nie nakładają się całkowicie (każdy kurs jest wygięty inaczej).

### TC-GRF-05 · Kolory kursów i legenda
**Wymagania:** F-G5 · **Priorytet:** M
**Oczekiwany rezultat:** każdy kurs ma inny kolor (krawędzie, etykiety, obrys węzłów). Legenda zawiera wpisy „Kurs N (K paczek, X km)” w tych samych kolorach co w nagłówkach kursów w tabeli planu; wartości zgadzają się z planem. Legenda zawiera też „Magazyn” i „Adres nieodwiedzony”.

### TC-GRF-06 · Dymek węzła
**Wymagania:** F-G6 · **Priorytet:** S
**Kroki:** najedź kursorem na węzły: odwiedzony, nieodwiedzony, i (po wczytaniu D4) adres #1.
**Oczekiwany rezultat:** czarny dymek z nagłówkiem „Adres #N (X, Y)” i linią na każdą paczkę pod tym adresem: „Paczka ID: premia” (dla niedostarczonych dopisek „– niedostarczona”); dla każdej wizyty: „Kurs K, przejazd P: przyjazd H:MM, S szt.”. Dla adresu bez paczek: „Brak paczek”. Dla D4 adres #1 pokazuje trzy wizyty (po jednej w każdym kursie), a godziny zgadzają się z tabelą planu. Dymek podąża za kursorem i znika po jego opuszczeniu.

### TC-GRF-07 · Dymek krawędzi i magazynu
**Wymagania:** F-G6 · **Priorytet:** S
**Oczekiwany rezultat:** najechanie na krawędź: „Przejazd P: #A → #B” (lub „Magazyn”), pod spodem „Kurs K” i długość w km zgodna z tabelą planu. Najechanie na magazyn: „Magazyn (0, 0)” i „Kursów: N”. Krawędź pogrubia się przy najechaniu.

### TC-GRF-08 · Eksport grafu do SVG i PNG
**Wymagania:** F-G7 · **Priorytet:** C
**Kroki:**
1. Kliknij „SVG”, a następnie „PNG” nad grafem.
2. Otwórz pobrane pliki `trasa-kuriera.svg` i `trasa-kuriera.png`.

**Oczekiwany rezultat:** oba pliki pobierają się. Obraz ma białe tło i wygląda jak graf na ekranie: osie, siatka, węzły z numerami, plakietki, strzałki z numeracją, kolory kursów. Plik SVG otwarty samodzielnie w przeglądarce (poza aplikacją) zachowuje style. Plik PNG nie jest pusty i ma ostrość 2× (nie rozmazuje się przy powiększeniu 100%).

### TC-GRF-09 · Skala dla dużych współrzędnych
**Wymagania:** F-G1 · **Priorytet:** S
**Kroki:** adresy #1 (100, 80) i #2 (3, 4), paczka 1 → #1 (premia 500), paczka 2 → #2 (premia 20). Symuluj.
**Oczekiwany rezultat:** skala osi obejmuje wszystkie punkty z niewielkim marginesem (do ok. 109), podziałka jest czytelna (etykiety się nie nakładają), punkty widoczne w całości.

### TC-GRF-10 · Więcej niż osiem kursów
**Wymagania:** F-G5 · **Priorytet:** C
**Kroki:** wynik z TC-SIM-14 (9 kursów).
**Oczekiwany rezultat:** kursy 1–8 mają różne kolory z palety, kurs 9 jest szary, a legenda zawiera wpis dla szarego koloru (przy 9 kursach tekst ma obecnie postać „Kursy 9–9”). Numery na krawędziach pozwalają odróżnić przejazdy także bez koloru; wszystkie strzałki mają groty.

### TC-GRF-11 · Czytelność przy dużej liczbie punktów
**Wymagania:** F-G3, F-G4 · **Priorytet:** C
**Kroki:** „Losowe dane”: 25 adresów, 60 paczek, Maks. X/Y 30; „Symulowane wyżarzanie”, „Symuluj”.
**Oczekiwany rezultat:** graf renderuje się bez błędów i opóźnień; dymki działają; liczba kolorowych kursów w legendzie zgadza się z liczbą kursów w kafelku „Kursy”.

### TC-GRF-12 · Graf przy zmianie wyniku
**Wymagania:** F-W4 · **Priorytet:** S
**Oczekiwany rezultat:** po wyborze innego wiersza w tabeli porównawczej (TC-WYN-04) graf i legenda odświeżają się, a dymki pokazują dane tego wyniku.

---

## 11. Interfejs API (F-D1, rozdz. 6 specyfikacji)

> Przypadki wykonuj w terminalu. `B=http://localhost:3000/api`. Przypadki z `PUT` nadpisują dane w bazie.

Wspólna poprawna treść (zmienna `OK`):
```bash
OK='{"addresses":[{"id":1,"x":3,"y":4}],"parcels":[{"id":1,"addressId":1,"premium":20}],"params":{"fuelPrice":6.5,"consumption":8,"workHours":8,"capacity":10,"speed":50,"deliveryMinutes":5},"algorithm":"greedy"}'
```

### TC-API-01 · Odczyt i zapis definicji
**Wymagania:** F-D1 · **Priorytet:** M
```bash
curl -s -X PUT $B/scenario -H 'content-type: application/json' -d "$OK"
curl -s $B/scenario
```
**Oczekiwany rezultat:** obie odpowiedzi mają kod 200 i treść zgodną z wysłaną (adresy, paczki, `params`, `algorithm`). Pusta baza zwraca puste tablice i domyślne parametry z `algorithm: "annealing"`.

### TC-API-02 · Odrzucanie niepoprawnych danych (PUT /scenario)
**Wymagania:** F-A5, F-P4, F-S2 · **Priorytet:** M
Wyślij `PUT $B/scenario` z `OK` zmodyfikowanym w jednym miejscu:

| Modyfikacja | Oczekiwany rezultat |
|---|---|
| `"premium":-1` | 400, komunikat o ujemnej premii |
| adres `"x":0,"y":0` | 400, „Adres #1 nie może leżeć w magazynie (0,0)” |
| adres `"x":2.5` | 400, X musi być liczbą całkowitą |
| paczka `"addressId":9` | 400, „Paczka #1 wskazuje nieistniejący adres #9” |
| dwa adresy z `"id":1` | 400, „Powtórzona Lp. adresu: 1” |
| `"capacity":0` | 400 |
| `"workHours":25` | 400 |
| `"algorithm":"foo"` | 400 |
| dodatkowe pole `"extra":1` | 400 |
| `"x":100001` | 400 |

Po każdym odrzuconym żądaniu `GET $B/scenario` zwraca **poprzednio zapisaną** definicję (nieudany zapis niczego nie zmienia).

### TC-API-03 · Symulacja
**Wymagania:** F-S4 · **Priorytet:** M
```bash
curl -s -X POST $B/simulate -H 'content-type: application/json' -d "$OK"
```
**Oczekiwany rezultat:** kod 200 (nie 201). Odpowiedź zawiera `results` (1 element), `bestIndex: 0`, `skippedAlgorithms: []`. W wyniku: `summary` (m.in. `profit` ≈ 14,8, `workMinutes` 17, `trips` 1, `delivered` 1, `totalParcels` 1), `trips` z przystankami (`addressId`, `x`, `y`, `parcelIds`, `arrivalMinute`, `legKm`), `skipped` (pusta), `computeMs`. Z `"algorithm":"all"` odpowiedź zawiera trzy wyniki (dokładny, zachłanny, wyżarzanie).

### TC-API-04 · Błędy symulacji
**Wymagania:** ALG-1, T1 · **Priorytet:** M
1. `POST $B/simulate` z `"parcels":[]` → 400, „Brak paczek do symulacji”.
2. `POST $B/simulate` z `"algorithm":"exact"` i **13 paczkami**:
```bash
PCS=$(for i in $(seq 1 13); do printf '{"id":%d,"addressId":1,"premium":20},' $i; done | sed 's/,$//')
curl -s -X POST $B/simulate -H 'content-type: application/json' -d "{\"addresses\":[{\"id\":1,\"x\":3,\"y\":4}],\"parcels\":[$PCS],\"params\":{\"fuelPrice\":6.5,\"consumption\":8,\"workHours\":8,\"capacity\":10,\"speed\":50,\"deliveryMinutes\":5},\"algorithm\":\"exact\"}"
```
→ 400, komunikat „Za dużo danych dla algorytmu dokładnego (limit: 10 adresów z paczkami i 12 paczek)”.
3. To samo z `"algorithm":"all"` → 200, `skippedAlgorithms` zawiera `exact` z powodem, a `results` ma 2 elementy.

### TC-API-05 · Historia symulacji i limity
**Wymagania:** F-D2 · **Priorytet:** S
```bash
curl -s $B/simulations
curl -s $B/limits
```
**Oczekiwany rezultat:** `/simulations` zwraca listę ostatnich symulacji (najnowsza pierwsza, maks. 20) z polami `id`, `createdAt`, `algorithm`, `profit`; każda wykonana wcześniej symulacja ma wpis (dla `all` — z najlepszym zyskiem). `/limits` zwraca `{"exact":{"maxAddresses":10,"maxParcels":12}}`.

### TC-API-06 · Brak uwierzytelniania
**Wymagania:** NF-8 · **Priorytet:** M
**Oczekiwany rezultat:** wszystkie żądania z TC-API-01…05 działają bez nagłówków autoryzacji, ciasteczek i kluczy; nigdzie nie pojawia się kod 401/403.

---

## 12. Wymagania niefunkcjonalne i zgodność

### TC-NFR-01 · Wydajność
**Wymagania:** NF-1 · **Priorytet:** M
**Kroki:**
1. „Losowe dane”: Adresów 50, Paczek 100, Maks. X/Y 30 → „Generuj”; „Porównaj wszystkie”, „Symuluj”. Odczytaj kolumnę „Obliczenia”.
2. Wczytaj D3 i uruchom „Porównaj wszystkie”; odczytaj czas algorytmu dokładnego.

**Oczekiwany rezultat:** krok 1 — zachłanny < 1 s, wyżarzanie < 5 s; zachłanny nie jest wolniejszy od wyżarzania. Krok 2 — algorytm dokładny < 10 s (w testach ok. 3 s). Interfejs reaguje na kliknięcia także w trakcie obliczeń (okno przeglądarki nie „zamarza” na dłużej niż czas obliczeń).

### TC-NFR-02 · Zgodność z przeglądarkami
**Wymagania:** NF-7 · **Priorytet:** M
**Kroki:** w Chrome, Firefox i Edge wykonaj: TC-DB-02, TC-SIM-02, TC-ALG-04, TC-GRF-04, TC-GRF-06, TC-GRF-08.
**Oczekiwany rezultat:** identyczne wyniki liczbowe i wygląd grafu we wszystkich trzech; pobieranie plików działa; brak błędów w konsoli deweloperskiej (poza ewentualnym ostrzeżeniem o brakującej ikonie strony).

### TC-NFR-03 · Układ strony
**Wymagania:** NF-7 · **Priorytet:** S
**Kroki:** oglądaj stronę z wynikiem (D3) przy szerokości okna 1280 px, a następnie 1000 px.
**Oczekiwany rezultat:** przy 1280 px dwie tabele obok siebie, graf obok planu dnia, brak poziomego przewijania strony. Przy 1000 px (informacyjnie) układ przechodzi do jednej kolumny, bez nakładania się elementów.

### TC-NFR-04 · Język i formatowanie
**Wymagania:** NF-4 · **Priorytet:** S
**Oczekiwany rezultat:** wszystkie etykiety, komunikaty i podpisy są po polsku. Kwoty mają format polski (przecinek dziesiętny, „zł”, spacja jako separator tysięcy), czas jest w formacie „2 h 26 min” / „17 min”, godziny planu w formacie „H:MM”. Jednostki są przy każdym polu liczbowym.

### TC-NFR-05 · Obsługa klawiaturą
**Wymagania:** NF-4 · **Priorytet:** C
**Kroki:** przejdź klawiszem Tab przez cały formularz do przycisku „Symuluj”, wypełnij pola, wybierz algorytm strzałkami, uruchom klawiszem Enter/Spacja.
**Oczekiwany rezultat:** kolejność fokusu jest logiczna (tabele, parametry, algorytmy, przyciski), aktywny element ma widoczną ramkę; symulację da się uruchomić bez myszy.

### TC-NFR-06 · Błąd serwera przy wartości spoza zakresu interfejsu
**Wymagania:** NF-4 · **Priorytet:** C
**Kroki:** adres z X = 100001, Y = 5 i jedna paczka; kliknij „Symuluj”.
**Oczekiwany rezultat:** interfejs nie blokuje pola, ale serwer odrzuca dane; czerwony komunikat z treścią błędu serwera dotyczącą X; formularz zachowuje dane; po poprawce na 100000 symulacja przechodzi (o ile paczka mieści się w czasie — w razie braku opłacalności plan może być pusty).

---

## 13. Funkcje niezaimplementowane (poza zakresem tej wersji)

Poniższych elementów **nie testuj** — nie ma ich w aplikacji (priorytet C lub zmieniona decyzja):
- **F-A6** — ostrzeżenie o adresach o tych samych współrzędnych (TC-ADR-08 sprawdza tylko brak błędu).
- **F-D4** — import/eksport scenariusza do CSV/JSON (eksport dotyczy tylko grafu: SVG/PNG).
- Interfejs do przeglądania historii symulacji (F-D2) — historia jest dostępna tylko przez `GET /api/simulations`.
- **F-D3** — wiele nazwanych scenariuszy (usunięte z wymagań: jedna definicja danych).

---

## 14. Rejestr wykonania testów

| | |
|---|---|
| Tester | |
| Data | |
| Wersja aplikacji (commit) | |
| Przeglądarka / system | |

Wynik: **OK**, **BŁĄD** (opisz w uwagach i podaj numer zgłoszenia) albo **N/D** (nie dotyczy).

| ID | Tytuł | Prio | Wynik | Uwagi |
|---|---|---|---|---|
| TC-DB-01 | Pierwsze uruchomienie na pustej bazie | M | | |
| TC-DB-02 | Ręczny zapis i wczytanie po odświeżeniu | M | | |
| TC-DB-03 | Automatyczny zapis przed symulacją | M | | |
| TC-DB-04 | Zapis nadpisuje całą definicję | M | | |
| TC-DB-05 | Te same dane w innej przeglądarce | M | | |
| TC-DB-06 | Zapamiętanie parametrów i algorytmu | M | | |
| TC-DB-07 | Dane przetrwają restart serwera | M | | |
| TC-DB-08 | Backend niedostępny | S | | |
| TC-ADR-01 | Dodanie adresu | M | | |
| TC-ADR-02 | Lp. stabilna po usunięciu | S | | |
| TC-ADR-03 | Walidacja współrzędnych | M | | |
| TC-ADR-04 | Punkt (0, 0) zabroniony | M | | |
| TC-ADR-05 | Usunięcie adresu bez paczek | M | | |
| TC-ADR-06 | Usunięcie adresu z paczkami | M | | |
| TC-ADR-07 | Licznik paczek przy adresie | C | | |
| TC-ADR-08 | Adresy o identycznych współrzędnych | C | | |
| TC-PAR-01 | Dodanie paczki | M | | |
| TC-PAR-02 | Select adresów aktualizuje się | M | | |
| TC-PAR-03 | Walidacja premii | M | | |
| TC-PAR-04 | Wiele paczek pod jednym adresem | M | | |
| TC-PAR-05 | Usunięcie paczki | M | | |
| TC-PRM-01 | Wartości domyślne i etykiety | M | | |
| TC-PRM-02 | Walidacja parametrów | M | | |
| TC-PRM-03 | Wpływ parametrów na wynik | M | | |
| TC-GEN-01 | Dane przykładowe | C | | |
| TC-GEN-02 | Potwierdzenie zastąpienia danych | C | | |
| TC-GEN-03 | Generator danych losowych | C | | |
| TC-GEN-04 | Walidacja panelu generatora | C | | |
| TC-ALG-01 | Radio buttony algorytmów | M | | |
| TC-ALG-02 | Dokładny niedostępny powyżej limitu | M | | |
| TC-ALG-03 | Granica limitu adresów | S | | |
| TC-ALG-04 | Porównanie na danych przykładowych | M | | |
| TC-ALG-05 | Dokładny nie jest gorszy od heurystyk | M | | |
| TC-ALG-06 | Ograniczenie heurystyk — drogie paliwo | S | | |
| TC-ALG-07 | Każdy algorytm — ten sam wynik na prostych danych | M | | |
| TC-ALG-08 | Powtarzalność wyniku | M | | |
| TC-ALG-09 | Porównanie dla dużych danych | S | | |
| TC-SIM-01 | Jedna paczka (T8) | M | | |
| TC-SIM-02 | Przykład z treści zadania (T9) | M | | |
| TC-SIM-03 | Czas doręczenia 0 (T7) | M | | |
| TC-SIM-04 | Brak opłacalnych paczek (T2) | M | | |
| TC-SIM-05 | Premia równa kosztowi paliwa | S | | |
| TC-SIM-06 | Adres poza zasięgiem (T3) | M | | |
| TC-SIM-07 | Limit czasu pracy | M | | |
| TC-SIM-08 | Zmniejszenie limitu czasu | M | | |
| TC-SIM-09 | Pojemność — kilka kursów (T4) | M | | |
| TC-SIM-10 | Duża pojemność — jeden kurs (T5) | M | | |
| TC-SIM-11 | Duży czas pracy (T6) | S | | |
| TC-SIM-12 | Wolny samochód | S | | |
| TC-SIM-13 | Ograniczona pojemność, wiele adresów | S | | |
| TC-SIM-14 | Przypadek z 9 kursami | S | | |
| TC-SIM-15 | Wszystkie paczki rozliczone | M | | |
| TC-WYN-01 | Podsumowanie | M | | |
| TC-WYN-02 | Kontrola arytmetyczna wyniku | M | | |
| TC-WYN-03 | Plan dnia | M | | |
| TC-WYN-04 | Wybór wyniku w tabeli porównawczej | S | | |
| TC-WYN-05 | Powody niedostarczenia paczki | S | | |
| TC-WYN-06 | Informacja o nieaktualnym wyniku | S | | |
| TC-WYN-07 | Stan w trakcie obliczeń | C | | |
| TC-GRF-01 | Osie, skala, siatka | M | | |
| TC-GRF-02 | Magazyn | M | | |
| TC-GRF-03 | Węzły adresów | M | | |
| TC-GRF-04 | Krawędzie, strzałki, numeracja | M | | |
| TC-GRF-05 | Kolory kursów i legenda | M | | |
| TC-GRF-06 | Dymek węzła | S | | |
| TC-GRF-07 | Dymek krawędzi i magazynu | S | | |
| TC-GRF-08 | Eksport SVG i PNG | C | | |
| TC-GRF-09 | Skala dla dużych współrzędnych | S | | |
| TC-GRF-10 | Więcej niż osiem kursów | C | | |
| TC-GRF-11 | Czytelność przy dużej liczbie punktów | C | | |
| TC-GRF-12 | Graf przy zmianie wyniku | S | | |
| TC-API-01 | Odczyt i zapis definicji | M | | |
| TC-API-02 | Odrzucanie niepoprawnych danych | M | | |
| TC-API-03 | Symulacja | M | | |
| TC-API-04 | Błędy symulacji | M | | |
| TC-API-05 | Historia symulacji i limity | S | | |
| TC-API-06 | Brak uwierzytelniania | M | | |
| TC-NFR-01 | Wydajność | M | | |
| TC-NFR-02 | Zgodność z przeglądarkami | M | | |
| TC-NFR-03 | Układ strony | S | | |
| TC-NFR-04 | Język i formatowanie | S | | |
| TC-NFR-05 | Obsługa klawiaturą | C | | |
| TC-NFR-06 | Błąd serwera przy wartości spoza zakresu | C | | |

## 15. Pokrycie wymagań

| Wymaganie | Przypadki testowe |
|---|---|
| F-A1…F-A5 (adresy) | TC-ADR-01…08 |
| F-P1…F-P5 (paczki) | TC-PAR-01…05 |
| F-S1, F-S2 (parametry) | TC-PRM-01…03 |
| F-S3 (wybór algorytmu) | TC-ALG-01…03, TC-ALG-07 |
| F-S4 (przycisk „Symuluj”) | TC-DB-01, TC-ADR-03, TC-PAR-03, TC-PRM-02, TC-SIM-01 |
| F-S5 (dane przykładowe i losowe) | TC-GEN-01…04 |
| F-W1…F-W4 (wyniki) | TC-WYN-01…07, TC-ALG-04, TC-ALG-09, TC-SIM-15 |
| F-G1…F-G7 (graf) | TC-GRF-01…12 |
| F-D1, F-D1a, F-D1b, F-D2 (baza) | TC-DB-01…08, TC-API-01, TC-API-05 |
| ALG-1…ALG-3, A-1…A-4 | TC-ALG-02…09, TC-SIM-* |
| T1…T9 (przypadki brzegowe) | T1: TC-DB-01 · T2: TC-SIM-04 · T3: TC-SIM-06 · T4: TC-SIM-09 · T5: TC-SIM-10 · T6: TC-SIM-11 · T7: TC-SIM-03 · T8: TC-SIM-01 · T9: TC-SIM-02 |
| NF-1 (wydajność) | TC-NFR-01 |
| NF-3 (powtarzalność) | TC-ALG-08 |
| NF-4 (użyteczność) | TC-NFR-04…06, TC-WYN-06, TC-WYN-07 |
| NF-7 (przeglądarki, układ) | TC-NFR-02, TC-NFR-03 |
| NF-8, Z10 (brak użytkowników) | TC-DB-05, TC-API-06 |
