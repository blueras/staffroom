# Platform adapters

Code that differs between the web app (now) and the Tauri desktop app (later) lives here,
behind small interfaces: storage, files, notifications and displays. Features import from
here and never call browser-only APIs directly.
