# Bookmark Organizer

A Chrome extension for organizing and browsing bookmarks with multiple views, search, and random discovery.

## Features

- **Multiple view modes**: Category (folder), Year, Month, Recently Opened, Newly Added
- **Dual display**: Card grid and compact list with toggle
- **Graph view**: Visual clusters by folder, domain, and inferred topic
- **Search**: Real-time debounced filtering by title and URL
- **Random**: Opens a random bookmark in a new tab with toast notification
- **Edit**: Rename, delete, and move bookmarks via folder picker
- **Theme**: Automatically follows system dark/light mode
- **History integration**: Shows visit counts and recently accessed bookmarks

## Install (Development)

1. Build the extension:
   ```bash
   npm install
   npm run build
   ```

2. Open Chrome and navigate to `chrome://extensions/`

3. Enable "Developer mode" (top right toggle)

4. Click "Load unpacked" and select the `dist/` folder

5. Click the extension icon in the toolbar to open the organizer page

## Automated Builds

Every push runs the `Build Chrome Extension` GitHub Actions workflow. The
workflow installs dependencies with `npm ci`, builds the extension with
`npm run build`, packages the generated `dist/` contents as
`bookmark-organizer-extension-<commit>.zip`, uploads it as a workflow artifact,
and publishes the same zip file as a GitHub Release asset.

## Project Structure

```
bookmark-organizer/
├── public/
│   ├── manifest.json        # Chrome Manifest V3
│   ├── background.js        # Service worker
│   └── icons/               # Extension icons
├── src/
│   ├── App.svelte           # Main app component
│   ├── main.js              # Entry point
│   ├── theme.css            # Shared layout, type and system colors
│   ├── components/
│   │   ├── Toolbar.svelte       # Search, sort tabs, random, view toggle
│   │   ├── BookmarkGrid.svelte  # Card grid container
│   │   ├── BookmarkItem.svelte  # Shared card and list row
│   │   ├── BookmarkList.svelte  # List container
│   │   ├── BookmarkGraph.svelte # Interactive relationship graph
│   │   ├── Dialog.svelte       # Modal focus and dismissal
│   │   ├── Icon.svelte         # Interface icons
│   │   ├── FolderPicker.svelte  # Move-to-folder dialog
│   │   ├── GroupHeader.svelte   # Section headers
│   │   └── Toast.svelte        # Toast notifications
│   ├── stores/
│   │   ├── bookmarks.js     # Bookmark data + derived views
│   │   └── settings.js      # UI state (view mode, sort, search)
│   └── lib/
│       ├── chrome-api.js    # Chrome API wrappers (Promise-based)
│       ├── favicon.js       # Favicon URL helper + letter avatar
│       ├── graph.js         # Graph relationships
│       ├── labels.js        # Full names for truncated labels
│       └── motion.js        # Reduced-motion aware transitions
├── index.html
├── vite.config.js
└── svelte.config.js
```

## Tech Stack

- **Svelte 4** — compiled, minimal runtime
- **Vite 5** — fast build tooling
- **Cytoscape.js** — interactive bookmark relationship graph
- **Chrome Manifest V3** — service worker, bookmarks + history + storage APIs
