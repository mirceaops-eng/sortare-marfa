# Sortare marfă ProSport

Aplicație pentru telefon: încarci documentul furnizorului și vezi pe poze sau în camera live unde sunt toate cutiile unui articol.

Deschide: https://mirceaops-eng.github.io/sortare-marfa/

Documentele și pozele rămân doar în telefon; nimic nu se trimite pe server.

## Offline

După prima deschidere cu internet, aplicația merge și fără semnal (pozele, codurile de bare și raportul). Citirea textului (OCR) are nevoie de internet prima dată când o folosești.

## Teste

```
npm test
```

Testele verifică logica de bază (coloane, coduri, raport) direct din `index.html`.
