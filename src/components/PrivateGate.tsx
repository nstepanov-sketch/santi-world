import React, { useState } from 'react';
import { Lock, LogIn, LogOut, ShieldCheck, ExternalLink, Sparkles } from 'lucide-react';
import {
  getStandaloneBrowserUrl,
  isEmbeddedPreview,
  signInWithGooglePopup,
  signOutUser,
} from '../firebase/client';

interface PrivateGateProps {
  mode: 'signed_out' | 'checking' | 'unauthorized';
  userEmail?: string;
}

export const PrivateGate: React.FC<PrivateGateProps> = ({ mode, userEmail }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showBrowserLink, setShowBrowserLink] = useState(isEmbeddedPreview());
  const standaloneUrl = getStandaloneBrowserUrl();

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    const res = await signInWithGooglePopup();
    setSigningIn(false);
    if (!res.ok && res.errorCode !== 'redirecting-localhost') {
      if (
        res.errorCode === 'auth/popup-blocked' ||
        res.errorCode === 'auth/popup-closed-by-user' ||
        res.errorCode === 'auth/cancelled-popup-request' ||
        res.errorCode === 'auth/unauthorized-domain'
      ) {
        setShowBrowserLink(true);
      }
      setAuthError(
        res.errorCode === 'auth/unauthorized-domain'
          ? 'This domain is still finishing authorization (can take up to 60 seconds). Try reloading or opening in a standalone browser tab.'
          : res.errorMessage || 'Sign-in could not complete. Please try again.'
      );
    }
  };

  return (
    <div className="gate-shell">
      <div className="gate-card">
        <div className="gate-art">
          <img src="/assets/hero-diorama.webp" alt="Illustrated town square diorama of Fast Lane Deluxe" />
          <div className="gate-art-caption">
            <strong>Two Worlds, One Iconic Race</strong> — Switch anytime between the faithful{' '}
            <em>Classic 1991 Edition</em> and the fresh <em>Modern Fast Lane</em>.
          </div>
        </div>

        <div className="gate-body">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="pill pill-teal">
              <ShieldCheck size={14} /> Private Family Edition
            </span>
            <span className="pill pill-amber">
              <Sparkles size={14} /> Phone &amp; PC
            </span>
          </div>

          <h1 className="gate-title">Fast Lane Deluxe</h1>

          {mode === 'checking' && (
            <p className="gate-subtitle">Verifying your family invite and syncing cloud saves…</p>
          )}

          {mode === 'signed_out' && (
            <>
              <p className="gate-subtitle">
                A lovingly hand-illustrated modern remake of the 1991 life-sim board game classic.
                Sign in with an approved Google account to play solo against Jones, pass-and-play,
                or challenge each other live across phone and PC.
              </p>

              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleSignIn}
                disabled={signingIn}
              >
                <LogIn size={19} />
                {signingIn ? 'Opening Google Sign-In…' : 'Sign in with Google'}
              </button>

              {authError && (
                <div className="alert-banner alert-error" role="alert">
                  {authError}
                </div>
              )}

              {showBrowserLink && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                >
                  <ExternalLink size={16} /> Open in Browser to Sign In
                </a>
              )}

              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                Access is strictly restricted to invited family accounts.
              </p>
            </>
          )}

          {mode === 'unauthorized' && (
            <>
              <div className="alert-banner alert-warn" role="alert">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 4 }}>
                  <Lock size={15} /> Private Access Restricted
                </div>
                Signed in as <strong>{userEmail}</strong>, which is not on the family allowlist for
                this game. If you signed in with the wrong Google account, switch accounts below or
                ask the owner to add your email.
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline" onClick={() => signOutUser()}>
                  <LogOut size={16} /> Switch Google Account
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
