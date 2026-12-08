<div align="center">

# Cycle Monitor

**Client-side recurring task tracker. Set how often each task repeats and monitor how much time is left before it is due again.**

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](#changelog)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b.svg)](LICENSE)
[![Live Site](https://img.shields.io/badge/Live%20Site-Visit-10b981.svg)](https://devilquest.github.io/CycleMonitor/)

**[Open Cycle Monitor](https://devilquest.github.io/CycleMonitor/)**

</div>

---

## Table of Contents

### General Information
- [About the Project](#about-the-project)
- [Key Features](#key-features)
- [How it Works](#how-it-works)
- [Motivation](#motivation)

### Technical Deep Dive
- [Getting Started](#getting-started)
- [Architecture & Technologies](#architecture-and-technologies)
- [Usage & Examples](#usage-and-examples)
- [Credits & Contact](#credits-and-contact)
- [Changelog](#changelog)
- [License](#license)

---

## About the Project

Cycle Monitor is a client-side web application for tracking recurring tasks whose next due date depends on when they were last completed. Each task stores its own repeat interval in hours, days, weeks, months, or years, and the dashboard displays a live countdown alongside the exact due timestamp and alert status.

Typical tracked cycles include vehicle oil changes, filter replacements, periodic inspections, or data backups. The application runs in the browser using HTML, CSS, and vanilla JavaScript, persisting state in `localStorage` without a backend or external runtime dependencies.

---

## Key Features
- **Zero-Server Local Storage**: Stores tasks, categories, active category filter, alert thresholds, calendar week start, and theme in browser `localStorage` under prefixed `cycle_monitor:*` keys, with no external databases, tracking, or backend requests.
- **Per-Task Repeat Intervals**: Configures each task with a whole-number interval from `1` to `999` in `hours`, `days`, `weeks`, `months`, or `years`, plus quick-select presets (`12h`, `1w`, `30d`, `3m`, `6m`, `1y`).
- **Calendar-Aware Scheduling**: Computes exact elapsed durations for hours, days, and weeks, and calendar-aligned dates with end-of-month clamping for months and years.
- **Live Countdown and Status Board**: Updates remaining time, due date (`YYYY-MM-DD HH:mm`), progress bars, per-task status (`safe`, `warning`, `critical`, `overdue`), and header summary counters every second. Overdue tasks continue counting elapsed time past the due date.
- **Proportional Alert Thresholds**: Evaluates warning and critical alerts as percentages of each interval (default: `25%` warning, `10%` critical), with optional per-task overrides.
- **Completion Logging and Backdating**: Logs completion at the current timestamp or at a past date and time through a custom date-time picker supporting day, month, and year views and configurable week start (Sunday or Monday).
- **Categories, Filtering, and Sorting**: Organizes tasks with reusable categories managed from an inline combobox picker (filter, create, and delete unused categories), persists the active category filter, and sorts tasks ascending or descending by due date, name, or category.
- **Task Editing**: Modifies name, category, detail, repeat interval, last done date, and custom alert thresholds for any existing task.
- **JSON Backup and Restore**: Exports the complete application state to a dated JSON file (`cycle_monitor_backup_YYYY-MM-DD.json`) and validates imported files before replacing stored data.
- **Theme Switching**: Toggles between dark and light themes from the footer, using the View Transition API when supported by the browser.
- **Full Data Reset**: Clears stored tasks, categories, filters, and threshold settings through a confirmation modal requiring typed `DELETE` confirmation while preserving the selected theme.

---

## How it Works

### Task Workflow
1. **Register a task**: Enter a task name and repeat interval in the top form, optionally set a category, detail note, and past completion date, then submit with `ADD_TASK`.
2. **Log task completion**: Click `DONE` on a task row to restart its countdown from the current time, or open the adjacent dropdown and select `DONE AT DATE` to backdate the completion.
3. **Filter and sort the list**: Select a category from the `CATEGORY` menu to narrow the list, and choose `DUE DATE`, `NAME`, or `CATEGORY` with the ascending/descending toggle to order rows.
4. **Edit or delete a task**: Click `EDIT` to update fields or enable custom alert thresholds for that task, or click `DELETE` and confirm to remove it.
5. **Configure global settings**: Click the gear icon in the footer to adjust global warning and critical percentages, switch the calendar week start between `SUNDAY` and `MONDAY`, export or import JSON backups, or clear all stored data.

### Due Date and Alert Calculation
- **Fixed-duration units (`hours`, `days`, `weeks`)**: Added as exact multiples of 60 minutes or 24 hours from the last completion timestamp.
- **Calendar units (`months`, `years`)**: Added by calendar month, keeping the same day and time. When the target month has fewer days, the date clamps to the last day of that month (for example, August 31 plus 6 months resolves to February 28, or February 29 in a leap year).
- **Alert thresholds**: Expressed as the remaining percentage of the interval. With the defaults (`25%` warning, `10%` critical), a 30-day task enters `warning` with 7.5 days left, `critical` with 3 days left, and `overdue` once the due timestamp passes.

---

## Motivation

Many recurring tasks (maintenance intervals, periodic renewals, or scheduled backups) do not occur on fixed calendar dates; each cycle resets relative to the last completion time. Standard calendars and to-do lists model fixed dates rather than rolling intervals.

Two constraints shaped the design:
- **Zero-infrastructure persistence**: Storing state in `localStorage` with JSON export/import keeps data on the local device without server hosting or registration.
- **Proportional thresholds**: Expressing warning and critical thresholds as percentages rather than fixed day counts allows a single alert model to work consistently for tasks repeating every few hours and tasks repeating every year.

---

## Technical Deep Dive

## Getting Started

### Prerequisites
- **Web Browser**: Any modern browser supporting native ES Modules, CSS Grid, and `localStorage` (Chrome, Firefox, Safari, or Edge).
- **Local HTTP Server**: Required to load native ES Modules in the browser (Python 3, Node.js, or an editor server extension such as Live Server).

### Installation
1. **Clone the repository**:
   ```bash
   git clone https://github.com/Devilquest/CycleMonitor.git
   ```
2. **Navigate to the directory**:
   ```bash
   cd CycleMonitor
   ```
3. **Start a local static server**:
   ```bash
   python -m http.server 8080
   ```
   Or using Node.js:
   ```bash
   npx serve .
   ```
4. **Open the application**: Navigate to `http://localhost:8080` in a web browser.

> [!NOTE]
> Opening `index.html` over the `file://` protocol is blocked by browser CORS restrictions for native ES Modules. Always serve the directory over a local HTTP server.

---

## Architecture & Technologies <a id="architecture-and-technologies"></a>

Cycle Monitor uses modular CSS stylesheets and native JavaScript ES Modules loaded through a single entry point (`<script type="module" src="js/app.js">`), with no build step or third-party JavaScript runtime dependencies. CSS custom properties drive both dark and light themes, and an inline SVG sprite provides reusable interface icons.

### Tech Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Markup** | HTML5 | Semantic layout, forms, SVG icon sprite, and modal structures |
| **Styling** | CSS3 | Modular stylesheets, custom properties, Grid/Flexbox layouts, dark/light themes, and View Transitions |
| **Application Logic** | JavaScript (ES Modules) | Acyclic modular state management, dirty-checked 1-second ticker, custom controls, and validation |
| **Persistence** | Web Storage API (`localStorage`) | Local client-side storage under prefixed `cycle_monitor:*` keys |
| **Typography** | Google Fonts (`Orbitron`, `Share Tech Mono`) | Display headers and monospaced numeric readouts |

### Project Structure

```text
.
├── css/
│   ├── animations.css      Keyframes for popovers, modals, alerts, and completion glow
│   ├── base.css            Reset, base body/screen-alert styles, utilities, and error banners
│   ├── buttons.css         Cyber button variants and unified task-row action buttons
│   ├── datepicker.css      Custom date-time picker trigger, panel, grids, and time controls
│   ├── dropdown.css        Custom dropdown and category combobox styles
│   ├── layout.css          Header, stats panel, registration console, footer, and theme switch
│   ├── modals.css          Base modal, confirmation dialogs, settings panel, and edit modal
│   ├── responsive.css      Tablet/mobile breakpoints and reduced-motion rules
│   ├── tasks.css           Task board, rows, status lights, progress bars, and empty state
│   └── tokens.css          Design tokens, light theme overrides, and View Transition rules
├── img/
│   └── favicon.ico         Application icon
├── js/
│   ├── app.js              Entry point wiring modules, sort/filter controls, and visibility-aware ticker
│   ├── backup.js           Blob JSON backup export and validated backup import
│   ├── combobox.js         Category combobox component with inline creation and deletion
│   ├── config.js           Default thresholds, theme defaults, debug flag, and localStorage keys
│   ├── datepicker-panel.js Shared floating date-time picker dialog and navigation state
│   ├── datepicker-utils.js Pure date parsing, comparison, and clamping helpers for the picker
│   ├── datepicker-views.js Pure DOM cell builders for day, month, and year calendar views
│   ├── datepicker.js       DateTimePicker field trigger and row-action popover launcher
│   ├── debug.js            Optional debug controls gated by APP_CONFIG.DEBUG_MODE
│   ├── dropdown.js         Floating PopupList base class and custom Dropdown select component
│   ├── forms.js            Shared form validation, error banners, numeric controls, and add form
│   ├── modals.js           Delete confirmation modal and edit task modal controllers
│   ├── preferences.js      Persisted global alert thresholds and calendar week-start settings
│   ├── schedule.js         Pure interval date-math, WeakMap schedule cache, and task status helpers
│   ├── settings.js         Settings modal and clear-all-data confirmation dialog controllers
│   ├── store.js            In-memory and localStorage state for tasks, categories, sort, and filter
│   ├── task-list.js        Task row rendering, delegated row actions, and dirty-checked ticker
│   ├── theme.js            Theme persistence, footer toggle switch, and View Transition reveal
│   ├── utils.js            HTML escaping, date/clock formatting, digit-only input enforcement, and focus trapping
│   └── validation.js       Input sanitization, length limits, and task/category/settings validation
└── index.html              Application entry point, inline SVG sprite, and modal markup
```

### Task Data Model

```json
{
  "id": "generated-unique-id",
  "name": "Oil change",
  "category": "Car",
  "detail": "Local garage",
  "interval": { "value": 6, "unit": "months" },
  "lastDoneAt": "2026-05-12T09:30:00.000Z",
  "thresholds": null
}
```

- `interval.value`: Integer from `1` to `999`.
- `interval.unit`: One of `hours`, `days`, `weeks`, `months`, or `years`.
- `thresholds`: `null` to inherit global thresholds, or `{ "warningPct": 25, "criticalPct": 10 }` (whole numbers from `1` to `99`, with `criticalPct < warningPct`).

---

## Usage & Examples <a id="usage-and-examples"></a>

### Backup File Structure

Exporting from `System Settings > DATA MANAGEMENT > EXPORT DATA` downloads a JSON file with the following schema:

```json
{
  "app": "cycle-monitor",
  "settings": { "warningPct": 25, "criticalPct": 10 },
  "weekStart": "monday",
  "theme": "dark",
  "categories": ["Car", "Home"],
  "tasks": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Oil change",
      "category": "Car",
      "detail": "Local garage",
      "interval": { "value": 6, "unit": "months" },
      "lastDoneAt": "2026-05-12T09:30:00.000Z",
      "thresholds": null
    }
  ]
}
```

Importing via `IMPORT DATA` verifies the `app` identifier (`cycle-monitor`), validates each field, clamps dates to the range from `1900-01-01` to the current timestamp, deduplicates task IDs and case-insensitive category names, and replaces the stored state.

---

## Credits & Contact <a id="credits-and-contact"></a>

### Authors
- **Devilquest** - *Lead Developer* - [@devilquest](https://github.com/Devilquest)

---

## Changelog

### [1.0.0]
- **Added**: Initial release.
  - **Recurring task scheduling**: Per-task repeat intervals in hours, days, weeks, months, and years with quick-select presets and calendar-aware month/year clamping.
  - **Live status monitoring**: One-second countdown updates, due timestamps, progress bars, status indicators (`safe`, `warning`, `critical`, `overdue`), and header summary counters.
  - **Proportional alert thresholds**: Configurable global warning and critical percentages with optional per-task overrides.
  - **Custom date-time picker**: Calendar and time selector with day, month, and year views, completion backdating, and configurable week start (Sunday or Monday).
  - **Categories, filtering, and sorting**: Reusable category combobox with inline creation and deletion of unused categories, persistent category filter, and ascending/descending sorting by due date, name, or category.
  - **Data portability and reset**: Validated JSON export/import and full data reset with typed confirmation.
  - **Theme switching**: Dark and light themes with View Transition API support.
  - **Local-only storage**: Browser `localStorage` persistence under prefixed `cycle_monitor:*` keys.

---

## License
This project is licensed under the [MIT License](LICENSE).

Copyright &copy; 2026 Devilquest.

---

## Donations
**Donations are always greatly appreciated. Thank you for your support!**

<div align="center">
<a href="https://www.buymeacoffee.com/devilquest" target="_blank"><img src="https://i.imgur.com/RHHFQWs.png" alt="Buy Me A Dinosaur"></a>
</div>
