/* =====================================
   REACHNID DASHBOARD
===================================== */

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function getProfileKey(email) {
  return `reachnidProfile_${email}`;
}

function getSettingsKey(email) {
  return `reachnidSettings_${email}`;
}

function getSavedData(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
}

/* =====================================
   CREATE DASHBOARD
===================================== */

export function createDashboard(user) {
  const username = escapeHTML(user.username);
  const initial = escapeHTML(user.username.charAt(0).toUpperCase());

  return `
    <div class="dashboard-layout">

      <aside class="dashboard-sidebar">

        <div class="dashboard-brand">
          REACH<span>NID</span>
        </div>

        <p class="sidebar-label">MENU</p>

        <button class="dashboard-nav active" data-page="overview">
          <span>🏠</span> Overview
        </button>

        <button class="dashboard-nav" data-page="profile">
          <span>👤</span> My Profile
        </button>

        <button class="dashboard-nav" data-page="settings">
          <span>⚙️</span> Settings
        </button>

        <button class="dashboard-nav" data-page="accessibility">
          <span>♿</span> Accessibility
        </button>

        <div class="sidebar-bottom">
          <button class="dashboard-nav signout-btn" id="signOutButton">
            <span>↪</span> Sign Out
          </button>
        </div>

      </aside>

      <main class="dashboard-content">

        <header class="dashboard-header">

          <div>
            <h1 id="dashboardHeading">Dashboard</h1>
            <p>Welcome to your REACHNID gaming space.</p>
          </div>

          <div class="dashboard-user">
            <div class="dashboard-avatar" id="headerAvatar">
              ${initial}
            </div>
            <span id="headerUsername">${username}</span>
          </div>

        </header>

        <!-- OVERVIEW -->

        <section class="dashboard-panel" id="overviewPage">

          <div class="profile-banner" id="overviewBanner">

            <div class="banner-overlay">

              <div class="large-avatar" id="overviewAvatar">
                ${initial}
              </div>

              <div>
                <h2 id="welcomeUsername">Welcome, ${username}!</h2>
                <p id="overviewBio">Your gaming journey starts here.</p>
              </div>

            </div>

          </div>

          <h2 class="dashboard-section-title">Your Gaming Hub</h2>

          <div class="dashboard-cards">

            <div class="dashboard-card">
              <span>🎮</span>
              <h3>My Games</h3>
              <p>Keep track of your favourite games.</p>
            </div>

            <div class="dashboard-card">
              <span>🌎</span>
              <h3>Community</h3>
              <p>Connect with other players.</p>
            </div>

            <div class="dashboard-card">
              <span>🏆</span>
              <h3>Leaderboard</h3>
              <p>Compete and climb the rankings.</p>
            </div>

          </div>

        </section>

        <!-- PROFILE -->

        <section class="dashboard-panel" id="profilePage" hidden>

          <h2>Customize Your Profile</h2>

          <p class="panel-description">
            Make your REACHNID profile your own.
          </p>

          <div class="profile-preview-banner" id="profileBannerPreview">
            <div class="large-avatar" id="profileAvatarPreview">
              ${initial}
            </div>
            <span class="banner-preview-label">PROFILE PREVIEW</span>
          </div>

          <div class="customization-card">

            <h3 class="settings-card-title">Personal Information</h3>

            <div class="form-group">
              <label for="profilePictureInput">Profile Picture</label>
              <input type="file" id="profilePictureInput" accept="image/*">
              <p class="field-help">Choose a JPG, PNG, GIF, or WebP image. Maximum 2 MB.</p>
            </div>

            <div class="form-group">
              <label for="profileBannerInput">Profile Banner</label>
              <input type="file" id="profileBannerInput" accept="image/*">
              <p class="field-help">Choose an image for the top of your profile. Maximum 2 MB.</p>
            </div>

            <div class="form-group">
              <label for="profileUsername">Username</label>
              <input
                type="text"
                id="profileUsername"
                maxlength="24"
                minlength="3"
                placeholder="Enter your username"
                required
              >
              <p class="field-help">Your username must be between 3 and 24 characters.</p>
            </div>

            <div class="form-group">
              <label for="profileBio">About Me</label>
              <textarea
                id="profileBio"
                placeholder="Tell the community about yourself..."
                maxlength="250"
              ></textarea>
              <p class="field-help">Maximum 250 characters.</p>
            </div>

            <div class="form-group">
              <label for="profileAccent">Profile Accent Colour</label>
              <input type="color" id="profileAccent" value="#8055e8">
            </div>

            <button class="submit-btn" id="saveProfileButton" type="button">
              SAVE PROFILE
            </button>

          </div>

        </section>

        <!-- SETTINGS -->

        <section class="dashboard-panel" id="settingsPage" hidden>

          <h2>Settings</h2>

          <p class="panel-description">
            Manage your REACHNID account, privacy, notifications, and preferences.
          </p>

          <div class="settings-grid">

            <!-- ACCOUNT INFORMATION -->

            <div class="customization-card settings-card">

              <h3 class="settings-card-title">Account Information</h3>

              <div class="form-group">
                <label for="settingsEmail">Email Address</label>
                <input type="email" id="settingsEmail" disabled>
                <p class="field-help">Your email address is used to identify your account.</p>
              </div>

              <div class="form-group">
                <label for="settingsUsername">Change Username</label>
                <input
                  type="text"
                  id="settingsUsername"
                  maxlength="24"
                  minlength="3"
                  placeholder="New username"
                >
              </div>

              <div class="form-group">
                <label for="currentPassword">Current Password</label>
                <input
                  type="password"
                  id="currentPassword"
                  autocomplete="current-password"
                  placeholder="Enter current password"
                >
              </div>

              <div class="form-group">
                <label for="newPassword">New Password</label>
                <input
                  type="password"
                  id="newPassword"
                  autocomplete="new-password"
                  placeholder="At least 8 characters"
                >
              </div>

              <div class="form-group">
                <label for="confirmNewPassword">Confirm New Password</label>
                <input
                  type="password"
                  id="confirmNewPassword"
                  autocomplete="new-password"
                  placeholder="Re-enter new password"
                >
              </div>

              <button class="submit-btn" id="saveAccountButton" type="button">
                SAVE ACCOUNT CHANGES
              </button>

            </div>

            <!-- APPEARANCE -->

            <div class="customization-card settings-card">

              <h3 class="settings-card-title">Appearance</h3>

              <div class="form-group">
                <label for="dashboardTheme">Theme</label>
                <select id="dashboardTheme">
                  <option value="light">Light Mode</option>
                  <option value="dark">Dark Mode</option>
                </select>
              </div>

              <div class="form-group">
                <label for="settingsAccent">Accent Colour</label>
                <input type="color" id="settingsAccent" value="#8055e8">
                <p class="field-help">Changes the accent colour across your profile and dashboard.</p>
              </div>

              <div class="setting-option">
                <div>
                  <strong>Compact Layout</strong>
                  <p>Use tighter spacing across dashboard cards.</p>
                </div>
                <input type="checkbox" id="compactLayoutToggle">
              </div>

            </div>

            <!-- PRIVACY AND SECURITY -->

            <div class="customization-card settings-card">

              <h3 class="settings-card-title">Privacy &amp; Security</h3>

              <div class="setting-option">
                <div>
                  <strong>Private Profile</strong>
                  <p>Save your preference for a private profile.</p>
                </div>
                <input type="checkbox" id="privateProfileToggle">
              </div>

              <div class="setting-option">
                <div>
                  <strong>Show Online Status</strong>
                  <p>Allow others to see when you are online.</p>
                </div>
                <input type="checkbox" id="onlineStatusToggle">
              </div>

              <div class="setting-option">
                <div>
                  <strong>Show Gaming Activity</strong>
                  <p>Share the games you are currently playing.</p>
                </div>
                <input type="checkbox" id="gamingActivityToggle">
              </div>

              <p class="field-help settings-note">
                These are saved preferences only. Privacy controls are not enforced by a server yet.
              </p>

            </div>

            <!-- NOTIFICATIONS -->

            <div class="customization-card settings-card">

              <h3 class="settings-card-title">Notifications</h3>

              <div class="setting-option">
                <div>
                  <strong>Enable Notifications</strong>
                  <p>Master notification preference.</p>
                </div>
                <input type="checkbox" id="notificationsToggle">
              </div>

              <div class="setting-option">
                <div>
                  <strong>Friend Requests</strong>
                  <p>Updates about new friend requests.</p>
                </div>
                <input type="checkbox" id="friendRequestsToggle">
              </div>

              <div class="setting-option">
                <div>
                  <strong>Community Messages</strong>
                  <p>Updates from your communities.</p>
                </div>
                <input type="checkbox" id="communityMessagesToggle">
              </div>

              <div class="setting-option">
                <div>
                  <strong>Game Invitations</strong>
                  <p>Invitations to play games.</p>
                </div>
                <input type="checkbox" id="gameInvitesToggle">
              </div>

              <div class="setting-option">
                <div>
                  <strong>Leaderboard Updates</strong>
                  <p>Updates about your rankings.</p>
                </div>
                <input type="checkbox" id="leaderboardUpdatesToggle">
              </div>

              <p class="field-help settings-note">
                Notification preferences are stored locally; actual notifications require backend support.
              </p>

            </div>

            <!-- DATA AND STORAGE -->

            <div class="customization-card settings-card">

              <h3 class="settings-card-title">Data &amp; Storage</h3>

              <p class="field-help">
                Download a copy of your locally saved account, profile, and settings data.
              </p>

              <button class="secondary-settings-btn" id="exportDataButton" type="button">
                EXPORT MY DATA
              </button>

              <button class="secondary-settings-btn" id="resetPreferencesButton" type="button">
                RESET PREFERENCES
              </button>

            </div>

            <!-- DANGER ZONE -->

            <div class="customization-card settings-card danger-zone">

              <h3 class="settings-card-title">Danger Zone</h3>

              <p class="field-help">
                Permanently delete this REACHNID account and its locally saved profile and settings from this browser. This cannot be undone.
              </p>

              <button class="danger-settings-btn" id="deleteAccountButton" type="button">
                DELETE ACCOUNT
              </button>

            </div>

          </div>

        </section>

        <!-- ACCESSIBILITY -->

        <section class="dashboard-panel" id="accessibilityPage" hidden>

          <h2>Accessibility</h2>

          <p class="panel-description">
            Adjust REACHNID to make it more comfortable to use.
          </p>

          <div class="customization-card">

            <h3 class="settings-card-title">Display Preferences</h3>

            <div class="form-group">
              <label for="textSizeSetting">Text Size</label>

              <select id="textSizeSetting">
                <option value="normal">Normal</option>
                <option value="large">Large</option>
                <option value="extra-large">Extra Large</option>
              </select>
            </div>

            <div class="setting-option">
              <div>
                <strong>High Contrast</strong>
                <p>Increase contrast between text and backgrounds.</p>
              </div>
              <input type="checkbox" id="highContrastToggle">
            </div>

            <div class="setting-option">
              <div>
                <strong>Reduce Animations</strong>
                <p>Reduce moving and animated effects.</p>
              </div>
              <input type="checkbox" id="reduceMotionToggle">
            </div>

            <div class="setting-option">
              <div>
                <strong>Dyslexia-Friendly Font</strong>
                <p>Use an alternative font for easier reading.</p>
              </div>
              <input type="checkbox" id="dyslexiaFontToggle">
            </div>

            <p class="field-help settings-note">
              Your accessibility preferences are saved automatically.
            </p>

          </div>

        </section>

      </main>

    </div>
  `;
}

/* =====================================
   DASHBOARD NAVIGATION
===================================== */

export function setupDashboardNavigation() {
  const buttons = document.querySelectorAll('.dashboard-nav[data-page]');
  const panels = document.querySelectorAll('.dashboard-panel');
  const heading = document.querySelector('#dashboardHeading');

  const headings = {
    overview: 'Dashboard',
    profile: 'My Profile',
    settings: 'Settings',
    accessibility: 'Accessibility'
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const page = button.dataset.page;

      panels.forEach((panel) => {
        panel.hidden = true;
      });

      buttons.forEach((navButton) => {
        navButton.classList.remove('active');
      });

      const selectedPanel = document.querySelector(`#${page}Page`);

      if (selectedPanel) {
        selectedPanel.hidden = false;
        button.classList.add('active');
        heading.textContent = headings[page];
      }
    });
  });
}

/* =====================================
   PROFILE CUSTOMIZATION
===================================== */

export function setupProfileCustomization(user) {
  const key = getProfileKey(user.email);

  const usernameInput = document.querySelector('#profileUsername');
  const bioInput = document.querySelector('#profileBio');
  const accentInput = document.querySelector('#profileAccent');

  const pictureInput = document.querySelector('#profilePictureInput');
  const bannerInput = document.querySelector('#profileBannerInput');
  const saveButton = document.querySelector('#saveProfileButton');

  const profileAvatar = document.querySelector('#profileAvatarPreview');
  const headerAvatar = document.querySelector('#headerAvatar');
  const overviewAvatar = document.querySelector('#overviewAvatar');

  const bannerPreview = document.querySelector('#profileBannerPreview');
  const overviewBanner = document.querySelector('#overviewBanner');

  const headerUsername = document.querySelector('#headerUsername');
  const welcomeUsername = document.querySelector('#welcomeUsername');
  const overviewBio = document.querySelector('#overviewBio');

  const savedProfile = getSavedData(key);

  let picture = savedProfile.picture || '';
  let banner = savedProfile.banner || '';

  usernameInput.value = savedProfile.username || user.username;
  bioInput.value = savedProfile.bio || '';
  accentInput.value = savedProfile.accent || '#8055e8';

  function updateAvatar(element, image, name) {
    if (!element) return;

    if (image) {
      element.style.backgroundImage = `url("${image}")`;
      element.classList.add('has-image');
      element.textContent = '';
    } else {
      element.style.backgroundImage = '';
      element.classList.remove('has-image');
      element.textContent = name.charAt(0).toUpperCase();
    }
  }

  function updateDisplay() {
    const name = usernameInput.value.trim() || user.username;
    const accent = accentInput.value;

    headerUsername.textContent = name;
    welcomeUsername.textContent = `Welcome, ${name}!`;

    overviewBio.textContent =
      bioInput.value.trim() || 'Your gaming journey starts here.';

    updateAvatar(profileAvatar, picture, name);
    updateAvatar(headerAvatar, picture, name);
    updateAvatar(overviewAvatar, picture, name);

    if (banner) {
      bannerPreview.style.backgroundImage = `url("${banner}")`;
      overviewBanner.style.backgroundImage = `url("${banner}")`;
    } else {
      bannerPreview.style.backgroundImage = '';
      overviewBanner.style.backgroundImage = '';
    }

    document.documentElement.style.setProperty('--profile-accent', accent);
  }

  function readImage(file, callback) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please choose a valid image file.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Please choose an image smaller than 2 MB.');
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      callback(reader.result);
      updateDisplay();
    };

    reader.onerror = () => {
      alert('There was a problem reading your image.');
    };

    reader.readAsDataURL(file);
  }

  pictureInput.addEventListener('change', () => {
    readImage(pictureInput.files[0], (image) => {
      picture = image;
    });
  });

  bannerInput.addEventListener('change', () => {
    readImage(bannerInput.files[0], (image) => {
      banner = image;
    });
  });

  usernameInput.addEventListener('input', updateDisplay);
  bioInput.addEventListener('input', updateDisplay);
  accentInput.addEventListener('input', updateDisplay);

  saveButton.addEventListener('click', () => {
    const newUsername = usernameInput.value.trim();

    if (newUsername.length < 3 || newUsername.length > 24) {
      alert('Your username must be between 3 and 24 characters.');
      return;
    }

    const users = getUsers();

    const usernameTaken = users.some((account) =>
      account.email !== user.email &&
      account.username?.toLowerCase() === newUsername.toLowerCase()
    );

    if (usernameTaken) {
      alert('That username is already being used. Please choose another.');
      return;
    }

    const profile = {
      username: newUsername,
      bio: bioInput.value.trim(),
      accent: accentInput.value,
      picture,
      banner
    };

    try {
      localStorage.setItem(key, JSON.stringify(profile));

      const updatedUsers = users.map((account) => {
        if (account.email === user.email) {
          return { ...account, username: newUsername };
        }

        return account;
      });

      localStorage.setItem('reachnidUsers', JSON.stringify(updatedUsers));

      user.username = newUsername;

      updateDisplay();
      alert('Your profile has been saved!');
    } catch (error) {
      alert('Your profile could not be saved. Try using smaller images.');
    }
  });

  updateDisplay();
}

/* =====================================
   GET USERS
===================================== */

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem('reachnidUsers') || '[]');
  } catch {
    return [];
  }
}

/* =====================================
   SETTINGS
===================================== */

export function setupDashboardSettings(user) {
  const key = getSettingsKey(user.email);

  const emailInput = document.querySelector('#settingsEmail');
  const usernameInput = document.querySelector('#settingsUsername');
  const themeSelect = document.querySelector('#dashboardTheme');
  const accentInput = document.querySelector('#settingsAccent');

  const notificationsToggle = document.querySelector('#notificationsToggle');
  const privateToggle = document.querySelector('#privateProfileToggle');
  const onlineToggle = document.querySelector('#onlineStatusToggle');
  const activityToggle = document.querySelector('#gamingActivityToggle');
  const compactToggle = document.querySelector('#compactLayoutToggle');

  const notificationControls = {
    friendRequests: document.querySelector('#friendRequestsToggle'),
    communityMessages: document.querySelector('#communityMessagesToggle'),
    gameInvites: document.querySelector('#gameInvitesToggle'),
    leaderboardUpdates: document.querySelector('#leaderboardUpdatesToggle')
  };

  emailInput.value = user.email;

  const saved = getSavedData(key);
  const profileKey = getProfileKey(user.email);
  const profile = getSavedData(profileKey);

  usernameInput.value = profile.username || user.username;

  themeSelect.value =
    saved.theme || localStorage.getItem('reachnidTheme') || 'light';

  accentInput.value = saved.accent || profile.accent || '#8055e8';

  notificationsToggle.checked = saved.notifications ?? true;
  privateToggle.checked = saved.privateProfile ?? false;
  onlineToggle.checked = saved.showOnlineStatus ?? true;
  activityToggle.checked = saved.showGamingActivity ?? true;
  compactToggle.checked = saved.compactLayout ?? false;

  Object.entries(notificationControls).forEach(([name, control]) => {
    control.checked = saved.notificationTypes?.[name] ?? true;
  });

  function saveSettings() {
    const settings = {
      ...getSavedData(key),
      theme: themeSelect.value,
      accent: accentInput.value,
      notifications: notificationsToggle.checked,
      privateProfile: privateToggle.checked,
      showOnlineStatus: onlineToggle.checked,
      showGamingActivity: activityToggle.checked,
      compactLayout: compactToggle.checked,

      notificationTypes: Object.fromEntries(
        Object.entries(notificationControls).map(([name, control]) => [
          name,
          control.checked
        ])
      )
    };

    try {
      localStorage.setItem(key, JSON.stringify(settings));
      localStorage.setItem('reachnidTheme', settings.theme);

      document.body.classList.toggle(
        'dark-mode',
        settings.theme === 'dark'
      );

      document.body.classList.toggle(
        'compact-layout',
        settings.compactLayout
      );

      document.documentElement.style.setProperty(
        '--profile-accent',
        settings.accent
      );

    } catch {
      alert('Your settings could not be saved.');
    }
  }

  [
    themeSelect,
    accentInput,
    notificationsToggle,
    privateToggle,
    onlineToggle,
    activityToggle,
    compactToggle,
    ...Object.values(notificationControls)
  ].forEach((control) => {
    control.addEventListener('change', saveSettings);
  });

  document.body.classList.toggle(
    'dark-mode',
    themeSelect.value === 'dark'
  );

  document.body.classList.toggle(
    'compact-layout',
    compactToggle.checked
  );

  document.documentElement.style.setProperty(
    '--profile-accent',
    accentInput.value
  );

  /* SAVE ACCOUNT CHANGES */

  document.querySelector('#saveAccountButton').addEventListener('click', () => {
    const newUsername = usernameInput.value.trim();

    const currentPassword =
      document.querySelector('#currentPassword').value;

    const newPassword =
      document.querySelector('#newPassword').value;

    const confirmPassword =
      document.querySelector('#confirmNewPassword').value;

    const users = getUsers();

    const account = users.find((item) => item.email === user.email);

    if (!account) {
      alert('Your account could not be found in this browser.');
      return;
    }

    if (newUsername.length < 3 || newUsername.length > 24) {
      alert('Your username must be between 3 and 24 characters.');
      return;
    }

    const usernameTaken = users.some((item) =>
      item.email !== user.email &&
      item.username?.toLowerCase() === newUsername.toLowerCase()
    );

    if (usernameTaken) {
      alert('That username is already being used. Please choose another.');
      return;
    }

    if (newPassword || confirmPassword || currentPassword) {
      if (account.password !== currentPassword) {
        alert('Your current password is incorrect.');
        return;
      }

      if (newPassword.length < 8) {
        alert('Your new password must be at least 8 characters.');
        return;
      }

      if (newPassword !== confirmPassword) {
        alert('The new passwords do not match.');
        return;
      }

      account.password = newPassword;
    }

    account.username = newUsername;

    localStorage.setItem('reachnidUsers', JSON.stringify(users));

    user.username = newUsername;
    profile.username = newUsername;

    localStorage.setItem(profileKey, JSON.stringify(profile));

    document.querySelector('#headerUsername').textContent = newUsername;

    document.querySelector('#welcomeUsername').textContent =
      `Welcome, ${newUsername}!`;

    document.querySelector('#headerAvatar').textContent =
      newUsername.charAt(0).toUpperCase();

    document.querySelector('#overviewAvatar').textContent =
      newUsername.charAt(0).toUpperCase();

    document.querySelector('#currentPassword').value = '';
    document.querySelector('#newPassword').value = '';
    document.querySelector('#confirmNewPassword').value = '';

    alert('Your account changes have been saved.');
  });

  /* EXPORT DATA */

  document.querySelector('#exportDataButton').addEventListener('click', () => {
    const exportData = {
      account: getUsers().find((item) => item.email === user.email) || null,
      profile: getSavedData(profileKey),
      settings: getSavedData(key),
      exportedAt: new Date().toISOString()
    };

    const blob = new Blob(
      [JSON.stringify(exportData, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download =
      `reachnid-data-${user.email.replace(/[^a-z0-9]/gi, '-')}.json`;

    link.click();
    URL.revokeObjectURL(url);
  });

  /* RESET PREFERENCES */

  document.querySelector('#resetPreferencesButton').addEventListener('click', () => {
    const confirmed = confirm(
      'Reset appearance, privacy, and notification preferences to their defaults?'
    );

    if (!confirmed) return;

    const current = getSavedData(key);

    [
      'theme',
      'accent',
      'notifications',
      'privateProfile',
      'showOnlineStatus',
      'showGamingActivity',
      'compactLayout',
      'notificationTypes'
    ].forEach((name) => delete current[name]);

    localStorage.setItem(key, JSON.stringify(current));

    themeSelect.value = 'light';
    accentInput.value = '#8055e8';
    notificationsToggle.checked = true;
    privateToggle.checked = false;
    onlineToggle.checked = true;
    activityToggle.checked = true;
    compactToggle.checked = false;

    Object.values(notificationControls).forEach((control) => {
      control.checked = true;
    });

    saveSettings();

    alert('Your preferences have been reset.');
  });

  /* DELETE ACCOUNT */

  document.querySelector('#deleteAccountButton').addEventListener('click', () => {
    const confirmation = prompt(
      'This permanently deletes your account and locally saved profile/settings. Type DELETE to continue.'
    );

    if (confirmation !== 'DELETE') {
      if (confirmation !== null) {
        alert('Account deletion cancelled. You must type DELETE exactly.');
      }

      return;
    }

    const finalConfirmation = confirm(
      'Are you absolutely sure? This action cannot be undone.'
    );

    if (!finalConfirmation) return;

    const remainingUsers = getUsers().filter(
      (item) => item.email !== user.email
    );

    localStorage.setItem(
      'reachnidUsers',
      JSON.stringify(remainingUsers)
    );

    localStorage.removeItem(profileKey);
    localStorage.removeItem(key);
    localStorage.removeItem('reachnidCurrentUser');
    localStorage.removeItem('reachnidTheme');

    document.body.classList.remove(
      'dark-mode',
      'high-contrast',
      'reduce-motion',
      'dyslexia-font',
      'text-large',
      'text-extra-large',
      'compact-layout'
    );

    window.location.reload();
  });
}

/* =====================================
   ACCESSIBILITY
===================================== */

export function setupAccessibility(user) {
  const key = getSettingsKey(user.email);

  const textSize = document.querySelector('#textSizeSetting');
  const highContrast = document.querySelector('#highContrastToggle');
  const reduceMotion = document.querySelector('#reduceMotionToggle');
  const dyslexiaFont = document.querySelector('#dyslexiaFontToggle');

  const saved = getSavedData(key);
  const accessibility = saved.accessibility || {};

  textSize.value = accessibility.textSize || 'normal';
  highContrast.checked = accessibility.highContrast ?? false;
  reduceMotion.checked = accessibility.reduceMotion ?? false;
  dyslexiaFont.checked = accessibility.dyslexiaFont ?? false;

  function applyAccessibility() {
    document.body.classList.toggle(
      'high-contrast',
      highContrast.checked
    );

    document.body.classList.toggle(
      'reduce-motion',
      reduceMotion.checked
    );

    document.body.classList.toggle(
      'dyslexia-font',
      dyslexiaFont.checked
    );

    document.body.classList.remove(
      'text-large',
      'text-extra-large'
    );

    if (textSize.value === 'large') {
      document.body.classList.add('text-large');
    }

    if (textSize.value === 'extra-large') {
      document.body.classList.add('text-extra-large');
    }
  }

  function saveAccessibility() {
    const current = getSavedData(key);

    current.accessibility = {
      textSize: textSize.value,
      highContrast: highContrast.checked,
      reduceMotion: reduceMotion.checked,
      dyslexiaFont: dyslexiaFont.checked
    };

    try {
      localStorage.setItem(key, JSON.stringify(current));
      applyAccessibility();
    } catch {
      alert('Your accessibility settings could not be saved.');
    }
  }

  textSize.addEventListener('change', saveAccessibility);
  highContrast.addEventListener('change', saveAccessibility);
  reduceMotion.addEventListener('change', saveAccessibility);
  dyslexiaFont.addEventListener('change', saveAccessibility);

  applyAccessibility();
}