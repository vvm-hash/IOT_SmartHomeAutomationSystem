import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyAyymgvYN6hrLvDa4bKzmyrnYTlof1xBf4",
    authDomain: "smart-home-app-90650.firebaseapp.com",
    projectId: "smart-home-app-90650",
    storageBucket: "smart-home-app-90650.firebasestorage.app",
    messagingSenderId: "911803082559",
    appId: "1:911803082559:web:ef755a9691b205707fd58a",
    measurementId: "G-N7NVHKGC8Y",
    databaseURL: "https://smart-home-app-90650-default-rtdb.asia-southeast1.firebasedatabase.app"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);