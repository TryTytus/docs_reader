export const starter = {
  'tutorial-install.html': [
    {
      title: 'Instalacja PostgreSQL',
      paragraphs: [
        'PostgreSQL może być już dostępny w systemie lub na serwerze organizacji. Zanim zainstalujesz własną kopię, sprawdź sposób dostępu w dokumentacji systemu albo u administratora.',
        'Możesz zainstalować PostgreSQL na własnym koncie bez uprawnień `root`. Rozdział 17 opisuje instalację ze źródeł i ustawienia środowiska.',
        'Jeśli serwer działa na innym komputerze, ustaw `PGHOST` na nazwę tego hosta. Przy niestandardowym porcie ustaw także `PGPORT`. Gdy klient nie może się połączyć, zacznij od sprawdzenia tych parametrów.',
      ],
      code: 'export PGHOST=db.example.org\nexport PGPORT=5432',
    },
  ],
  'tutorial-arch.html': [
    {
      title: 'Klient i serwer',
      paragraphs: [
        'W PostgreSQL aplikacja kliencka zleca operacje procesowi serwera `postgres`. Serwer zarządza plikami bazy, przyjmuje połączenia i wykonuje żądania klientów.',
        'Klientem może być terminal, aplikacja graficzna, serwer WWW albo narzędzie administracyjne. Klient i serwer mogą działać na różnych komputerach i komunikować się przez TCP/IP. Ścieżka dostępna na komputerze klienta może nie istnieć na serwerze.',
        'Główny proces serwera nasłuchuje kolejnych zgłoszeń. Każde połączenie obsługuje osobny proces, z którym klient komunikuje się bezpośrednio.',
      ],
      code: '',
    },
  ],
  'tutorial-createdb.html': [
    {
      title: 'Pierwsza baza danych',
      paragraphs: [
        'Jeden serwer PostgreSQL może obsługiwać wiele baz. Zwykle tworzy się osobną bazę dla projektu lub użytkownika. Jeśli administrator już ją przygotował, możesz od razu się połączyć.',
        'Uruchom `createdb` w powłoce systemowej. Brak komunikatu oznacza sukces. Bez argumentu program używa jako nazwy bazy nazwy użytkownika systemowego.',
        'Nazwa powinna zaczynać się od litery i mieścić w limicie 63 bajtów. W przykładach używamy nazwy `mydb`.',
      ],
      code: 'createdb mydb',
    },
    {
      title: 'Gdy createdb zwraca błąd',
      paragraphs: [
        'Komunikat `command not found` wskazuje na brak programu lub jego katalogu w `PATH`. Sprawdź instalację i spróbuj podać pełną ścieżkę do programu.',
        'Jeśli nie ma gniazda serwera, sprawdź, czy serwer działa i czy łączysz się z właściwym hostem. Błąd o nieistniejącej roli oznacza, że w PostgreSQL brakuje odpowiedniego konta. Odmowa utworzenia bazy wskazuje na brak uprawnienia `CREATEDB`.',
        'Program `dropdb` trwale usuwa wskazaną bazę wraz z danymi. Gdy pominiesz nazwę, domyślną nazwą będzie nazwa użytkownika.',
      ],
      code: '/usr/local/pgsql/bin/createdb mydb',
    },
  ],
  'tutorial-accessdb.html': [
    {
      title: 'Sesja w terminalu psql',
      paragraphs: [
        'Z bazą możesz pracować w terminalu `psql`, przez klienta graficznego, np. pgAdmin, lub przez sterownik w aplikacji. Polecenie `psql mydb` w powłoce otwiera sesję w bazie `mydb`. Gdy pominiesz nazwę, domyślnie użyta zostanie nazwa użytkownika.',
        'Znak zachęty `mydb=>` sygnalizuje gotowość do wprowadzania poleceń. Końcówka `=#` oznacza sesję superużytkownika. Polecenia SQL kończ średnikiem.',
        'Polecenia własne klienta zaczynają się od odwrotnego ukośnika. Użyj `\\h` po pomoc dotyczącą SQL, `\\?` po listę poleceń klienta i `\\q` do zakończenia sesji.',
      ],
      code: 'SELECT version();\nSELECT current_date;\nSELECT 2 + 2;\n\\q',
    },
  ],
}
