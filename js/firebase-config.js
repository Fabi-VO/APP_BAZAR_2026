import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyC6mXxgy8S41ZRS46414Ktv173XqHy4pgI",
  authDomain: "tienda-bazar-app.firebaseapp.com",
  projectId: "tienda-bazar-app",
  storageBucket: "tienda-bazar-app.firebasestorage.app",
  messagingSenderId: "964989093117",
  appId: "1:964989093117:web:bfb9f32703808a1dc7ea94",
  measurementId: "G-PX4XSTCECJ"
};

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});
export const tiendaDocRef = doc(db, "tiendas", "principal");
export const auth = getAuth(app);