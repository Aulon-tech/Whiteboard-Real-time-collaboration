/*
 * Konfigurimi i Firebase-it për tabelën në kohë reale
 * Ngarkohet në: board.html
 *
 * Vlerat merren nga Firebase Console → Project settings → General →
 * Your apps → Web app. Ato nuk janë sekrete: të dhënat i mbrojnë rregullat
 * në database.rules.json dhe hyrja anonime (Authentication → Anonymous).
 *
 * Derisa këtu të mbeten vlerat "your-...", tabela punon vetëm në këtë pajisje.
 */
window.firebaseConfig = {
  apiKey: 'your-api-key',
  authDomain: 'your-project-id.firebaseapp.com',
  databaseURL: 'https://your-project-id-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'your-project-id',
  appId: 'your-app-id',
};
