Karta 1 z 5
ChatGPT
Korzyści z zapytań równoległych
PostgreSQL może tworzyć plany zapytań wykorzystujące wiele procesorów, aby przyspieszyć wykonanie zapytania. Mechanizm ten nazywa się wykonywaniem zapytań równoległych (ang. parallel query).

Wiele zapytań nie korzysta z równoległości ze względu na ograniczenia obecnej implementacji lub brak planu szybszego od planu szeregowego.

Wiele zapytań może jednak działać ponad dwa razy szybciej, a niektóre nawet cztery razy szybciej lub więcej. Największe korzyści zwykle osiągają zapytania przetwarzające dużą ilość danych, ale zwracające użytkownikowi niewiele wierszy.

Karta 2 z 5
ChatGPT
Zakres równoległego wykonania planu
Gdy optymalizator uzna wykonanie równoległe za najszybszą strategię dla danego zapytania, tworzy plan zawierający węzeł Gather lub Gather Merge.

Każdy taki węzeł ma dokładnie jeden plan potomny, który stanowi część wykonywaną równolegle. Jeśli węzeł znajduje się na szczycie drzewa planu, całe zapytanie wykonuje się równolegle. W przeciwnym razie równolegle wykonuje się tylko część planu poniżej tego węzła.

W przykładzie zapytanie odwołuje się do jednej tabeli, dlatego poza Gather plan zawiera tylko węzeł Parallel Seq Scan. Jest on potomkiem Gather, więc wykonuje się równolegle.


EXPLAIN SELECT * FROM pgbench_accounts WHERE filler LIKE '%x%';
                                     QUERY PLAN
-------------------------------------------------------------------------------------
 Gather  (cost=1000.00..217018.43 rows=1 width=97)
   Workers Planned: 2
   ->  Parallel Seq Scan on pgbench_accounts  (cost=0.00..216018.33 rows=1 width=97)
         Filter: (filler ~~ '%x%'::text)
(4 rows)

Karta 3 z 5
ChatGPT
Planowanie i limity procesów roboczych
Polecenie EXPLAIN pokazuje liczbę procesów roboczych wybraną przez planistę w pozycji Workers Planned. Gdy wykonanie zapytania dociera do węzła Gather, proces obsługujący sesję użytkownika zgłasza zapotrzebowanie na zaplanowaną liczbę procesów roboczych działających w tle.

Parametr max_parallel_workers_per_gather określa maksymalną liczbę procesów roboczych, którą planista może rozważyć dla jednego węzła. Łączną liczbę procesów roboczych działających jednocześnie ograniczają zarówno max_worker_processes, jak i max_parallel_workers.

Zapytanie równoległe może więc zostać wykonane z mniejszą liczbą procesów roboczych niż zaplanowano, a nawet bez nich. Może to obniżyć wydajność, ponieważ optymalny plan zależy niekiedy od liczby dostępnych procesów roboczych.

Jeśli takie sytuacje występują często, można zwiększyć max_worker_processes i max_parallel_workers, aby umożliwić jednoczesne działanie większej liczby procesów. Alternatywnie można zmniejszyć max_parallel_workers_per_gather, aby planista żądał mniejszej liczby procesów roboczych

Karta 4 z 5
ChatGPT
Podział pracy między lidera i procesy robocze
Każdy proces roboczy uruchomiony pomyślnie dla danego zapytania wykonuje równoległą część planu. Lider również wykonuje tę część, ale dodatkowo musi odczytać wszystkie krotki wygenerowane przez procesy robocze.

Gdy równoległa część planu generuje niewiele krotek, lider często działa podobnie do dodatkowego procesu roboczego i przyspiesza wykonanie zapytania.

Gdy krotek jest dużo, lider może poświęcać niemal cały czas na ich odczytywanie oraz dalsze przetwarzanie wymagane przez węzły powyżej Gather lub Gather Merge. Wówczas wykonuje bardzo niewielką część pracy przypadającej na równoległą część planu.

Karta 5 z 5
ChatGPT
Kolejność krotek w `Gather` i `Gather Merge`
Węzeł Gather Merge na szczycie równoległej części planu oznacza, że każdy proces wykonujący tę część generuje posortowane krotki. Lider scala wyniki z zachowaniem porządku sortowania.

Węzeł Gather odczytuje krotki z procesów roboczych w dowolnej dogodnej kolejności, przez co traci ewentualny wcześniejszy porządek sortowania.

