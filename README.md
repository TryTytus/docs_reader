# Docpath

Czytnik dokumentacji w Electronie, React i Mantine. Interfejs i karty są po polsku. Nazwy rozdziałów i tematów pozostają w języku źródła, dzięki czemu łatwo znaleźć je w oryginale.

## Pierwsze uruchomienie

Na Macu z Apple Silicon otwórz `release/Docpath-darwin-arm64/Docpath.app`. To lokalna kompilacja z podpisem ad hoc. Nie była notaryzowana przez Apple.

Do pracy ze źródłami potrzebujesz Node.js 22.12 lub nowszego i npm. W katalogu projektu uruchom `npm ci`, a potem `npm start`. Polecenie `npm run dev` uruchamia serwer deweloperski i Electron. `npm run package` buduje aplikację dla bieżącego systemu i architektury. Wersję desktopową sprawdzono na macOS arm64.

## Jak czytać

1. Wybierz dokumentację po lewej. Przycisk **Rozpocznij naukę** otwiera pierwszy nieukończony temat. Pierwszy rozdział PostgreSQL ma pięć gotowych kart działających bez sieci i logowania.
2. Przycisk na dole karty zalicza ją do dziennego celu i przechodzi dalej. Ostatnia karta kończy temat. Aby zmienić cel, kliknij **Cel dzienny**. Ręczne odhaczenie tematu lub całego rozdziału nie zmienia dziennego licznika. Rozdział można odhaczyć polem wyboru obok nazwy.
3. **Zaloguj się do ChatGPT** otwiera domyślną przeglądarkę. Potrzebujesz konta z dostępem do Codex. Wymianę poświadczeń i zapamiętanie sesji obsługuje [Codex App Server](https://developers.openai.com/codex/app-server/). Zużycie podlega [zasadom planu ChatGPT dla Codex](https://developers.openai.com/codex/auth/). Aplikacja używa osobnego katalogu sesji. W **Ustawieniach** możesz się wylogować.
4. Po zalogowaniu otwarcie widoku kart bez gotowego zestawu przekazuje Codex tytuł i bieżący fragment dokumentacji. Dłuższy tekst dzielony jest lokalnie na fragmenty do ok. 6500 znaków. Model przygotowuje jedną lub więcej kart na fragment. Kolejny fragment trafia do modelu dopiero po przejściu dalej. Limit wynosi 8, 15 lub 30 zdań tekstu na kartę, domyślnie 15. Kod jest osobnym polem. Zmiana limitu wybiera osobny zestaw kart. W pierwszym rozdziale PostgreSQL pod kartą startową jest przycisk przygotowania własnego zestawu.
5. W razie wątpliwości sprawdź **Tekst źródłowy** lub otwórz oryginał przez **Dokumentacja**. Model może popełnić błąd lub pominąć szczegół. Wyszukiwanie po tytułach otworzysz skrótem Cmd+K lub Ctrl+K.

## Dokumentacje

W katalogu `data` są zapisane spisy [PostgreSQL 19](https://www.postgresql.org/docs/19/), [Pythona 3](https://docs.python.org/3/contents.html), [Apache HTTP Server 2.4](https://httpd.apache.org/docs/2.4/en/sitemap.html) oraz [PHP](https://www.php.net/manual/en/index.php). Głębsze indeksy funkcji PHP uzupełniają ścieżkę podczas czytania. Dla PostgreSQL przedmowa znajduje się na końcu listy, a wprowadzenie do rozdziału jest pobierane z pierwszym tematem. Oryginalny skrypt `get_postgres_docs.py` pozostaje w katalogu jako przykład.

**Dodaj dokumentację** przyjmuje publiczny adres HTTPS z linkami w HTML. Adapter ogólny szuka spisu treści, nawigacji bocznej lub listy linków i ogranicza się do tej samej domeny. W zagnieżdżonych spisach odnośniki do sekcji na jednej stronie prowadzą do osobnych tematów. Strony generowane wyłącznie w JavaScript, PDF, strony wymagające logowania i nietypowe struktury mogą wymagać osobnego adaptera. Spisy zawierające tylko linki do kolejnych spisów wymagają dodatkowej logiki. Do obsługi nowego serwisu dodaj wpisy w `presets` i `adapters` w `desktop/adapters.js`, z funkcją `index` oraz selektorem treści `body`. Następnie zapisz indeks, dołącz go do `originals` w `src/main.jsx` i dodaj ikonę. Ikony technologii pochodzą z [Devicon](https://devicon.dev/), licencja w `public/icons/LICENSE`.

Menu **… → Odśwież spis treści** pobiera aktualny indeks i rozpoczyna nową wersję pamięci podręcznej. Dla PostgreSQL i PHP wymaga wielu żądań. Postępy i zakładki są przypisane do URL-i. Dane sesji Codex, pamięć podręczna tekstu i kart oraz dane czytnika są lokalne w katalogu danych aplikacji Electron. Na macOS jest to zwykle `~/Library/Application Support/Docpath`. Usunięcie dokumentacji z listy albo wylogowanie pozostawia zapisane materiały na urządzeniu.

## Testy

- `npm test` sprawdza parsery, podział tekstu, pamięć podręczną, walidację kart, start i anulowanie logowania oraz obsługę symulowanej odpowiedzi modelu.
- `npm run smoke` otwiera aplikację z tymczasowym profilem i sprawdza czytanie, import, podtematy, zakładki, cel oraz zapis po restarcie. Wymaga sieci. Nie loguje się na konto.
- `npm run check:docs -- python` pobiera aktualny indeks i pierwszą stronę. Zamiast `python` można wybrać `postgresql`, `apache` lub `php`. Argument `--save` zapisuje indeks w `data` przed kolejnym buildem. Bez nazwy źródła skrypt przechodzi przez wszystkie cztery serwisy.

## Zagnieżdżona ścieżka nauki

Rozdziały można rozwijać także wewnątrz innych rozdziałów. Temat z własną treścią i podtematami ma przycisk książki, który otwiera jego tekst. Procent tematu rośnie po zaliczeniu kart. Procent rozdziału jest średnią postępu jego tematów, razem z tematami w podrozdziałach.

Ikona oka zapisuje ukrycie elementu na tym urządzeniu. Ukrycie rozdziału obejmuje wszystkie jego podrozdziały i tematy. **Tylko widoczne** pomija ukryte elementy w spisie i w obliczaniu postępu. W widoku **Wszystkie** można przywrócić element ikoną przekreślonego oka. Kontynuowanie nauki pomija ukryte tematy w obu widokach.

[Python 3.15 Library Reference](https://docs.python.org/3.15/library/) ma własny spis, postępy, zakładki i ustawienia widoczności. Rozwinięty spis modułów i sekcji pochodzi z pełnego spisu treści tej samej wersji Pythona.
