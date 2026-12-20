# Optymalizacja zysku kuriera

Aplikacja webowa, która wybiera paczki i kolejność ich dostarczenia tak, żeby zysk kuriera (premie − koszt paliwa) był jak największy. Plan musi mieścić się w limicie czasu pracy i pojemności auta. Specyfikacja wymagań: [`docs/specyfikacja.md`](docs/specyfikacja.md).

- **backend/** – NestJS + TypeORM + SQLite (`sql.js`, bez kompilacji natywnej), algorytmy w `backend/src/algorithms`
- **frontend/** – React + Vite, graf rysowany w SVG (skale `d3-scale`)

## Uruchomienie

Wymagany Node.js ≥ 20.

```bash
npm install
npm run dev
```

- frontend: http://localhost:5173
- API: http://localhost:3000/api

Baza danych zapisuje się w pliku `backend/data/courier.sqlite`, który powstaje przy pierwszym uruchomieniu.

Jeśli porty są zajęte, uruchom części osobno:

```bash
PORT=3100 npm run start:dev -w backend
API_URL=http://localhost:3100 npm run dev -w frontend -- --port 5180
```

## Testy

```bash
npm test
```

Testy (Jest, `backend/test`) sprawdzają:
- wzory z rozdz. 2 specyfikacji, w tym przykład 10 + 3·d + 10 = 35 min;
- przypadki brzegowe T2–T9;
- dopuszczalność planów każdego algorytmu;
- zgodność algorytmu dokładnego z pełnym przeglądem (brute force);
- powtarzalność wyżarzania;
- wymagania wydajnościowe NF-1.

## Algorytmy

| Algorytm | Plik | Charakterystyka |
|---|---|---|
| Dokładny (branch & bound) | `exact.ts` | Gwarantuje optimum; dostępny do 10 adresów z paczkami i 12 paczek |
| Zachłanny + lokalna poprawa | `greedy.ts`, `moves.ts` | Wstawianie wg stosunku zysk/czas, potem 2-opt, usuwanie, przenoszenie i zamiana postojów |
| Symulowane wyżarzanie | `annealing.ts` | Startuje od wyniku zachłannego; stały seed daje powtarzalny wynik |

Wszystkie algorytmy korzystają z jednej funkcji oceny (`model.ts`).

## API

| Metoda | Ścieżka | Opis |
|---|---|---|
| GET | `/api/scenario` | Jedyna zapisana definicja: adresy, paczki, parametry |
| PUT | `/api/scenario` | Nadpisanie definicji |
| POST | `/api/simulate` | Symulacja (`algorithm`: `exact`, `greedy`, `annealing` lub `all`) |
| GET | `/api/simulations` | Historia uruchomień |
| GET | `/api/limits` | Limity algorytmu dokładnego |
