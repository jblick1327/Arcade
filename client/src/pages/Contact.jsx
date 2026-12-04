// Contact.jsx - contact us page with a message form
// Author: Reachnid Group
// Centennial College - Fall 2026

// URL: /contact (signed-in players). Sends POST /api/contact { name, email, message }; admins read
// the messages in the Messages panel on the Dashboard.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks
import { useState } from 'react';

// import the API helper
import { api } from '../utils/api.js';

//=============================================================
//                          SETTINGS
//=============================================================

// simple "something@something.something" email check (the server checks the same)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// longest message the server accepts
const MAX_MESSAGE = 2000;

//=============================================================
//                         COMPONENT
//=============================================================

// contact page - name, email and message form; `user` fills in the name
const Contact = ({ user }) => {
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  // check the form, then send it
  async function submit(e) {
    e.preventDefault();

    // read the fields from the form
    const form = e.currentTarget;
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();

    // every field is required, and the email must look valid
    setSent(false);
    if (!name || !email || !message) {
      setError('Please fill in all fields.');
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setError('Please enter a valid email.');
      return;
    }

    // send it to the server
    setError('');
    setSending(true);
    const r = await api('POST', '/contact', { name, email, message });
    setSending(false);
    if (r.status !== 201) {
      setError(r.data?.error || 'Your message could not be sent. Please try again.');
      return;
    }

    // sent - clear the message (keep the name and email for a follow-up)
    setSent(true);
    form.message.value = '';
  }

  return (
    <main className="rn-root">
      <div className="rn-contact">
        <h1 className="rn-title">Contact Us</h1>
        <p className="rn-intro">Have a question or feedback? Send us a message.</p>

        <form className="rn-form" onSubmit={submit} noValidate>
          {/* name & email side by side */}
          <div className="rn-form-row">
            <div className="rn-field">
              <label htmlFor="contact-name">Name</label>
              <input
                id="contact-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                defaultValue={user?.name || ''}
              />
            </div>
            <div className="rn-field">
              <label htmlFor="contact-email">Email</label>
              <input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
              />
            </div>
          </div>

          {/* message */}
          <div className="rn-field rn-field-message">
            <label htmlFor="contact-message">Message</label>
            <textarea id="contact-message" name="message" maxLength={MAX_MESSAGE} />
          </div>

          <button type="submit" className="rn-send" disabled={sending}>
            {sending ? 'Sending…' : 'Send Message'}
          </button>

          {/* result */}
          {error && (
            <p role="alert" className="rn-status rn-status-error">
              {error}
            </p>
          )}
          {sent && (
            <p role="status" className="rn-status">
              Thanks! Your message has been sent.
            </p>
          )}
        </form>
      </div>
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Contact;
