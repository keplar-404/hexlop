"use client";
import { createContext, useContext } from "react";

// This request's CSP nonce (src/proxy.ts), for inline scripts the app writes itself: the
// theme script and the visual replay's sandboxed frame (a srcdoc frame inherits the page's policy).
const Nonce = createContext<string | undefined>(undefined);
export const NonceProvider = Nonce.Provider;
export const useNonce = () => useContext(Nonce);
