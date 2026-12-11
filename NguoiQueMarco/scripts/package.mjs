import { execSync } from 'node:child_process';
execSync('powershell -NoProfile -Command "Compress-Archive -Path dist/* -DestinationPath stick-fighter-combo-assistant.zip -Force"', { stdio: 'inherit' });
console.log('Created stick-fighter-combo-assistant.zip');
