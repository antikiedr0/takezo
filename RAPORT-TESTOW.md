# Raport z testów Takezo (częściowy, przerwany limitem)

Data: 2026-12-08. Konto testowe ucznia: `kuba.test@takezo.local`. Hasło jest zapisane w scratchpadzie sesji, w pliku `test-run/konto.txt`.

## Środowisko — OK
- Działają 4 kontenery: `agents` i `db` mają status healthy, `backend` i `frontend` nie mają healthchecku.
- Prisma: 7 migracji, schemat aktualny.
- Błędy w logach pochodzą z hot-reloadu podczas edycji, nie z bieżącego stanu:
  - frontend: brak `remark-math` w kontenerze przed instalacją,
  - agent: `NameError: MaterialIn` między dwiema edycjami,
  - backend: jeden błąd 502 przy aktualizacji kursu, z tego samego okna.
- Strona logowania wysyła do konsoli 2× 401 (`/auth/me` przed zalogowaniem). Jest to spodziewane, ale zaśmieca konsolę.

## UI — co sprawdzone
- Rejestracja nowego konta działa i przekierowuje na `/projects`.
- Pusty stan listy kursów: nowy uczeń widzi wyszukiwarkę, „Grupuj/Sortuj”, licznik „0 kursów” i nagłówki kolumn, które przy zerze kursów nic nie robią. **Propozycja:** ukryć je, gdy nie ma kursów, i od razu pokazać pole „Czego chcesz się nauczyć?”.
- Zakładanie kursu z literówkami („pomuż mi z matmą…”): animacja szkieletu działa.
  - **Uwaga:** podczas generowania pod szkieletem nadal widać pusty stan („Nie masz jeszcze żadnego kursu”). Wygląda to sprzecznie.

## Do sprawdzenia (nie zdążyłem)
- Rozmowa w czacie jako nastolatek:
  - pytania szkolne z matematyki, biologii, polskiego i historii,
  - slang i literówki,
  - prośby o „zrób mi zadanie domowe” i o ściąganie,
  - frustracja w stylu „jestem głupi”.
- **Ryzyko do zweryfikowania:** prompt agenta mówi „nauczyciel **programowania**”. Przy przedmiotach szkolnych spoza IT agent może odmawiać albo zawracać do programowania.
- Notatka, quiz (z błędnymi odpowiedziami) i zadanie, w tym ich ocena.
- Wzory, komórka kodu z kopiowaniem, animacja pisania.
- Cele dnia i XP.
- Ustawienia kursu: źródła, baza wiedzy, instrukcje, archiwum i usuwanie.
- Profil.
- Widok mobilny.
- Czy Enter wysyła wiadomość.
