# WhatsApp Silksong Countdown Bot

A WhatsApp bot that sends scheduled countdown messages to groups, dynamically fetching the Silksong release countdown from https://silksongcountdown.pages.dev/

## Features

- **Interactive Setup**: Choose groups and schedule times through CLI prompts
- **Dynamic Countdown**: Automatically fetches real-time countdown from Silksong countdown website
- **Natural Language Scheduling**: Enter schedules like "every 5 minutes" or "daily at 9 AM"
- **Spanish Time Format**: Countdown displayed as "X días, Y horas y Z minutos"
- **Automatic Updates**: Each message shows the current countdown time

## Setup

1. Install dependencies:
```bash
npm install
```

2. Run the bot:
```bash
npm start
```

3. **Interactive Setup Process**:
   - Scan the QR code with your WhatsApp mobile app
   - Select a group from the numbered list
   - Enter your preferred schedule in natural language

## Configuration

The bot will automatically update `config.js` based on your selections, but you can also edit it manually:

- `targetGroupId`: The WhatsApp group ID (automatically set during setup)
- `message`: The message template with 'x' placeholder (e.g., `'Silson en x 🗣️'`)
- `schedule`: Cron expression for scheduling
- `enableScheduling`: Enable/disable automatic scheduling

## Natural Language Scheduling Examples

- `"every 5 minutes"` → `0 */5 * * * *`
- `"daily at 9 AM"` → `0 0 9 * * *`
- `"every monday at 2:30 PM"` → `0 30 14 * * 1`
- `"every hour"` → `0 0 * * * *`
- `"at 3 PM every day"` → `0 0 15 * * *`
- `"every 30 seconds"` → `*/30 * * * * *`
- `"twice a day"` → `0 0 9,18 * * *`

## Message Examples

The bot will automatically replace 'x' with the current countdown:

- `"Silson en 12 horas y 42 minutos 🗣️"`
- `"Silson en 5 días, 8 horas y 30 minutos 🗣️"`
- `"Silson en 45 minutos 🗣️"`
- `"Silson en 0 horas (¡Juego Lanzado!) 🗣️"` (when released)

## Technical Details

- Fetches countdown from the JavaScript file at the countdown website
- Calculates time difference in real-time for each message
- Handles website downtime with fallback responses
- Uses Spanish time formatting (días, horas, minutos)

## Important Notes

- Keep the bot running for scheduled messages to work
- WhatsApp may block accounts that send too many automated messages
- The bot uses your personal WhatsApp account, not a business API
- Countdown data is fetched fresh for each message sent