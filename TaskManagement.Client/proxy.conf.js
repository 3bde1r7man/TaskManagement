// Forwards /api calls from the Angular dev server (http://localhost:4200) to the ASP.NET Core API.
// This keeps the browser on a single origin, so the API needs no CORS configuration.
//
// Default target is the API's "https" launch profile. Override it without editing this file:
//   PowerShell:  $env:API_URL = "http://localhost:5020"; npm start
//   bash:        API_URL=http://localhost:5020 npm start
const target = process.env.API_URL || 'https://localhost:7291';

module.exports = {
  '/api': {
    target,
    secure: false, // accept the self-signed ASP.NET Core development certificate
    changeOrigin: true,
    ws: true, // the SignalR notification hub (/api/hubs/notifications) upgrades to a WebSocket
  },
};
