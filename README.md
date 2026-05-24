# Сметководство — Desktop апликација

Локална десктоп апликација за сметководство со автоматска екстракција на податоци од PDF фактури. **100% локална** — нема надворешен API, нема cloud, нема API клучеви.

## Функционалности

- **Дашборд** — преглед по месец, платени/неплатени, топ 5 добавувачи, графикони
- **Внес на фактура** — drag & drop PDF, автоматска OCR/regex екстракција, рачно корегирање
- **Список на фактури** — пребарување, филтрирање, статус (Платена / Неплатена / Доспеана)
- **Добавувачи** — CRUD управување
- **Извештаи** — месечни/годишни, експорт во CSV и Excel
- **Поставки** — стандардна валута и ДДВ, backup/restore на база

## Tech stack

- **Electron 32** + **React 18** + **Vite**
- **better-sqlite3** — локална SQLite база
- **pdf-parse** + **tesseract.js** — PDF/OCR екстракција (mkd+eng)
- **Локален regex екстрактор** за полиња од македонски фактури (ЕДБ, износи, датуми, ДДВ %)
- **TailwindCSS** — стилизирање
- **Recharts** — графикони
- **ExcelJS** — Excel експорт

## Инсталација

```powershell
cd C:\smetkovodstvo-app
npm install
```

> **Напомена за `better-sqlite3`**: бара native компајлирање. Ако `npm install` падне,
> инсталирај Visual Studio Build Tools (C++ workload) и Python 3.x, потоа повтори.

## Стартување во development mode

```powershell
npm run electron:dev
```

Тоа го стартува Vite dev серверот на `http://localhost:5173` и Electron прозорецот заедно.

## Build на финална .exe

```powershell
npm run electron:build
```

Излезот е во `dist-electron/` (NSIS installer за Windows).

## Прв пат старт

1. Стартувај ја апликацијата.
2. Оди во **Поставки** → постави стандардна валута и ДДВ стапка (18% за МК) → Зачувај.
3. Оди во **Фактури** → влечи PDF фактура во полето за upload.
4. Прегледај ги извлечените полиња (regex може да пропушти нешто) и корегирај пред Зачувај.

## Како функционира локалната екстракција

[src/services/invoiceExtractor.cjs](src/services/invoiceExtractor.cjs) ги бара следните полиња со regex шаблони:

| Поле | Шаблони |
|------|---------|
| Број на фактура | „Фактура бр.", „Faktura br.", „Invoice No." |
| ЕДБ добавувач | 13-цифрена низа, опционално со `MK` префикс |
| Име на добавувач | Хеуристика: ред над ЕДБ што содржи ДОО / ДООЕЛ / АД / LLC |
| Датум на издавање | „Датум на издавање", „Date of issue", или прв датум во документот |
| Датум на доспевање | „Датум на доспевање", „Рок за плаќање", „Due date" |
| Основа | „Основа", „Данoчна основа", „Net amount", „Subtotal" |
| ДДВ износ | „ДДВ 18%", „VAT amount" |
| ДДВ стапка | "ДДВ 18%", или fallback на 18/5/10 ако се појавуваат во текстот |
| Вкупен износ | „Вкупно за плаќање", „Total amount", „Grand total" |
| Валута | MKD / ден / EUR / € / USD / $ — default MKD |

**Парсирање на бројки:** поддржува EU стил `1.234,56` (точка = thousands, запирка = decimal) и US стил `1,234.56`. Резултат секогаш на 2 децимали.

**Датуми:** нормализирани во ISO `YYYY-MM-DD` без оглед на влезниот формат (`dd.mm.yyyy`, `dd/mm/yy`, итн.).

> **Совет:** регексите се прилагодени за стандардни македонски фактури. Ако имаш специфичен формат што не се препознава добро, отвори [invoiceExtractor.cjs](src/services/invoiceExtractor.cjs) и додај патерн.

## Каде се зачувуваат податоците

- **База:** `%APPDATA%\smetkovodstvo-app\smetkovodstvo.db`
- **PDF фајлови:** `%APPDATA%\smetkovodstvo-app\invoices\`
- **Поставки:** `%APPDATA%\smetkovodstvo-app\settings.json`
- **Backup-и:** `%APPDATA%\smetkovodstvo-app\backups\`

## Структура

```
smetkovodstvo-app/
├── electron/
│   ├── main.js                  # Electron main process + IPC
│   └── preload.js               # window.api bridge
├── src/
│   ├── components/              # Layout, Modal, StatusBadge
│   ├── pages/                   # Dashboard, Invoices, Suppliers, Reports, Settings
│   ├── services/
│   │   ├── database.cjs         # better-sqlite3
│   │   ├── pdfExtractor.cjs     # pdf-parse + tesseract
│   │   └── invoiceExtractor.cjs # Локален regex екстрактор
│   ├── utils/format.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── database/
│   └── schema.sql
├── package.json
├── vite.config.js
├── tailwind.config.js
└── index.html
```

## Совети за македонски фактури

- ЕДБ е 13-цифрен — апликацијата го третира како текст за да задржи водечки нули.
- ДДВ стапки: **18%** (стандардна), **5%** (намалена), **10%** (одредени услуги).
- Скенирани PDF: OCR пристапот користи `mkd+eng` за најдобри резултати со кирилица.

## Безбедност

- Целосно офлајн — нема испраќање податоци надвор од машината.
- Renderer-от нема Node.js пристап — комуницира преку `contextBridge` IPC канали.
- База е WAL mode за подобри перформанси и concurrent reads.

## Troubleshooting

| Проблем | Решение |
|---------|---------|
| `better-sqlite3` build грешка | Инсталирај VS Build Tools (C++ workload) + Python 3 |
| OCR не работи добро | За добра OCR прецизност користи PDF со резолуција ≥ 300dpi |
| Полиња не се извлекуваат | Прошири patterns во [invoiceExtractor.cjs](src/services/invoiceExtractor.cjs) или внеси рачно |
| Празен dashboard | Внеси најмалку 1 фактура за да се појават податоци |
