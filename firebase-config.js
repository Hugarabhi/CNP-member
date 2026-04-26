// Replace with your Firebase project configuration
const firebaseConfig = {
  apiKey: "AIzaSyDSehAkTfiP5HeVtvyyNPCFzawc4K65B1E",
  authDomain: "member-cnp.firebaseapp.com",
  projectId: "member-cnp",
  storageBucket: "member-cnp.firebasestorage.app",
  messagingSenderId: "712521450131",
  appId: "1:712521450131:web:dc1216456cf21bac050366",
  measurementId: "G-P9M569Q0DK"
};
// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();