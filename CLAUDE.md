# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a browser extension project built with WXT (Web Extension Toolkit) and TypeScript. The extension appears to be designed for text-to-speech functionality on README files, using the Mozilla Readability library to extract content.

## Commands

### Development
- `pnpm dev` - Start development server for Chrome/Chromium
- `pnpm dev:firefox` - Start development server for Firefox
- `pnpm compile` - Type check without emitting files
- `pnpm postinstall` - Prepare WXT environment (runs automatically after install)

### Building
- `pnpm build` - Build extension for Chrome/Chromium
- `pnpm build:firefox` - Build extension for Firefox
- `pnpm zip` - Create distributable ZIP for Chrome/Chromium
- `pnpm zip:firefox` - Create distributable ZIP for Firefox

## Architecture

### WXT Framework Structure
This project uses WXT, which organizes browser extensions using an entry point system:

- **entrypoints/** - Contains extension entry points:
  - `background.ts` - Service worker/background script
  - `content.ts` - Content script (currently targeting google.com)
  - `popup/` - Extension popup UI with HTML, TypeScript, and CSS

- **components/** - Shared TypeScript components (e.g., `counter.ts`)
- **assets/** - Static assets like images and icons
- **public/** - Public assets including extension icons

### Configuration
- **wxt.config.ts** - WXT configuration (currently using defaults)
- **tsconfig.json** - Extends WXT's generated TypeScript configuration
- **.wxt/** - Auto-generated WXT files (gitignored)

### Key Dependencies
- `@mozilla/readability` - Content extraction library for readable text
- `wxt` - Web Extension Toolkit for cross-browser development
- TypeScript for type safety

### Build Output
- `.output/` - Contains built extension files (gitignored)
- `stats.html` and `stats-*.json` - Build analysis files (gitignored)

## Development Notes

- WXT automatically handles cross-browser compatibility
- The `.wxt/` directory contains generated TypeScript definitions and configuration
- Content scripts are currently configured to run on Google domains
- Extension uses manifest v3 architecture via WXT