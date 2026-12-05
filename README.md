# SoftChord Music MVP

A React + Vite music discovery and local audio player starter.

## Features
- Search songs in the iTunes Search API and play available short previews.
- Add local audio files from your device and play them in the browser.
- Save favourites in localStorage.
- Create playlists and add tracks to them (localStorage).
- Responsive dark-purple SoftChord interface.

## Run locally
```bash
npm install
npm run dev
```
Open the URL printed by Vite (usually http://localhost:5173).

## Notes
- Online tracks use preview URLs returned by the iTunes Search API; these are previews, not full-song streaming.
- Local audio files are read by the browser and are not uploaded to a server.
- Playlists and favourites are stored in this browser only.
- Login and Signup are interface placeholders. No authentication backend is connected.
- Internet access is required for the online catalog and remote artwork.
