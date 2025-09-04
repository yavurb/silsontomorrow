module.exports = {
  // Target group ID (will be obtained after scanning QR and finding the group)
  targetGroupId: '', // Replace with actual group ID

  // Message to send
  message: 'Silson en x 🗣️',

  // Cron schedule (default: every day at 9 AM)
  // Format: second minute hour day month weekday
  // Examples:
  // '0 0 9 * * *' - Every day at 9:00 AM
  // '0 30 14 * * 1-5' - Every weekday at 2:30 PM
  // '0 0 12 1 * *' - First day of every month at 12:00 PM
  schedule: '0 */1 * * * *',

  // Enable/disable scheduling
  enableScheduling: true
};
