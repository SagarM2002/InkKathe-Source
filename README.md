# Take One 0.1.0

First development milestone: dashboard, project creation and import, local persistence, separate script editor for each scene, script reading view, story notes, backup and browser print layout.

## Run on Windows in VS Code
1. Extract the ZIP and open this folder in VS Code.
2. Install Node.js (20.19+ or 22.12+ recommended).
3. Run `npm install` then `npm run dev`. Open the URL shown.
4. For desktop, install Rust, Microsoft C++ Build Tools with Desktop development with C++, and Microsoft Edge WebView2 Runtime.
5. Run `npm run tauri -- dev`. Build with `npm run tauri -- build` (Windows NSIS installer configured).

## Important
This milestone uses browser localStorage, not SQLite yet. Keep project backups; preview/browser storage can differ from desktop storage. PDF uses browser printing (desktop webview print support and Kannada rendering are unverified). Use browser preview for printing if needed, select A4 and disable browser headers and footers. Kannada fonts are system fallbacks, not embedded assets yet. This is not a production-grade screenplay pagination engine. Collaboration, FDX, SQLite, rich text editing, and full desktop installer testing are future milestones. No paid API or account is needed.
