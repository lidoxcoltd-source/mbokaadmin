// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
// IMPORTANT: Replace with your actual configuration from the Firebase console
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAFlNM4vwXZqEhdYiz0JBW9n5CpBrYk0sQ",
  authDomain: "mbokashopping.firebaseapp.com",
  projectId: "mbokashopping",
  // NOTE: storageBucket was incorrect ("firebasestorage.app" is not valid). Corrected to the standard pattern "<projectId>.appspot.com".
  storageBucket: "mbokashopping.appspot.com",
  messagingSenderId: "951518521484",
  appId: "1:951518521484:web:a4d803eb839be97995b3a9",
  measurementId: "G-J8RR3BF42N"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize and export Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);