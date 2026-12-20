# Specyfikacja wymagań — System optymalizacji zysków kuriera

> Wersja: 1.0 · Data: 2026-12-20 · Status: do akceptacji

## 1. Wprowadzenie

### 1.1. Cel systemu
Aplikacja webowa wyznacza plan dnia pracy kuriera. Plan określa, które paczki kurier dostarczy, w jakich kursach i w jakiej kolejności, tak aby jego **zysk** (suma premii minus koszt paliwa) był jak największy. Plan musi mieścić się w limicie czasu pracy i w pojemności samochodu. Wynik jest prezentowany jako podsumowanie liczbowe i jako graf skierowany narysowany w układzie współrzędnych X/Y.

### 1.2. Klasyfikacja problemu
Problem nie jest klasycznym problemem komiwojażera (TSP), ponieważ:
- kurier **nie musi** odwiedzić wszystkich adresów, tylko wybiera paczki opłacalne (*prize-collecting*),
- obowiązują dwa ograniczenia: **czas pracy** `g` (na cały dzień) i **pojemność** `m` (na jeden kurs),
- dozwolone jest **wiele kursów** z powrotem do magazynu.

Formalnie jest to *Multi-trip Capacitated Team Orienteering Problem* / *Prize-Collecting VRP*. Problem jest NP-trudny, więc system udostępnia kilka algorytmów (rozdz. 5).

### 1.3. Słownik
| Pojęcie | Znaczenie |
|---|---|
| Magazyn | Punkt (0,0), początek i koniec każdego kursu |
| Adres | Punkt (X, Y) o współrzędnych całkowitych, do którego mogą trafić paczki |
| Paczka | Przesyłka przypisana do adresu, z premią dla kuriera |
| Kurs | Trasa magazyn → adresy → magazyn, przewożąca ≤ `m` paczek |
| Plan dnia | Uporządkowana lista kursów |
| Zysk | Suma premii dostarczonych paczek − koszt paliwa |

### 1.4. Przyjęte założenia (rozstrzygnięte niejasności)
| # | Założenie |
|---|---|
| Z1 | Model jest **deterministyczny**. Zdanie „im wyższa premia, tym bardziej prawdopodobne, że kurier paczkę dostarczy” rozumiemy jako cel: maksymalizację zysku. Nie ma losowości w decyzjach kuriera. |
| Z2 | Decyzja o dostarczeniu zapada **na poziomie paczki**. Z jednego adresu kurier może dostarczyć część paczek, pozostałe w innym kursie albo wcale. |
| Z3 | Limit `g` obejmuje **cały dzień łącznie z powrotem do magazynu** po ostatnim kursie. |
| Z4 | Załadunek w magazynie między kursami trwa **0 minut**. |
| Z5 | Jedynym kosztem jest **paliwo**. Czas pracy i amortyzacja auta nie są wyceniane. |
| Z6 | Współrzędne adresów to liczby całkowite **≥ 0**. Adres nie może leżeć w punkcie (0,0) (magazyn). |
| Z7 | Prędkość `v` podawana jest w **km/h**. Jedna jednostka układu = 1 km. |
| Z8 | Jeżeli nic się nie opłaca, poprawnym wynikiem jest **pusty plan** (zysk 0). |
| Z9 | Kurier jeździ po linii prostej (odległość euklidesowa). |
| Z10 | **Brak użytkowników i logowania.** Aplikacja jest jednostanowiskowa, a w bazie istnieje **jedna** definicja danych (adresy, paczki, parametry), wspólna dla każdego, kto otworzy stronę. |

## 2. Model matematyczny

### 2.1. Parametry symulacji
| Symbol | Nazwa | Jednostka | Typ | Wartość domyślna |
|---|---|---|---|---|
| `b` | Cena paliwa | zł/l | liczba > 0 | 6.50 |
| `c` | Spalanie | l/100 km | liczba > 0 | 8.0 |
| `g` | Czas pracy | h | liczba > 0 | 8 |
| `m` | Pojemność auta | paczek | całkowita ≥ 1 | 10 |
| `v` | Prędkość | km/h | liczba > 0 | 50 |
| `d` | Czas doręczenia jednej paczki | min | liczba ≥ 0 | 5 |

### 2.2. Wzory
- Odległość: `dist(A,B) = √((xA − xB)² + (yA − yB)²)` [km]
- Czas przejazdu: `t(A,B) = dist(A,B) / v · 60` [min]
- Czas kursu: `Σ t(odcinków kursu) + (liczba paczek w kursie) · d` [min]
- Czas dnia: `T = Σ czasów kursów`, ograniczenie: `T ≤ g · 60`
- Dystans dnia: `D = Σ dist(odcinków wszystkich kursów)` [km]
- Koszt paliwa: `K = D · c / 100 · b` [zł]
- Suma premii: `P = Σ premii dostarczonych paczek` [zł]
- **Funkcja celu: maksymalizuj `Z = P − K`**

Ograniczenia:
1. Każdy kurs zaczyna się i kończy w (0,0).
2. W każdym kursie liczba paczek ≤ `m`.
3. Każda paczka jest dostarczona co najwyżej raz.
4. `T ≤ g · 60`.

### 2.3. Przykład kontrolny (z treści zadania)
Dojazd do adresu trwa 10 min, kurier dostarcza tam 3 paczki, `d = 5`:
`t = 10 + 3·5 + 10 = 35 min`. Ten przypadek musi być objęty testem jednostkowym.

## 3. Architektura i technologie

| Warstwa | Technologia |
|---|---|
| Backend | Node.js + **NestJS** (TypeScript), REST API |
| Baza danych | **SQLite**: TypeORM + sterownik `sql.js` (SQLite w WebAssembly, bez kompilacji natywnej), plik `backend/data/courier.sqlite` |
| Frontend | **React + Vite** (TypeScript) |
| Wizualizacja | SVG renderowane w React z pomocą **D3** (skale, osie, strzałki) |
| Testy | Jest (backend: algorytmy i wzory), Vitest / React Testing Library (frontend) |

Struktura repozytorium (monorepo):
```
/backend    – NestJS: moduły scenario, simulation, algorithms
/frontend   – React: formularze, tabele, wizualizacja
/docs       – dokumentacja (ten plik)
```

Obliczenia wykonuje **backend**: algorytmy są niezależne od UI i testowalne jednostkowo.

## 4. Wymagania funkcjonalne

Priorytety: **M** – must have, **S** – should have, **C** – could have.

### 4.1. Tabela adresów
| ID | Wymaganie | Prio |
|---|---|---|
| F-A1 | Tabela, w której każdy wiersz to adres: **Lp.** (nadawana automatycznie, tylko do odczytu), input liczbowy **X**, input liczbowy **Y**. | M |
| F-A2 | Przycisk „Dodaj adres” dodaje pusty wiersz z kolejną liczbą porządkową. | M |
| F-A3 | Każdy wiersz ma przycisk „Usuń”. Usunięcie adresu, do którego są przypisane paczki, wymaga potwierdzenia i usuwa także te paczki (albo jest blokowane, do decyzji w implementacji). | M |
| F-A4 | Lp. jest stabilnym identyfikatorem adresu: po usunięciu wiersza pozostałe adresy nie zmieniają numerów. | S |
| F-A5 | Walidacja: X, Y całkowite ≥ 0, para (0,0) niedozwolona, błędne pole podświetlone z komunikatem. | M |
| F-A6 | Ostrzeżenie (nie błąd), gdy dwa wiersze mają identyczne współrzędne. | C |

### 4.2. Tabela paczek
| ID | Wymaganie | Prio |
|---|---|---|
| F-P1 | Tabela, w której każdy wiersz to paczka: **ID paczki** (automatyczne), **select z adresem** (lista adresów z tabeli 4.1 w formacie „#Lp (X, Y)”), input liczbowy **premia** [zł]. | M |
| F-P2 | Przyciski „Dodaj paczkę” i „Usuń”. | M |
| F-P3 | Wiele paczek może mieć ten sam adres. | M |
| F-P4 | Walidacja: adres wybrany, premia ≥ 0 (do 2 miejsc po przecinku). | M |
| F-P5 | Select aktualizuje się na bieżąco przy zmianie tabeli adresów. | M |

### 4.3. Parametry symulacji
| ID | Wymaganie | Prio |
|---|---|---|
| F-S1 | Pod tabelami osobne inputy na parametry `b, c, g, m, v, d` z etykietami i jednostkami, wypełnione wartościami domyślnymi (rozdz. 2.1). | M |
| F-S2 | Walidacja zgodnie z kolumną „Typ” w 2.1. | M |
| F-S3 | Wybór algorytmu przez **radio buttony** (rozdz. 5) oraz opcja „Porównaj wszystkie”. | M |
| F-S4 | Przycisk **„Symuluj”** pod formularzem. Jest nieaktywny, gdy formularz zawiera błędy lub nie ma żadnej paczki. | M |
| F-S5 | Przyciski „Wczytaj dane przykładowe” i „Generuj losowe dane” (liczba adresów, paczek, zakres współrzędnych i premii). | C |

### 4.4. Wyniki
| ID | Wymaganie | Prio |
|---|---|---|
| F-W1 | Podsumowanie: łączny dystans [km], **koszt paliwa** [zł], **łączny czas pracy** [h:min] (z podziałem na jazdę i doręczenia), **suma premii** [zł], **zysk** [zł], liczba kursów, liczba dostarczonych paczek z liczby wszystkich. | M |
| F-W2 | Tabela planu w kolejności dostaw: nr kursu, nr przejazdu (ten sam co na grafie; powrót do magazynu też jest przejazdem), adres (Lp., X, Y), ID dostarczanych paczek, premie, czas przybycia (minuta od startu), dystans odcinka. | M |
| F-W3 | Lista paczek **niedostarczonych** z powodem: „poza zasięgiem” (nawet osobny kurs przekracza `g`), „nieopłacalna” (premia nie pokrywa paliwa na najtańsze dołożenie do planu) lub „brak czasu / pojemności”. | S |
| F-W4 | W trybie „Porównaj wszystkie”: tabela porównawcza algorytmów (zysk, czas, dystans, czas obliczeń [ms]) z wyróżnionym najlepszym wynikiem. Wizualizacja pokazuje najlepszy wynik, z możliwością przełączenia na inny. | S |

### 4.5. Wizualizacja (graf skierowany)
| ID | Wymaganie | Prio |
|---|---|---|
| F-G1 | Wykres w układzie współrzędnych z **osiami X i Y**, podziałką (1 jednostka = 1 km) i siatką. Skala dopasowuje się do zakresu danych. | M |
| F-G2 | Magazyn (0,0) wyraźnie wyróżniony (inny kształt lub kolor, etykieta „Magazyn”). | M |
| F-G3 | Adresy jako węzły z etykietą Lp. i liczbą dostarczonych paczek. Adresy nieodwiedzone są wyszarzone. | M |
| F-G4 | Odcinki trasy jako **krawędzie skierowane ze strzałkami**, z numerem kolejności przejazdu. | M |
| F-G5 | Każdy kurs ma **inny kolor**, a legenda opisuje kursy. | M |
| F-G6 | Tooltip po najechaniu na węzeł: współrzędne, paczki (ID, premia), czas przybycia. | S |
| F-G7 | Eksport wykresu do PNG/SVG. | C |

### 4.6. Persystencja (SQLite)
| ID | Wymaganie | Prio |
|---|---|---|
| F-D1 | W bazie przechowywana jest **jedna** definicja adresów (oraz paczek i parametrów). Przy wejściu na ekran jest ona automatycznie wczytywana i wypełnia tabele oraz inputy. | M |
| F-D1a | Zmiany zapisywane są do bazy przyciskiem „Zapisz” oraz automatycznie przed każdą symulacją. Zapis nadpisuje całą definicję (adresy, paczki, parametry) w jednej transakcji. | M |
| F-D1b | Przy pierwszym uruchomieniu (pusta baza) ekran startuje z pustymi tabelami i domyślnymi parametrami. | M |
| F-D2 | Zapis wyników symulacji (historia uruchomień: data, algorytm, parametry, wynik). | S |
| F-D4 | Import i eksport scenariusza do CSV / JSON. | C |

## 5. Algorytmy

Nie istnieje jeden algorytm, który dla tego problemu w rozsądnym czasie zawsze daje optimum, dlatego system udostępnia kilka metod (radio F-S3).

| ID | Algorytm | Opis | Gwarancja | Zakres |
|---|---|---|---|---|
| ALG-1 | **Dokładny (branch & bound)** | Przeszukiwanie z odcięciami po górnym ograniczeniu zysku (bieżący zysk + suma premii pozostałych paczek). | Optimum | Małe instancje, np. ≤ 10 adresów / 12 paczek. Powyżej limitu opcja jest nieaktywna i ma podpowiedź. |
| ALG-2 | **Zachłanny + lokalna poprawa** | Iteracyjnie wstawia paczkę (lub grupę paczek pod adresem) o najlepszym stosunku `Δzysku / Δczasu` w najtańsze miejsce w istniejących kursach lub w nowym kursie. Potem poprawia trasy przez 2-opt oraz ruchy dodaj, usuń, zamień paczkę, aż do braku poprawy. | Heurystyka, szybka | Dowolny rozmiar |
| ALG-3 | **Symulowane wyżarzanie** | Startuje od wyniku ALG-2 i stosuje losowe ruchy (dodanie, usunięcie, zamiana paczki, przeniesienie między kursami, 2-opt). Akceptuje rozwiązania gorsze z prawdopodobieństwem malejącym z temperaturą. Ziarno losowości jest konfigurowalne, więc wynik jest powtarzalny. | Heurystyka, zwykle lepsza od ALG-2 | Dowolny rozmiar |

Wymagania wspólne:
- **A-1** Każdy algorytm zwraca rozwiązanie **dopuszczalne**, czyli spełniające ograniczenia z 2.2.
- **A-2** Wszystkie algorytmy korzystają z jednej funkcji oceny (wzory 2.2), pokrytej testami.
- **A-3** Paczki pod tym samym adresem doręczane w jednym postoju nie generują dodatkowego przejazdu, tylko czas `d` za każdą.
- **A-4** W trybie testowym ALG-2 i ALG-3 porównywane są z ALG-1 na małych instancjach (raport różnicy od optimum).

## 6. API (REST)

| Metoda | Ścieżka | Opis |
|---|---|---|
| GET | `/api/scenario` | Pobierz jedyną zapisaną definicję (adresy, paczki, parametry) |
| PUT | `/api/scenario` | Nadpisz definicję w bazie |
| POST | `/api/simulate` | Uruchom symulację: `{ addresses, packages, params, algorithm \| "all" }` |
| GET | `/api/simulations` | Historia symulacji (S) |
| GET | `/api/limits` | Limity rozmiaru danych dla algorytmu dokładnego |

Odpowiedź `/api/simulate` zawsze zawiera listę wyników (jeden albo kilka w trybie `all`):
```json
{
  "bestIndex": 0,
  "skippedAlgorithms": [],
  "results": [{
  "algorithm": "annealing",
  "summary": {
    "distanceKm": 42.7, "fuelCost": 22.20, "workMinutes": 412,
    "driveMinutes": 51.2, "deliveryMinutes": 360,
    "totalPremium": 540.00, "profit": 517.80,
    "trips": 3, "delivered": 18, "totalParcels": 25
  },
  "trips": [
    {
      "no": 1,
      "stops": [
        { "addressId": 4, "x": 3, "y": 5, "parcelIds": [7, 9],
          "arrivalMinute": 7.0, "legKm": 5.83 }
      ],
      "returnLegKm": 5.83
    }
  ],
  "skipped": [{ "parcelId": 12, "addressId": 3, "premium": 4.5, "reason": "UNPROFITABLE" }],
  "computeMs": 184
  }]
}
```

Backend waliduje dane niezależnie od frontendu (DTO + `class-validator`). Błędy zwraca jako `400` z listą pól.

## 7. Wymagania niefunkcjonalne

| ID | Wymaganie |
|---|---|
| NF-1 | **Wydajność:** ALG-2 dla 100 paczek < 1 s, ALG-3 < 5 s, ALG-1 w swoim limicie < 10 s. |
| NF-2 | **Poprawność:** testy jednostkowe wzorów (w tym przykład 2.3) i dopuszczalności rozwiązań każdego algorytmu. |
| NF-3 | **Powtarzalność:** te same dane, parametry i ziarno dają ten sam wynik. |
| NF-4 | **Użyteczność:** interfejs w języku polskim, czytelne komunikaty walidacji, jednostki przy każdym polu. |
| NF-5 | **Uruchomienie:** całość startuje jedną komendą (np. `npm run dev` w katalogu głównym). Instrukcja w `README.md`. |
| NF-6 | **Jakość kodu:** TypeScript w trybie `strict`, ESLint + Prettier. |
| NF-7 | **Przeglądarki:** aktualne Chrome, Firefox, Edge. Układ działa od szerokości 1280 px. |
| NF-8 | **Bez uwierzytelniania:** system nie ma kont, logowania ani ról. API jest dostępne bez autoryzacji. |

## 8. Przypadki brzegowe (scenariusze testowe)

| # | Sytuacja | Oczekiwany wynik |
|---|---|---|
| T1 | Brak paczek | Przycisk „Symuluj” nieaktywny |
| T2 | Wszystkie premie mniejsze niż koszt dojazdu | Pusty plan, zysk 0, wszystkie paczki „nieopłacalne” |
| T3 | Adres tak daleko, że dojazd i powrót > `g` | Jego paczki pominięte z powodem „brak czasu” |
| T4 | Więcej paczek pod jednym adresem niż `m` | Rozbicie na kilka kursów, jeśli to się opłaca |
| T5 | Bardzo duże `m` | Jeden kurs (pojemność nieistotna) |
| T6 | Bardzo duże `g` | Dostarczone wszystkie opłacalne paczki |
| T7 | `d = 0` | Czas pracy = sam czas jazdy |
| T8 | Jedna paczka | Kurs 0 → adres → 0, jeśli premia > koszt paliwa |
| T9 | Przykład 2.3 | Czas 35 min |

## 9. Kryteria akceptacji
1. Użytkownik wprowadza adresy i paczki w dwóch tabelach, ustawia parametry, wybiera algorytm i klika „Symuluj”.
2. System wyświetla podsumowanie (paczki i kolejność, koszt paliwa, czas pracy, suma premii, zysk) oraz graf skierowany na osiach X/Y z kolorowymi kursami.
3. Wynik spełnia wszystkie ograniczenia (czas, pojemność, start i koniec w magazynie).
4. Zapisana definicja adresów, paczek i parametrów wczytuje się automatycznie przy wejściu na ekran (SQLite).
5. Testy z rozdz. 8 przechodzą.
