// ------------------------------------------------------------------
// Kerala trivia live: settings
// ------------------------------------------------------------------

// 1. Paste your Firebase web app settings here
//    (Firebase console > Project settings > Your apps > Web app > Config).
//    While apiKey is empty the app runs in DEMO MODE: everything is saved
//    in this browser only, which is handy for a test run on one computer.
export const firebaseConfig = {
  apiKey: "AIzaSyBQIIqPnR3eNn3g4B0ApL4K3SoDhGZ2Jg8",
  authDomain: "kerala-trivia-arc.firebaseapp.com",
  databaseURL: "https://kerala-trivia-arc-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kerala-trivia-arc",
  appId: "1:88567262571:web:02c2e7626a81fc2143f02e"
};

// 2. The Google account allowed to create and run games.
//    Use the same address, in lower case, in database.rules.json.
export const HOST_EMAIL = "kevin@arcdigital.com.au";

// 3. Wording and links shown to players.
export const BRAND = {
  title: "Kerala trivia",
  subtitle: "Kerala 101 for Australians",
  footer: "Presented by Luxe Haven Kochi · luxehavenkochi.com",
  ctaUrl: "https://luxehavenkochi.com",
  ctaTitle: "Planning a Kerala trip?",
  ctaText: "Stay with Luxe Haven Kochi · luxehavenkochi.com"
};

// 4. Time allowed for each question, in seconds. Faster correct answers score more.
export const SECONDS_PER_QUESTION = 20;
