// ------------------------------------------------------------------
// Kerala trivia live: settings
// ------------------------------------------------------------------

// 1. Paste your Firebase web app settings here
//    (Firebase console > Project settings > Your apps > Web app > Config).
//    While apiKey is empty the app runs in DEMO MODE: everything is saved
//    in this browser only, which is handy for a test run on one computer.
export const firebaseConfig = {
  apiKey: "AIzaSyBVE9RkvZ7J4ETslvVCflEVBU8GF2q-Sd4",
  authDomain: "kerala-trivia-live.firebaseapp.com",
  databaseURL: "https://kerala-trivia-live-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "kerala-trivia-live",
  appId: "1:452876902243:web:2b85c263481e98ae7f3d56"
};

// 2. The Google account allowed to create and run games.
//    Use the same address, in lower case, in database.rules.json.
export const HOST_EMAIL = "kevin@smartventuring.com.au";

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
