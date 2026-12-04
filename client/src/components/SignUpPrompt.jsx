// SignUpPrompt.jsx - pop-up that invites visitors to make an account before they play
// Author: Reachnid Group
// Centennial College - Fall 2026

// Visitors can still play without an account: "Continue as visitor" goes where they clicked,
// and the pop-up is not shown again for the rest of that browser session.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

//=============================================================
//                          SETTINGS
//=============================================================

// set once a visitor picks "Continue as visitor" (cleared when the tab is closed)
const DISMISSED_KEY = 'reachnid_signup_prompt_dismissed';

//=============================================================
//                          HELPERS
//=============================================================

// has this visitor already said no this session?
const wasDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false; // browser storage may be unavailable
  }
};

// ctrl/cmd/shift/middle clicks open a new tab - let the browser handle those
const isNewTabClick = (e) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

//=============================================================
//                         COMPONENT
//=============================================================

// the pop-up itself - a native <dialog>, so Escape and keyboard focus work out of the box
const SignUpPrompt = ({ open, onContinue, onClose }) => {
  const dialogRef = useRef(null);

  // open or close the dialog to match `open`
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="signup-prompt"
      aria-labelledby="signupPromptTitle"
      onClose={onClose}
      // a click on the dark backdrop lands on the <dialog> itself - close it
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="signup-prompt-body">
        <span className="signup-prompt-icon" aria-hidden="true">
          🏆
        </span>
        <h2 id="signupPromptTitle">Want to make an account?</h2>
        <p className="signup-prompt-text">Reach the ranks on the leaderboard.</p>

        <Link to="/register" className="submit-btn signup-prompt-create">
          CREATE ACCOUNT
        </Link>
        <p className="signup-prompt-signin">
          Already have one? <Link to="/login">Sign in</Link>
        </p>

        <button type="button" className="signup-prompt-skip" onClick={onContinue}>
          Continue as visitor
        </button>
      </div>
    </dialog>
  );
};

//=============================================================
//                            HOOK
//=============================================================

// useSignUpPrompt(user) -> { guard, prompt }
//   guard(e, to, onGo?) - use as a Link's onClick: for visitors it stops the click and shows the
//                         pop-up; `onGo` runs only once the visitor actually goes to `to`
//   prompt              - render this once in the page
export function useSignUpPrompt(user) {
  const navigate = useNavigate();
  const [pending, setPending] = useState(null); // { to, onGo } while the pop-up is open

  function guard(e, to, onGo) {
    if (user || wasDismissed() || isNewTabClick(e)) {
      onGo?.();
      return;
    }
    e.preventDefault();
    setPending({ to, onGo });
  }

  // "Continue as visitor" - remember the choice, then go where they clicked
  function continueAsVisitor() {
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // browser storage may be unavailable
    }
    const { to, onGo } = pending;
    setPending(null);
    onGo?.();
    navigate(to);
  }

  const prompt = (
    <SignUpPrompt
      open={pending !== null}
      onContinue={continueAsVisitor}
      onClose={() => setPending(null)}
    />
  );

  return { guard, prompt };
}

//=============================================================
//                          EXPORTS
//=============================================================

export default SignUpPrompt;
