# WESTETHICS | Personal Training

A responsive, browser-based training and nutrition companion with a premium black, white and muted-gold WESTETHICS visual identity.

## Features
- Five sections: Today, Training, Nutrition, Progress and 12 Weeks.
- Daily habit checklist.
- Training split and conditioning guidance.
- Per-exercise workout logging with weight, reps and reps-in-reserve (RIR) recorded for every set.
- Exercise history and adaptive next-session load/repetition recommendations using double progression.
- Custom exercise support and add/remove set controls.
- Daily calorie and macro intake logging.
- Weekly weight and waist check-ins.
- Browser local storage for checklists, nutrition entries, progress history and workout logs.
- JSON data export and validated restore so users can back up or move their records.
- Input validation for weigh-ins, workout sessions and nutrition logs.
- Keyboard-accessible section navigation, visible focus states and reduced-motion support.
- Responsive layout for mobile and desktop.

## Run locally
No build step is required. Open `index.html` in a modern browser, or serve the folder with any static web server.

## Deploy with GitHub Pages
1. Open repository **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select **main** and **/(root)**, then save.
4. Wait for GitHub Pages to publish the site.

## Data and privacy
Entries are stored in browser local storage on the device and browser being used. Data is not synchronised between devices or accounts. Download a JSON backup from the Progress section before clearing browser data or changing devices. Restore only a WESTETHICS backup file you trust. Avoid shared/public devices for personal tracking.

## Current technical scope

This is a static, client-side app with no account system, cloud database, server-side backup, or cross-device sync. GitHub Pages serves the app files; it does not store personal training records. Browser storage and file export/restore are therefore the current data layer.

## Programme note
Training and nutrition values are starting guidance, not medical prescriptions. Review progress, performance and recovery regularly and adjust responsibly.