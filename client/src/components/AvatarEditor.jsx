// AvatarEditor.jsx - lets players pick a preset icon & colour or upload a photo (on the Profile page)
// Author: Reachnid Group
// Centennial College - Fall 2026

// Saves with PUT /users/me/avatar. Photos are cropped to a square and shrunk to 160x160 in the
// browser before upload, so the server only ever stores a small image.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks
import { useState } from 'react';

// import the API helper, the avatar drawing & the preset choices
import { api } from '../utils/api.js';
import Avatar from './Avatar.jsx';
import { AVATAR_ICONS, AVATAR_COLORS } from '../utils/avatars.js';

//=============================================================
//                          SETTINGS
//=============================================================

const PHOTO_SIZE = 160; // px - shown at 96px at most, so this stays sharp on high-DPI screens
const MAX_FILE_BYTES = 15 * 1024 * 1024; // refuse huge files before trying to read them

//=============================================================
//                          HELPERS
//=============================================================

// an image file -> a small square data URL (centre crop), WebP where the browser can make it
async function shrinkPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  canvas
    .getContext('2d')
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      PHOTO_SIZE,
      PHOTO_SIZE,
    );
  bitmap.close();
  const webp = canvas.toDataURL('image/webp', 0.85);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
}

//=============================================================
//                         COMPONENT
//=============================================================

// `account` is the player's profile; `onSaved(profile)` runs after a save, `onClose` on Cancel
const AvatarEditor = ({ account, onSaved, onClose }) => {
  const [draft, setDraft] = useState(account.avatar); // { icon, color, photo }
  const [message, setMessage] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);

  // picking an icon or colour replaces a photo, since a photo would cover them
  const choose = (change) => setDraft((d) => ({ ...d, ...change, photo: null }));

  // read, crop & shrink the chosen file
  async function pickPhoto(e) {
    const file = e.target.files[0];
    e.target.value = ''; // so picking the same file again still fires
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      return setMessage({ ok: false, text: 'Please choose a PNG, JPEG, WebP or GIF image' });
    }
    if (file.size > MAX_FILE_BYTES)
      return setMessage({ ok: false, text: 'That image is too big (15 MB max)' });
    try {
      const photo = await shrinkPhoto(file);
      setDraft((d) => ({ ...d, photo }));
      setMessage(null);
    } catch {
      setMessage({ ok: false, text: 'Could not read that image - try another one' });
    }
  }

  // PUT /users/me/avatar - only send the photo when it changed
  async function save() {
    const body = { icon: draft.icon, color: draft.color };
    if (draft.photo !== account.avatar.photo) body.photo = draft.photo;
    setBusy(true);
    const r = await api('PUT', '/users/me/avatar', body);
    setBusy(false);
    if (r.status !== 200)
      return setMessage({ ok: false, text: r.data?.error || 'Could not save your avatar' });
    onSaved(r.data);
  }

  return (
    <div className="avatar-editor">
      {/* live preview */}
      <div className="avatar-editor-preview">
        <Avatar name={account.name} avatar={draft} className="profile-avatar avatar-editor-big" />
        <span>Preview</span>
      </div>

      <div className="avatar-editor-options">
        {/* photo */}
        <fieldset className="settings-group">
          <legend>Photo</legend>
          <div className="avatar-photo-actions">
            <label className="avatar-upload">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={pickPhoto}
              />
              {draft.photo ? 'Choose another photo' : 'Upload a photo'}
            </label>
            {draft.photo && (
              <button
                type="button"
                className="profile-cancel"
                onClick={() => setDraft((d) => ({ ...d, photo: null }))}
              >
                Remove photo
              </button>
            )}
          </div>
          <p className="profile-hint">
            Cropped to a square. Other players see it on the leaderboard.
          </p>
        </fieldset>

        {/* preset icon */}
        <fieldset className="settings-group">
          <legend>Icon</legend>
          <div className="avatar-choices">
            <label
              className={`avatar-choice ${!draft.photo && !draft.icon ? 'selected' : ''}`}
              title="First letter"
            >
              <input
                type="radio"
                name="avatarIcon"
                checked={!draft.photo && !draft.icon}
                onChange={() => choose({ icon: null })}
                aria-label="First letter of your name"
              />
              <span className="avatar-choice-letter">{account.name[0]}</span>
            </label>
            {Object.entries(AVATAR_ICONS).map(([id, { emoji, label }]) => (
              <label
                key={id}
                className={`avatar-choice ${!draft.photo && draft.icon === id ? 'selected' : ''}`}
                title={label}
              >
                <input
                  type="radio"
                  name="avatarIcon"
                  checked={!draft.photo && draft.icon === id}
                  onChange={() => choose({ icon: id })}
                  aria-label={label}
                />
                {emoji}
              </label>
            ))}
          </div>
        </fieldset>

        {/* background colour */}
        <fieldset className="settings-group">
          <legend>Background</legend>
          <div className="avatar-choices">
            <label
              className={`avatar-choice avatar-color avatar-color-theme ${!draft.photo && !draft.color ? 'selected' : ''}`}
              title="Theme colour"
            >
              <input
                type="radio"
                name="avatarColor"
                checked={!draft.photo && !draft.color}
                onChange={() => choose({ color: null })}
                aria-label="Theme colour"
              />
            </label>
            {Object.entries(AVATAR_COLORS).map(([id, { label, background }]) => (
              <label
                key={id}
                className={`avatar-choice avatar-color ${!draft.photo && draft.color === id ? 'selected' : ''}`}
                style={{ background }}
                title={label}
              >
                <input
                  type="radio"
                  name="avatarColor"
                  checked={!draft.photo && draft.color === id}
                  onChange={() => choose({ color: id })}
                  aria-label={label}
                />
              </label>
            ))}
          </div>
          {draft.photo && (
            <p className="profile-hint">Picking an icon or colour replaces your photo.</p>
          )}
        </fieldset>

        {message && (
          <p
            role={message.ok ? 'status' : 'alert'}
            className={`profile-message ${message.ok ? 'ok' : 'error'}`}
          >
            {message.text}
          </p>
        )}
        <div className="avatar-editor-actions">
          <button type="button" className="game-button" onClick={save} disabled={busy}>
            Save avatar
          </button>
          <button type="button" className="profile-cancel" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default AvatarEditor;
