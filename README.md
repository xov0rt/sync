# sync

A modern, lightweight and customizable desktop music player for Windows.

sync is designed to provide a smooth music experience with a focus on performance, personalization and a clean user interface.

## Features

- Modern desktop interface built with React and Tauri 2.
- Customizable themes and visual appearance.
- Music library and playlist management.
- SoundCloud-focused music experience.
- Custom interface settings.
- Lightweight desktop architecture.
- More features planned for future releases.

## Technology

- Tauri 2
- Rust
- React
- TypeScript
- CSS
- Lucide React
- Vite

## Development Status

sync is currently in active development.

| Step | Description | Status |
|---|---|---|
| 1 | Initial project setup | Completed |
| 2 | Electron prototype | Completed |
| 3 | Tauri 2 setup and test application | Completed |
| 4 | Transfer existing interface to Tauri | In Progress |
| 5 | Windows executable and installer | Planned |

The original Electron files are preserved in `legacy-electron/`.

## Requirements

To run the project locally on Windows 10 or Windows 11, you need:

- Node.js LTS (version 20 or newer)
- Rust and Cargo
- Microsoft C++ Build Tools
- WebView2 Runtime

### Installation

Clone the repository:

```bash
git clone https://github.com/xov0rt/sync.git
```

Navigate into the project directory:

```bash
cd sync
```

Install dependencies:

```bash
npm install
```

Start the development environment:

```bash
npm run tauri dev
```

## Roadmap

Planned improvements and features include:

- Improved playback stability.
- Smooth crossfade transitions.
- Additional themes and customization options.
- SoundCloud
