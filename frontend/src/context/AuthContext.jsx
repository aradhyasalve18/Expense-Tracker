import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { api } from "../lib/api";

const AuthContext = createContext(null);

// Firebase limits how often verification emails can be sent, so the app waits
// between sends instead of letting people hit the limit.
const COOLDOWN_SECONDS = 90;
const cooldownKey = (uid) => `verifySentAt:${uid}`;

function secondsLeft(uid) {
  try {
    const sentAt = Number(localStorage.getItem(cooldownKey(uid)) || 0);
    return Math.max(0, Math.ceil((sentAt + COOLDOWN_SECONDS * 1000 - Date.now()) / 1000));
  } catch {
    return 0;
  }
}

function markSent(uid) {
  try {
    localStorage.setItem(cooldownKey(uid), String(Date.now()));
  } catch {
    // Storage can be unavailable in private mode; the cooldown is then skipped.
  }
}

function snapshot(u) {
  if (!u) return null;
  return {
    uid: u.uid,
    email: u.email || "",
    name: u.displayName || "",
    emailVerified: u.emailVerified,
    createdAt: u.metadata?.creationTime || "",
  };
}

async function confirmPassword(password) {
  const current = auth.currentUser;
  await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));
  return current;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!auth);
  const [verifyCooldown, setVerifyCooldown] = useState(0);

  useEffect(() => {
    if (!auth) return undefined;
    return onAuthStateChanged(auth, (u) => {
      setUser(snapshot(u));
      setReady(true);
    });
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return undefined;
    setVerifyCooldown(secondsLeft(uid));
    const timer = setInterval(() => setVerifyCooldown(secondsLeft(uid)), 1000);
    return () => clearInterval(timer);
  }, [uid]);

  const login = useCallback((email, password) => signInWithEmailAndPassword(auth, email.trim(), password), []);

  const signup = useCallback(async (name, email, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    setUser(snapshot(auth.currentUser));
    try {
      await sendEmailVerification(cred.user);
      markSent(cred.user.uid);
    } catch {
      // The account exists; the user can resend the email later.
    }
  }, []);

  const logout = useCallback(() => signOut(auth), []);

  const resetPassword = useCallback((email) => sendPasswordResetEmail(auth, email.trim()), []);

  const resendVerification = useCallback(async () => {
    const current = auth.currentUser;
    await sendEmailVerification(current);
    markSent(current.uid);
    setVerifyCooldown(secondsLeft(current.uid));
  }, []);

  // Reloads the profile and forces a fresh ID token so the server sees the
  // updated email_verified claim.
  const refreshUser = useCallback(async () => {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const next = snapshot(auth.currentUser);
    setUser(next);
    return next;
  }, []);

  // Quietly checks whether the email has been verified in another tab or app.
  // Firebase does not push that change, so the app has to ask.
  const syncVerification = useCallback(async () => {
    const current = auth?.currentUser;
    if (!current || current.emailVerified) return false;
    await current.reload();
    if (!current.emailVerified) return false;
    setUser(snapshot(current));
    try {
      // The server reads email_verified from the token, so fetch a fresh one.
      await current.getIdToken(true);
    } catch {
      // The old token still works; the next automatic refresh picks up the change.
    }
    return true;
  }, []);

  const updateName = useCallback(async (name) => {
    await updateProfile(auth.currentUser, { displayName: name.trim() });
    setUser(snapshot(auth.currentUser));
  }, []);

  const changePassword = useCallback(async (currentPassword, nextPassword) => {
    const current = await confirmPassword(currentPassword);
    await updatePassword(current, nextPassword);
  }, []);

  const deleteAccount = useCallback(async (password) => {
    const current = await confirmPassword(password);
    await api.deleteAccountData();
    await deleteUser(current);
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      login,
      signup,
      logout,
      resetPassword,
      resendVerification,
      verifyCooldown,
      refreshUser,
      syncVerification,
      updateName,
      changePassword,
      deleteAccount,
    }),
    [user, ready, verifyCooldown, login, signup, logout, resetPassword, resendVerification, refreshUser, syncVerification, updateName, changePassword, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
